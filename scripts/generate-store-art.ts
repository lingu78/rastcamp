/**
 * App Store creative assets (iOS 27 product page): the product page header and the search
 * results image. Specs from App Store Connect (appAssetLibraryRefData, 2026-12-03):
 *   header          3840×1646 (21:9), PNG, no alpha; key art inside the safe area
 *                   1646×661 at (1097, 493)
 *   search results  3:2, 1920×1280 … 3840×2560, PNG/JPEG, no alpha; safe area 2168×1030 at
 *                   (836, 765) on 3840×2560
 * Apple: one clear idea, short localized text at most, no prices, URLs or © symbols – so no
 * real map tiles (they need "© OpenStreetMap"); the header is an illustration in the app's
 * colours with its six category markers along a road, the search image shows the app itself.
 *
 *   node scripts/generate-store-art.ts      → store/art/header.png, store/art/search-<lang>.png
 * Needs store/screenshots/raw/ios/<lang>/ (from the store-screenshots-ios branch, see
 * store/screenshots/README.md).
 */
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import { CATEGORY_COLORS, CATEGORY_GLYPHS } from '../src/theme/categories.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'store/art');
const FONT = 'Inter Display, Inter, Helvetica Neue, Helvetica, DejaVu Sans, sans-serif';
const CATEGORIES = [
  'caravan_site',
  'camp_site',
  'dump_station',
  'water',
  'rest_area',
  'lpg',
] as const;

const TEXT = {
  sv: { title: 'Hitta närmaste ställplats och tömning', sub: 'Fungerar utan täckning' },
  nb: { title: 'Finn nærmeste bobilplass og tømming', sub: 'Fungerer uten dekning' },
  en: { title: 'Find the nearest motorhome stop and dump station', sub: 'Works without signal' },
} as const;

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Background: the app's forest green with faint contour lines, like a topographic map. */
function landscape(W: number, H: number, seed: number): string {
  const lines: string[] = [];
  const centres: [number, number][] = [
    [W * 0.18, H * 0.3],
    [W * 0.82, H * 0.72],
    [W * 0.55, H * -0.1],
  ];
  centres.forEach(([cx, cy], c) => {
    for (let ring = 1; ring <= 9; ring++) {
      const r = ring * Math.min(W, H) * 0.11;
      const pts: string[] = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const wobble =
          1 +
          0.07 * Math.sin(3 * a + seed + c + ring * 0.4) +
          0.04 * Math.sin(5 * a + seed * 2 + ring);
        pts.push(
          `${(cx + Math.cos(a) * r * 1.35 * wobble).toFixed(1)},${(cy + Math.sin(a) * r * wobble).toFixed(1)}`,
        );
      }
      lines.push(
        `<polyline points="${pts.join(' ')}" fill="none" stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="${Math.max(3, W / 1200)}"/>`,
      );
    }
  });
  return `<defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#3A7D4C"/><stop offset="0.55" stop-color="#2E6B3F"/><stop offset="1" stop-color="#1A4226"/>
      </linearGradient>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="${W / 400}" stdDeviation="${W / 300}" flood-color="#000" flood-opacity="0.35"/>
      </filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>${lines.join('')}`;
}

