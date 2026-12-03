/**
 * Reads the App Store texts from the repo (store/listing/<lang>.md, store/apple-review-notes.md)
 * into the fields App Store Connect wants. Pure functions, so they can be tested without the API.
 */

export type Listing = {
  name: string;
  subtitle: string;
  keywords: string;
  promotionalText: string;
  description: string;
};

/** Limits App Store Connect enforces (characters). */
export const LIMITS = {
  name: 30,
  subtitle: 30,
  keywords: 100,
  promotionalText: 170,
  description: 4000,
  reviewNotes: 4000,
} as const;

/** Repo language → App Store Connect locales (Norwegian is "no"; English goes to UK and US). */
export const LOCALES: Record<'sv' | 'nb' | 'en', readonly string[]> = {
  sv: ['sv'],
  nb: ['no'],
  en: ['en-GB', 'en-US'],
};

/**
 * Parses a listing file: the table's first four rows are app name, subtitle, keywords and
 * promotional text (the third column); the description is the section after the table, up to
 * the next "## " heading.
 */
export function parseListing(markdown: string): Listing {
  const rows = markdown
    .split('\n')
    .filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l))
    .slice(1) // header row
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
  if (rows.length < 4) throw new Error('Listing table needs name, subtitle, keywords, promo rows');
  const [name = '', subtitle = '', keywords = '', promotionalText = ''] = rows
    .slice(0, 4)
    .map((r) => r[2] ?? '');

  const section = markdown.split(/^## /m)[1];
  if (section === undefined) throw new Error('Listing has no description section');
  const description = section.split('\n').slice(1).join('\n').trim();

  const listing: Listing = { name, subtitle, keywords, promotionalText, description };
  for (const [field, limit] of Object.entries(LIMITS)) {
    const value = listing[field as keyof Listing];
    if (value !== undefined && [...value].length > limit) {
      throw new Error(`${field} is ${[...value].length} characters (limit ${limit})`);
    }
  }
  if (!name || !description) throw new Error('Listing lacks a name or a description');
  return listing;
}

/**
 * The text for "Notes" in App Review Information: everything after the first "---" line, with
 * the hard-wrapped Markdown lines joined (numbered items stay on their own lines).
 */
export function parseReviewNotes(markdown: string): string {
  const body = markdown.split(/^---$/m)[1];
  if (!body) throw new Error('Review notes need a "---" line before the text');
  const blocks = body
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const items: string[] = [];
      for (const line of block.split('\n')) {
        if (items.length > 0 && !/^\d+\.\s/.test(line)) {
          items[items.length - 1] += ` ${line.trim()}`;
        } else {
          items.push(line.trim());
        }
      }
      return items.join('\n');
    });
  const notes = blocks.join('\n\n');
  if ([...notes].length > LIMITS.reviewNotes) throw new Error('Review notes are too long');
  return notes;
}
