/**
 * Fills in App Store Connect from the repo, so nothing has to be typed by hand:
 *   - App information per language: name, subtitle, privacy policy URL; categories; age rating
 *   - The iOS version being prepared: version number, release type, copyright (if given),
 *     description, keywords, promotional text, support and marketing URLs per language
 *   - App Review notes (sign-in not required)
 *   - The newest processed build for this version
 *   - Screenshots for "iPhone with Dynamic Island (large display)" (APP_IPHONE_67) per language,
 *     replacing what is there, in file order
 *
 *   - With --duo-type=APP_IPHONE_DUO: the iPhone Duo screenshots (store/screenshots/final/ios-duo).
 *     The type is missing from the API spec 4.6.1 but accepted (found with --probe, 2026-12-03).
 *
 * Not available in the App Store Connect API (Dec 2026, spec 4.6.1), so done in the web UI:
 * App Privacy, pricing and availability, review contact details and the final "Add for Review".
 *
 *   ASC_KEY_ID=… ASC_ISSUER_ID=… ASC_KEY_P8="$(cat AuthKey.p8)" node scripts/appstore-connect.ts
 *   … --dry-run          read only; print what would change
 *   … --no-screenshots   texts only
 *   … --probe            list the screenshots there; try display type names for iPhone Duo
 *   … --creative         product page header and search results images (store/art/, iOS 27)
 *
 * Optional: ASC_COPYRIGHT (e.g. "2026 Jane Doe").
 */
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { LOCALES, parseListing, parseReviewNotes, type Listing } from './appstore/listing.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.appstoreconnect.apple.com';
const SUPPORT_URL = 'https://lingu78.github.io/rastcamp/support/';
const MARKETING_URL = 'https://lingu78.github.io/rastcamp/';
const PRIVACY_URL = 'https://lingu78.github.io/rastcamp/privacy/';
const DISPLAY_TYPE = 'APP_IPHONE_67'; // "iPhone with Dynamic Island (large display)": 1320×2868
/** Guesses for iPhone Duo (not in the API spec 4.6.1): by name and by display size (7.6", 5.4"). */
const DUO_CANDIDATES = [
  'APP_IPHONE_DUO',
  'APP_IPHONE_DUO_INNER',
  'APP_IPHONE_DUO_OUTER',
  'APP_IPHONE_76',
  'APP_IPHONE_54',
  'APP_IPHONE_FOLD',
  'APP_IPHONE_FOLDABLE',
  'APP_IPHONE_69',
];
const EDITABLE = new Set([
  'PREPARE_FOR_SUBMISSION',
  'DEVELOPER_REJECTED',
  'REJECTED',
  'METADATA_REJECTED',
]);

const { values: args } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    'no-screenshots': { type: 'boolean', default: false },
    // List the screenshot sets per language and try display type names for iPhone Duo.
    probe: { type: 'boolean', default: false },
    // Upload store/screenshots/final/ios-duo/ with this display type (found by --probe).
    'duo-type': { type: 'string' },
    // Product page header and search results images (store/art/, iOS 27 creative assets).
    creative: { type: 'boolean', default: false },
  },
});
const DRY = args['dry-run'];

// --- API plumbing ---------------------------------------------------------------------------

function token(): string {
  const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env;
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_P8) {
    throw new Error('Set ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8 (RELEASE.md, step 5)');
  }
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: ASC_KEY_ID.trim(), typ: 'JWT' });
  const body = b64({
    iss: ASC_ISSUER_ID.trim(),
    iat: now,
    exp: now + 15 * 60,
    aud: 'appstoreconnect-v1',
  });
  const key = createPrivateKey(ASC_KEY_P8.replace(/\\n/g, '\n').trim());
  const signature = sign('sha256', Buffer.from(`${head}.${body}`), {
    key,
    dsaEncoding: 'ieee-p1363',
  });
  return `${head}.${body}.${signature.toString('base64url')}`;
}

let jwt = '';
let jwtAt = 0;
function auth(): string {
  if (!jwt || Date.now() - jwtAt > 10 * 60 * 1000) {
    jwt = token();
    jwtAt = Date.now();
  }
  return jwt;
}

type Resource = {
  id: string;
  type: string;
  attributes?: Record<string, any>;
  relationships?: Record<string, any>;
};