/** A category marker like the app's: coloured disc, white glyph, white ring. */
function badge(category: (typeof CATEGORIES)[number], cx: number, cy: number, d: number): string {
  const s = d / 24;
  const glyph = CATEGORY_GLYPHS[category];
  const strokes = (glyph.stroke ?? [])
    .map(
      (p) =>
        `<path d="${p}" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('');
  const fills = (glyph.fill ?? []).map((p) => `<path d="${p}" fill="#FFFFFF"/>`).join('');
  return `<g filter="url(#shadow)">
      <circle cx="${cx}" cy="${cy}" r="${d / 2 + d * 0.07}" fill="#FFFFFF"/>
      <circle cx="${cx}" cy="${cy}" r="${d / 2}" fill="${CATEGORY_COLORS[category]}"/>
    </g>
    <g transform="translate(${cx - d / 2} ${cy - d / 2}) scale(${s}) translate(4.8 4.8) scale(0.6)">${strokes}${fills}</g>`;
}

async function header(): Promise<void> {
  const W = 3840;
  const H = 1646;
  // The road: a gentle S through the middle of the safe area (1097…2743 × 493…1154).
  const roadY = (x: number) => 823 - 170 * Math.sin((2 * Math.PI * (x - 1920)) / 2900);
  const road: string[] = [];
  for (let x = -100; x <= W + 100; x += 20) road.push(`${x},${roadY(x).toFixed(1)}`);
  const d = 196;
  const step = (1646 - d - 40) / 5;
  const markers = CATEGORIES.map((c, i) => {
    const x = 1097 + 20 + d / 2 + i * step;
    return badge(c, x, roadY(x), d);
  }).join('');
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${landscape(W, H, 1)}
    <polyline points="${road.join(' ')}" fill="none" stroke="#0F2A17" stroke-opacity="0.35" stroke-width="104" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${road.join(' ')}" fill="none" stroke="#E8E1CC" stroke-width="84" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${road.join(' ')}" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-dasharray="46 38" stroke-linecap="round"/>
    ${markers}</svg>`;
  await write(svg, 'header.png');
}

/** Rounded phone with a thin dark bezel around a raw screenshot. */
async function phone(file: string, h: number): Promise<{ input: Buffer; w: number }> {
  const meta = await sharp(file).metadata();
  const w = Math.round(((meta.width ?? 1320) / (meta.height ?? 2868)) * h);
  const bezel = Math.round(h * 0.014);
  const r = Math.round(w * 0.13);
  const screen = await sharp(file)
    .resize(w - 2 * bezel, h - 2 * bezel)
    .composite([
      {
        input: Buffer.from(
          `<svg width="${w - 2 * bezel}" height="${h - 2 * bezel}"><rect width="100%" height="100%" rx="${r - bezel}" ry="${r - bezel}"/></svg>`,
        ),
        blend: 'dest-in',
      },
    ])
    .png()
    .toBuffer();
  const input = await sharp(
    Buffer.from(
      `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#0E1F14"/></svg>`,
    ),
  )
    .composite([{ input: screen, left: bezel, top: bezel }])
    .png()
    .toBuffer();
  return { input, w };
}

/** Width of a line of text at a font size (rendered, so it matches the output). */
async function textWidth(text: string, size: number, weight: number): Promise<number> {
  const svg = `<svg width="${text.length * size}" height="${size * 2}" xmlns="http://www.w3.org/2000/svg"><text x="0" y="${size * 1.4}" font-family="${FONT}" font-weight="${weight}" font-size="${size}" fill="#000">${escapeXml(text)}</text></svg>`;
  const { info } = await sharp(Buffer.from(svg))
    .flatten({ background: '#fff' })
    .trim()
    .toBuffer({ resolveWithObject: true });
  return info.width;
}

async function wrap(text: string, size: number, weight: number, max: number): Promise<string[]> {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && (await textWidth(next, size, weight)) > max) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function search(lang: keyof typeof TEXT): Promise<void> {
  const W = 3840;
  const H = 2560;
  const safe = { x: 836, y: 765, w: 2168, h: 1030 };
  const raw = (f: string) => join(ROOT, 'store/screenshots/raw/ios', lang, f);
  const ph = safe.h - 20;
  const map = await phone(raw('01-map-filter.png'), ph);
  const list = await phone(raw('02-nearby.png'), ph);
  const gap = 28;
  const phonesW = map.w + gap + list.w;
  const textX = safe.x + 20;
  const textMax = safe.w - phonesW - 110;

  const titleSize = 112;
  const title = await wrap(TEXT[lang].title, titleSize, 800, textMax);
  const subSize = 64;
  const badgeD = 104;
  const blockH = title.length * titleSize * 1.12 + 40 + subSize * 1.3 + 56 + badgeD;
  let y = safe.y + (safe.h - blockH) / 2 + titleSize * 0.9;
  const titleSvg = title
    .map(
      (l, i) =>
        `<text x="${textX}" y="${y + i * titleSize * 1.12}" font-family="${FONT}" font-weight="800" font-size="${titleSize}" fill="#FFFFFF">${escapeXml(l)}</text>`,
    )
    .join('');
  y += (title.length - 1) * titleSize * 1.12 + 40 + subSize * 1.1;
  const subSvg = `<text x="${textX}" y="${y}" font-family="${FONT}" font-weight="500" font-size="${subSize}" fill="#FFFFFF" fill-opacity="0.85">${escapeXml(TEXT[lang].sub)}</text>`;
  y += subSize * 0.3 + 56 + badgeD / 2;
  const badges = CATEGORIES.map((c, i) =>
    badge(c, textX + badgeD / 2 + 8 + i * (badgeD + 34), y, badgeD),
  ).join('');

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${landscape(W, H, 2)}${titleSvg}${subSvg}${badges}</svg>`;
  const phonesX = safe.x + safe.w - phonesW - 10;
  const phonesY = safe.y + 10;
  const shadow = await sharp(
    Buffer.from(
      `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="s"><feGaussianBlur stdDeviation="28"/></filter></defs>
        <rect x="${phonesX + 6}" y="${phonesY + 26}" width="${map.w}" height="${ph}" rx="${map.w * 0.13}" fill="#000" fill-opacity="0.35" filter="url(#s)"/>
        <rect x="${phonesX + map.w + gap + 6}" y="${phonesY + 26}" width="${list.w}" height="${ph}" rx="${list.w * 0.13}" fill="#000" fill-opacity="0.35" filter="url(#s)"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
  const base = await sharp(Buffer.from(svg)).png().toBuffer();
  await mkdir(OUT, { recursive: true });
  await sharp(base)
    .composite([
      { input: shadow, left: 0, top: 0 },
      { input: map.input, left: phonesX, top: phonesY },
      { input: list.input, left: phonesX + map.w + gap, top: phonesY },
    ])
    .flatten({ background: '#2E6B3F' })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(join(OUT, `search-${lang}.png`));
  console.log(`✔ search-${lang}.png`);
}

async function write(svg: string, name: string): Promise<void> {
  await mkdir(OUT, { recursive: true });
  await sharp(Buffer.from(svg))
    .flatten({ background: '#2E6B3F' })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(join(OUT, name));
  console.log(`✔ ${name}`);
}

await header();
for (const lang of ['sv', 'nb', 'en'] as const) await search(lang);
