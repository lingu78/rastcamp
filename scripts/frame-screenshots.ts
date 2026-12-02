/**
 * Turns raw device screenshots (store/screenshots/raw/<platform>/<lang>/NN-name.png) into
 * store-ready images with a caption band (store/screenshots/final/<platform>/<lang>/…):
 *   ios     → 1320×2868 (6.9" iPhone)
 *   ios-duo → 2007×2853 (iPhone Duo, inner display; required from April 2027 for apps built
 *             with the iOS 27.1 SDK, and it earns the "made for iPhone Duo" badge)
 *
 *   node scripts/frame-screenshots.ts [ios] [ios-duo]   (targets without raw shots are skipped)
 */
import { existsSync, readdirSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = { ios: [1320, 2868], 'ios-duo': [2007, 2853] } as const;
type Platform = keyof typeof SIZES;

/**
 * iPhone Duo sizes App Store Connect accepts (inner and outer display, portrait and landscape).
 * A raw shot from one of them keeps its display's size; anything else gets the target's default.
 */
const DUO_SIZES: readonly (readonly [number, number])[] = [
  [2007, 2853],
  [2853, 2007],
  [1398, 2034],
  [2034, 1398],
];

function canvasSize(
  platform: Platform,
  width?: number,
  height?: number,
): readonly [number, number] {
  if (platform !== 'ios-duo' || !width || !height) return SIZES[platform];
  // Same display, up to rounding: compare aspect ratios.
  const match = DUO_SIZES.find(([w, h]) => Math.abs(w / h - width / height) < 0.01);
  return match ?? SIZES[platform];
}

export const CAPTIONS: Record<string, Record<'sv' | 'nb' | 'en', string>> = {
  '01-map-filter': {
    sv: 'Hitta närmaste ställplats och tömning',
    nb: 'Finn nærmeste bobilplass og tømming',
    en: 'Find the nearest motorhome stop and dump station',
  },
  '02-nearby': {
    sv: 'Sorterat efter avstånd – med riktning',
    nb: 'Sortert etter avstand – med retning',
    en: 'Sorted by distance – with direction',
  },
  '03-detail': {
    sv: 'Avgift, el, dusch, tömning – och vägbeskrivning',
    nb: 'Avgift, strøm, dusj, tømming – og veibeskrivelse',
    en: 'Fees, power, showers, disposal – and directions',
  },
  '04-favorites': {
    sv: 'Spara favoriter för resan',
    nb: 'Lagre favoritter for turen',
    en: 'Save favourites for the trip',
  },
  '06-search': {
    sv: 'Sök ort – se vad som finns nära',
    nb: 'Søk etter sted – se hva som er i nærheten',
    en: "Search a town – see what's nearby",
  },
  '05-offline': {
    sv: 'Fungerar utan täckning',
    nb: 'Fungerer uten dekning',
    en: 'Works without signal',
  },
};

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const FONT = 'Helvetica Neue, Helvetica, DejaVu Sans, Arial, sans-serif';

/** Rendered width of one caption line (px), measured with the same SVG renderer. */
async function textWidth(line: string, fontSize: number): Promise<number> {
  const w = Math.ceil(fontSize * line.length);
  const h = Math.ceil(fontSize * 2);
  const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="${w}" height="${h}" fill="#fff"/><text x="${fontSize / 2}" y="${fontSize * 1.4}" font-family="${FONT}" font-weight="700" font-size="${fontSize}" fill="#000">${escapeXml(line)}</text></svg>`;
  const { info } = await sharp(Buffer.from(svg)).trim().toBuffer({ resolveWithObject: true });
  return info.width;
}

/** Splits a caption into at most two balanced lines. */
function lines(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(' ');
  let best: [string, string] = [text, ''];
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) [best, bestDiff] = [[a, b], diff];
  }
  return best;
}

async function frame(platform: Platform, lang: 'sv' | 'nb' | 'en', file: string): Promise<void> {
  const raw = sharp(join(ROOT, 'store/screenshots/raw', platform, lang, file));
  const meta = await raw.metadata();
  const [W, H] = canvasSize(platform, meta.width, meta.height);
  const key = file.replace(/\.png$/, '');
  const caption = CAPTIONS[key]?.[lang] ?? '';
  // Sizes follow the short side, so a landscape canvas (iPhone Duo) keeps the same proportions.
  const S = Math.min(W, H);
  const landscape = W > H;
  const band = Math.round(H * 0.17);
  const margin = Math.round(S * 0.07);
  // Fit the shot below the caption band, also when it is wide (iPhone Duo's inner display).
  const aspect = (meta.width ?? W) / (meta.height ?? H);
  const shotH = Math.round(Math.min(H - band - margin, (W - 2 * margin) / aspect));
  const shotW = Math.round(aspect * shotH);
  const radius = Math.round(S * 0.05);
  const shot = await raw
    .resize(shotW, shotH)
    .composite([
      {
        input: Buffer.from(
          `<svg width="${shotW}" height="${shotH}"><rect width="${shotW}" height="${shotH}" rx="${radius}" ry="${radius}"/></svg>`,
        ),
        blend: 'dest-in',
      },
    ])
    .png()
    .toBuffer();
  const textLines = landscape ? [caption] : lines(caption, 26);
  // Shrink long captions so every line keeps a margin on both sides.
  let fontSize = Math.round(S * 0.062);
  const widest = Math.max(0, ...(await Promise.all(textLines.map((l) => textWidth(l, fontSize)))));
  if (widest > W * 0.88) fontSize = Math.floor((fontSize * W * 0.88) / widest);
  const textY = band / 2 - ((textLines.length - 1) * fontSize * 1.2) / 2 + fontSize * 0.35;
  const text = textLines
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${textY + i * fontSize * 1.2}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${fontSize}" fill="#FFFFFF">${escapeXml(l)}</text>`,
    )
    .join('');
  const background = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E6B3F"/><stop offset="1" stop-color="#1F4D2C"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>${text}</svg>`;
  const out = join(ROOT, 'store/screenshots/final', platform, lang, file);
  await mkdir(dirname(out), { recursive: true });
  // sharp applies composite after flatten, so flatten in a second pass: the stores want
  // 24-bit PNGs without alpha.
  const composed = await sharp(Buffer.from(background))
    .composite([
      {
        input: shot,
        left: Math.round((W - shotW) / 2),
        top: band + Math.round((H - band - margin - shotH) / 2),
      },
    ])
    .png()
    .toBuffer();
  await sharp(composed)
    .flatten({ background: '#1F4D2C' })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(out);
}

const platforms = (
  process.argv.slice(2).length ? process.argv.slice(2) : ['ios', 'ios-duo']
) as Platform[];
for (const platform of platforms) {
  for (const lang of ['sv', 'nb', 'en'] as const) {
    const dir = join(ROOT, 'store/screenshots/raw', platform, lang);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)
      .filter((f) => f.endsWith('.png'))
      .sort()) {
      await frame(platform, lang, file);
      console.log(`✔ ${platform}/${lang}/${file}`);
    }
  }
}