async function api(method: string, path: string, body?: object): Promise<any> {
  const write = method !== 'GET';
  if (write && DRY) {
    console.log(`  [dry-run] ${method} ${path}`);
    return { data: { id: 'dry-run', type: 'dry-run', attributes: {} } };
  }
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${auth()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const detail = (json?.errors ?? [])
      .map((e: any) => `${e.code}: ${e.title} – ${e.detail ?? ''}`)
      .join('; ');
    throw new Error(`${method} ${path} → ${res.status} ${detail || text.slice(0, 300)}`);
  }
  return json;
}

const get = async (path: string): Promise<Resource[]> => {
  const json = await api('GET', path);
  return Array.isArray(json?.data) ? json.data : json?.data ? [json.data] : [];
};

/** Updates a localization of `type` if it exists, otherwise creates it under `parent`. */
async function upsertLocalization(
  type: string,
  existing: Resource | undefined,
  locale: string,
  attributes: Record<string, unknown>,
  parent: { name: string; type: string; id: string },
): Promise<Resource> {
  if (existing) {
    const r = await api('PATCH', `/v1/${type}/${existing.id}`, {
      data: { type, id: existing.id, attributes },
    });
    console.log(`  ${locale}: updated`);
    // A dry run keeps the real id, so the screenshot sets can still be read.
    return DRY ? existing : (r?.data ?? existing);
  }
  const r = await api('POST', `/v1/${type}`, {
    data: {
      type,
      attributes: { locale, ...attributes },
      relationships: { [parent.name]: { data: { type: parent.type, id: parent.id } } },
    },
  });
  console.log(`  ${locale}: created`);
  return r.data;
}

const warnings: string[] = [];
async function attempt(what: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (e) {
    const message = `${what}: ${(e as Error).message}`;
    warnings.push(message);
    console.log(`  ⚠ ${message}`);
  }
}

// --- What to send ---------------------------------------------------------------------------

async function listings(): Promise<Map<string, Listing & { lang: 'sv' | 'nb' | 'en' }>> {
  const byLocale = new Map<string, Listing & { lang: 'sv' | 'nb' | 'en' }>();
  for (const lang of ['sv', 'nb', 'en'] as const) {
    const listing = parseListing(await readFile(join(ROOT, 'store/listing', `${lang}.md`), 'utf8'));
    for (const locale of LOCALES[lang]) byLocale.set(locale, { ...listing, lang });
  }
  return byLocale;
}

/** Age rating questionnaire (store/age-rating.md): nothing applies → 4+. */
const AGE_RATING = {
  advertising: false,
  ageAssurance: false,
  alcoholTobaccoOrDrugUseOrReferences: 'NONE',
  contests: 'NONE',
  datingAndRelationships: false,
  gambling: false,
  gamblingSimulated: 'NONE',
  gunsOrOtherWeapons: 'NONE',
  healthOrWellnessTopics: false,
  horrorOrFearThemes: 'NONE',
  lootBox: false,
  matureOrSuggestiveThemes: 'NONE',
  medicalOrTreatmentInformation: 'NONE',
  messagingAndChat: false,
  parentalControls: false,
  profanityOrCrudeHumor: 'NONE',
  sexualContentGraphicAndNudity: 'NONE',
  sexualContentOrNudity: 'NONE',
  sharedLocation: false,
  socialMedia: false,
  unrestrictedWebAccess: false,
  userGeneratedContent: false,
  violenceCartoonOrFantasy: 'NONE',
  violenceRealistic: 'NONE',
  violenceRealisticProlongedGraphicOrSadistic: 'NONE',
};

// --- Screenshots ----------------------------------------------------------------------------

async function uploadScreenshots(
  localization: Resource,
  locale: string,
  dir: string,
  displayType: string = DISPLAY_TYPE,
) {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.png')).sort();
  if (files.length === 0) throw new Error(`no screenshots in ${dir}`);
  const sets = await get(`/v1/appStoreVersionLocalizations/${localization.id}/appScreenshotSets`);
  let set = sets.find((s) => s.attributes?.screenshotDisplayType === displayType);
  if (!set) {
    const r = await api('POST', '/v1/appScreenshotSets', {
      data: {
        type: 'appScreenshotSets',
        attributes: { screenshotDisplayType: displayType },
        relationships: {
          appStoreVersionLocalization: {
            data: { type: 'appStoreVersionLocalizations', id: localization.id },
          },
        },
      },
    });
    set = r.data as Resource;
  }
  if (!DRY) {
    for (const old of await get(`/v1/appScreenshotSets/${set.id}/appScreenshots?limit=50`)) {
      await api('DELETE', `/v1/appScreenshots/${old.id}`);
    }
  }
  const ids: string[] = [];
  for (const file of files) {
    const bytes = await readFile(join(dir, file));
    const created = await api('POST', '/v1/appScreenshots', {
      data: {
        type: 'appScreenshots',
        attributes: { fileName: file, fileSize: bytes.length },
        relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
      },
    });
    if (DRY) continue;
    const shot = created.data as Resource;
    for (const op of shot.attributes?.uploadOperations ?? []) {
      const headers = Object.fromEntries(
        (op.requestHeaders ?? []).map((h: { name: string; value: string }) => [h.name, h.value]),
      );
      const res = await fetch(op.url, {
        method: op.method,
        headers,
        body: bytes.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error(`upload of ${file} → ${res.status}`);
    }
    await api('PATCH', `/v1/appScreenshots/${shot.id}`, {
      data: {
        type: 'appScreenshots',
        id: shot.id,
        attributes: {
          uploaded: true,
          sourceFileChecksum: createHash('md5').update(bytes).digest('hex'),
        },
      },
    });
    ids.push(shot.id);
  }
  if (DRY) {
    console.log(`  ${locale}: would upload ${files.join(', ')}`);
    return;
  }
  await api('PATCH', `/v1/appScreenshotSets/${set.id}/relationships/appScreenshots`, {
    data: ids.map((id) => ({ type: 'appScreenshots', id })),
  });
  // Apple processes the images; report any it rejects (e.g. wrong size).
  for (let i = 0; i < 30; i++) {
    const shots = await get(`/v1/appScreenshotSets/${set.id}/appScreenshots?limit=50`);
    const states = shots.map((s) => s.attributes?.assetDeliveryState?.state as string | undefined);
    const failed = shots.filter((s) => s.attributes?.assetDeliveryState?.state === 'FAILED');
    if (failed.length > 0) {
      const why = failed
        .map(
          (s) =>
            `${s.attributes?.fileName}: ${JSON.stringify(s.attributes?.assetDeliveryState?.errors)}`,
        )
        .join('; ');
      throw new Error(`Apple rejected screenshots – ${why}`);
    }
    if (states.every((s) => s === 'COMPLETE')) {
      console.log(`  ${locale}: ${shots.length} screenshots processed`);
      return;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  console.log(`  ${locale}: uploaded; Apple is still processing`);
}

// --- Creative assets (iOS 27 product page header and search results) -----------------------

/**
 * Uploads an image to the app's Asset Library, or reuses the one uploaded earlier from the same
 * file (the reference name carries a hash of the file). Returns the image id.
 */
async function libraryImage(libraryId: string, file: string, name: string): Promise<string> {
  const bytes = await readFile(file);
  const hash = createHash('md5').update(bytes).digest('hex').slice(0, 10);
  const referenceName = `${name}-${hash}`;
  const existing = (await get(`/v1/appAssetLibraries/${libraryId}/images?limit=200`)).find(
    (i) =>
      i.attributes?.referenceName === referenceName &&
      !['FAILED', 'ARCHIVED'].includes(i.attributes?.state),
  );
  if (existing) {
    console.log(`  ${referenceName}: already in the library (${existing.attributes?.state})`);
    return existing.id;
  }
  const fileName = file.split('/').pop()!;
  const created = await api('POST', '/v1/appAssetLibraryImages', {
    data: {
      type: 'appAssetLibraryImages',
      attributes: { category: 'CREATIVE_ASSETS', fileName, fileSize: bytes.length, referenceName },
      relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: libraryId } } },
    },
  });
  if (DRY) return 'dry-run';
  const image = created.data as Resource;
  for (const op of image.attributes?.uploadOperations ?? []) {
    const headers = Object.fromEntries(
      (op.requestHeaders ?? []).map((h: { name: string; value: string }) => [h.name, h.value]),
    );
    const res = await fetch(op.url, {
      method: op.method,
      headers,
      body: bytes.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error(`upload of ${fileName} → ${res.status}`);
  }
  await api('PATCH', `/v1/appAssetLibraryImages/${image.id}`, {
    data: { type: 'appAssetLibraryImages', id: image.id, attributes: { uploaded: true } },
  });
  for (let i = 0; i < 60; i++) {
    const [current] = await get(`/v1/appAssetLibraryImages/${image.id}`);
    const state = current?.attributes?.state as string | undefined;
    if (state === 'FAILED') {
      throw new Error(
        `Apple rejected ${fileName}: ${JSON.stringify(current?.attributes?.stateDetails)}`,
      );
    }
    if (state && !['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) {
      console.log(`  ${referenceName}: uploaded (${state})`);
      return image.id;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  console.log(`  ${referenceName}: uploaded; Apple is still processing`);
  return image.id;
}

/** Puts an image in one placement of a language, replacing what is there. */
async function place(
  imageId: string,
  placementType: string,
  localization: Resource,
  locale: string,
) {
  if (localization.id === 'dry-run' || imageId === 'dry-run') {
    console.log(`  ${locale}: would set ${placementType}`);
    return;
  }
  const current = await get(
    `/v1/appStoreVersionLocalizations/${localization.id}/placements?filter[placementType]=${placementType}&limit=50`,
  );
  for (const old of current) await api('DELETE', `/v1/appAssetLibraryPlacements/${old.id}`);
  await api('POST', '/v1/appAssetLibraryPlacements', {
    data: {
      type: 'appAssetLibraryPlacements',
      attributes: { placementType, placementGroup: 'DEFAULT_PROFILE' },
      relationships: {
        image: { data: { type: 'appAssetLibraryImages', id: imageId } },
        appStoreVersionLocalization: {
          data: { type: 'appStoreVersionLocalizations', id: localization.id },
        },
      },
    },
  });
  console.log(`  ${locale}: ${placementType} set`);
}

// --- Main -----------------------------------------------------------------------------------

async function main() {
  const eas = JSON.parse(await readFile(join(ROOT, 'eas.json'), 'utf8'));
  const appId: string = eas.submit.production.ios.ascAppId;
  const appJson = JSON.parse(await readFile(join(ROOT, 'app.json'), 'utf8'));
  const versionString: string = appJson.expo.version;
  const texts = await listings();
  const notes = parseReviewNotes(await readFile(join(ROOT, 'store/apple-review-notes.md'), 'utf8'));
  if (DRY) console.log('Dry run: nothing is changed.\n');

  // The iOS version being prepared
  const versions = await get(`/v1/apps/${appId}/appStoreVersions?filter[platform]=IOS&limit=20`);
  let version = versions.find((v) => EDITABLE.has(v.attributes?.appVersionState));
  const taken = versions.find((v) => v.attributes?.versionString === versionString);
  if (!version && taken) {
    throw new Error(
      `Version ${versionString} is already in App Store Connect (${taken.attributes?.appVersionState}). ` +
        'Raise "version" in app.json for the next release.',
    );
  }
  if (!version) {
    const r = await api('POST', '/v1/appStoreVersions', {
      data: {
        type: 'appStoreVersions',
        attributes: { platform: 'IOS', versionString },
        relationships: { app: { data: { type: 'apps', id: appId } } },
      },
    });
    version = r.data as Resource;
    console.log(`\nVersion ${versionString}: created`);
  } else {
    console.log(
      `\nVersion ${version.attributes?.versionString} (${version.attributes?.appVersionState})`,
    );
  }

  // App information (shared by all versions)
  // Created with a new version, so look it up after the version above.
  const infos = await get(`/v1/apps/${appId}/appInfos`);
  const info = infos.find((i) => i.attributes?.state !== 'READY_FOR_DISTRIBUTION') ?? infos[0];
  if (!info) throw new Error(`App ${appId} not found – check the key's access`);
  console.log(`App information (${info.attributes?.state})`);
  const infoLocs = await get(`/v1/appInfos/${info.id}/appInfoLocalizations?limit=50`);
  for (const [locale, t] of texts) {
    await attempt(`App information ${locale}`, async () => {
      await upsertLocalization(
        'appInfoLocalizations',
        infoLocs.find((l) => l.attributes?.locale === locale),
        locale,
        { name: t.name, subtitle: t.subtitle, privacyPolicyUrl: PRIVACY_URL },
        { name: 'appInfo', type: 'appInfos', id: info.id },
      );
    });
  }
  await attempt('Categories', async () => {
    await api('PATCH', `/v1/appInfos/${info.id}`, {
      data: {
        type: 'appInfos',
        id: info.id,
        relationships: {
          primaryCategory: { data: { type: 'appCategories', id: 'NAVIGATION' } },
          secondaryCategory: { data: { type: 'appCategories', id: 'TRAVEL' } },
        },
      },
    });
    console.log('  categories: Navigation, Travel');
  });
  await attempt('Age rating', async () => {
    const [declaration] = await get(`/v1/appInfos/${info.id}/ageRatingDeclaration`);
    if (!declaration) throw new Error('no age rating declaration');
    await api('PATCH', `/v1/ageRatingDeclarations/${declaration.id}`, {
      data: { type: 'ageRatingDeclarations', id: declaration.id, attributes: AGE_RATING },
    });
    console.log('  age rating: questionnaire answered (none of it applies)');
  });

  const versionId = version.id;
  const copyright = process.env.ASC_COPYRIGHT?.trim();
  await attempt('Version', async () => {
    await api('PATCH', `/v1/appStoreVersions/${versionId}`, {
      data: {
        type: 'appStoreVersions',
        id: versionId,
        attributes: {
          // The build's version (app.json) must match the version in App Store Connect.
          versionString,
          releaseType: 'AFTER_APPROVAL',
          ...(copyright ? { copyright } : {}),
        },
      },
    });
    console.log(
      `  version ${versionString}, released after approval${copyright ? `, © ${copyright}` : ''}`,
    );
  });

  // A dry run that would create the version has nothing to read yet.
  const versionLocs =
    versionId === 'dry-run'
      ? []
      : await get(`/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations?limit=50`);
  const localizationFor = new Map<string, Resource>();
  for (const [locale, t] of texts) {
    await attempt(`Version texts ${locale}`, async () => {
      const loc = await upsertLocalization(
        'appStoreVersionLocalizations',
        versionLocs.find((l) => l.attributes?.locale === locale),
        locale,
        {
          description: t.description,
          keywords: t.keywords,
          promotionalText: t.promotionalText,
          supportUrl: SUPPORT_URL,
          marketingUrl: MARKETING_URL,
        },
        { name: 'appStoreVersion', type: 'appStoreVersions', id: versionId },
      );
      localizationFor.set(locale, loc);
    });
  }

  await attempt('App Review notes', async () => {
    const [detail] = await get(`/v1/appStoreVersions/${versionId}/appStoreReviewDetail`).catch(
      () => [],
    );
    const attributes = { demoAccountRequired: false, notes };
    if (detail) {
      const a = detail.attributes ?? {};
      if (a.notes === notes && a.demoAccountRequired === false) {
        console.log('  App Review: notes unchanged');
        return;
      }
      // Apple wants the contact fields with every update; send back what is there.
      const contact = Object.fromEntries(
        ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail']
          .filter((k) => a[k])
          .map((k) => [k, a[k]]),
      );
      await api('PATCH', `/v1/appStoreReviewDetails/${detail.id}`, {
        data: {
          type: 'appStoreReviewDetails',
          id: detail.id,
          attributes: { ...contact, ...attributes },
        },
      });
    } else {
      await api('POST', '/v1/appStoreReviewDetails', {
        data: {
          type: 'appStoreReviewDetails',
          attributes,
          relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } } },
        },
      });
    }
    console.log('  App Review: notes set, sign-in not required');
  });

  await attempt('Build', async () => {
    const [build] = await get(
      `/v1/builds?filter[app]=${appId}&filter[preReleaseVersion.version]=${versionString}` +
        '&filter[processingState]=VALID&filter[expired]=false&sort=-uploadedDate&limit=1',
    );
    if (!build) throw new Error(`no processed build for ${versionString} yet`);
    await api('PATCH', `/v1/appStoreVersions/${versionId}/relationships/build`, {
      data: { type: 'builds', id: build.id },
    });
    console.log(`  build: ${versionString} (${build.attributes?.version})`);
  });

  if (args.probe) {
    // Apple's own specs for the product page header and search results assets.
    await attempt('Asset library reference data', async () => {
      const ref = await api(
        'GET',
        '/v1/appAssetLibraryRefData?filter[placementTypes]=PRODUCT_PAGE_HEADER_ASSET,APP_STORE_SEARCH_RESULTS_ASSET',
      );
      console.log('\nAsset library reference data (header, search results):');
      console.log(JSON.stringify(ref?.data, null, 1));
      const library = await api('GET', `/v1/apps/${appId}/assetLibrary`);
      console.log(`Asset library: ${library?.data?.id}`);
      const placements = await get(
        `/v1/appStoreVersionLocalizations/${localizationFor.get('sv')?.id}/placements?limit=50`,
      );
      console.log(
        `Placements on sv: ${placements.map((x) => `${x.attributes?.placementType}/${x.attributes?.placementGroup} (${x.attributes?.state})`).join(', ') || '–'}`,
      );
    });
    console.log('\nScreenshots in App Store Connect, per language and display type:');
    let hasDuo = false;
    for (const [locale, loc] of localizationFor) {
      if (loc.id === 'dry-run') continue;
      const sets = await get(`/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`);
      if (sets.length === 0) console.log(`  ${locale}: –`);
      for (const set of sets) {
        const type = set.attributes?.screenshotDisplayType as string;
        hasDuo ||= type === 'APP_IPHONE_DUO';
        const shots = await get(`/v1/appScreenshotSets/${set.id}/appScreenshots?limit=50`);
        const files = shots
          .map((x) => `${x.attributes?.fileName} (${x.attributes?.assetDeliveryState?.state})`)
          .join(', ');
        console.log(`  ${locale} ${type}: ${shots.length} – ${files}`);
      }
    }
    const sv = localizationFor.get('sv');
    if (sv && sv.id !== 'dry-run' && !hasDuo) {
      console.log(
        '\nTrying display type names for iPhone Duo (an empty test set is removed again):',
      );
      for (const type of DUO_CANDIDATES) {
        try {
          const r = await api('POST', '/v1/appScreenshotSets', {
            data: {
              type: 'appScreenshotSets',
              attributes: { screenshotDisplayType: type },
              relationships: {
                appStoreVersionLocalization: {
                  data: { type: 'appStoreVersionLocalizations', id: sv.id },
                },
              },
            },
          });
          console.log(`  ${type}: ACCEPTED`);
          if (r?.data?.id && !DRY) await api('DELETE', `/v1/appScreenshotSets/${r.data.id}`);
        } catch (e) {
          console.log(`  ${type}: ${(e as Error).message.replace(/^POST \S+ → /, '')}`);
        }
      }
    }
    return;
  }

  if (args.creative) {
    console.log('\nProduct page header and search results images (store/art/)');
    await attempt('Creative assets', async () => {
      const library = await api('GET', `/v1/apps/${appId}/assetLibrary`);
      const libraryId = library?.data?.id as string;
      if (!libraryId) throw new Error('no Asset Library for the app');
      const header = await libraryImage(
        libraryId,
        join(ROOT, 'store/art/header.png'),
        'rastcamp-header',
      );
      const search: Record<string, string> = {};
      for (const lang of ['sv', 'nb', 'en'] as const) {
        search[lang] = await libraryImage(
          libraryId,
          join(ROOT, 'store/art', `search-${lang}.png`),
          `rastcamp-search-${lang}`,
        );
      }
      for (const [locale, t] of texts) {
        const localization = localizationFor.get(locale);
        if (!localization) continue;
        await place(header, 'PRODUCT_PAGE_HEADER_ASSET', localization, locale);
        await place(search[t.lang]!, 'APP_STORE_SEARCH_RESULTS_ASSET', localization, locale);
      }
    });
  }

  const duoType = args['duo-type']?.trim();
  if (duoType) {
    console.log(`\nScreenshots (iPhone Duo, ${duoType})`);
    for (const [locale, t] of texts) {
      const localization = localizationFor.get(locale);
      if (!localization || localization.id === 'dry-run') continue;
      await attempt(`Duo screenshots ${locale}`, () =>
        uploadScreenshots(
          localization,
          locale,
          join(ROOT, 'store/screenshots/final/ios-duo', t.lang),
          duoType,
        ),
      );
    }
  }

  if (!args['no-screenshots']) {
    console.log('\nScreenshots (iPhone 6.9")');
    for (const [locale, t] of texts) {
      const localization = localizationFor.get(locale);
      if (!localization) continue;
      if (localization.id === 'dry-run') {
        console.log(`  ${locale}: would upload ${t.lang}/01–06 to the new language`);
        continue;
      }
      await attempt(`Screenshots ${locale}`, () =>
        uploadScreenshots(localization, locale, join(ROOT, 'store/screenshots/final/ios', t.lang)),
      );
    }
  }

  console.log('\nStill in the web UI (App Store Connect API has no endpoint for these):');
  console.log('  App Privacy → "No, we do not collect data" → Publish');
  console.log('  Pricing and Availability → Free, all countries');
  console.log('  App Review Information → contact name, phone, e-mail');
  if (!duoType) {
    console.log('  Screenshots → iPhone Duo: run with --duo-type=APP_IPHONE_DUO');
  }
  if (!copyright) console.log('  Version → Copyright (or set the ASC_COPYRIGHT variable)');
  console.log('  Add for Review → Submit to App Review');
  if (warnings.length > 0) {
    console.log(`\n${warnings.length} step(s) failed:`);
    for (const w of warnings) console.log(`  - ${w}`);
    process.exitCode = 1;
  }
}

await main();
