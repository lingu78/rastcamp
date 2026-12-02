import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { LIMITS, LOCALES, parseListing, parseReviewNotes } from '../appstore/listing.ts';

const ROOT = join(__dirname, '..', '..');
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');

describe('App Store texts from the repo', () => {
  it.each(['sv', 'nb', 'en'])('reads every field of the %s listing within the limits', (lang) => {
    const listing = parseListing(read(`store/listing/${lang}.md`));
    expect(listing.name).toBe('Rastcamp');
    for (const [field, limit] of Object.entries(LIMITS)) {
      if (field in listing) {
        const value = listing[field as keyof typeof listing];
        expect(value.length).toBeGreaterThan(0);
        expect([...value].length).toBeLessThanOrEqual(limit);
      }
    }
    // Keywords: comma-separated, no spaces after the commas (they count against the limit).
    expect(listing.keywords).not.toMatch(/,\s/);
    // The description is the long text only, not the "What's new" section after it.
    expect(listing.description).not.toMatch(/^## /m);
    expect(listing.description).toMatch(/OpenStreetMap/);
  });

  it('maps the repo languages to the App Store Connect locales', () => {
    expect(LOCALES).toEqual({ sv: ['sv'], nb: ['no'], en: ['en-GB', 'en-US'] });
  });

  it('turns the review notes into plain paragraphs with numbered steps', () => {
    const notes = parseReviewNotes(read('store/apple-review-notes.md'));
    expect(notes).not.toMatch(/Sign-in required|🔑/); // the header is for us, not for Apple
    expect(notes).toMatch(/^Rastcamp is a free utility/);
    expect(notes).toMatch(/\n1\. Open the app\. Allow location when asked \(or deny/);
    // Hard-wrapped lines are joined: no line break inside a sentence.
    expect(notes).not.toMatch(/[a-z,]\n[a-z]/);
  });

  it("rejects a listing over Apple's limits", () => {
    const long = 'x'.repeat(31);
    expect(() =>
      parseListing(
        `| F | L | T |\n| - | - | - |\n| a | 30 | ${long} |\n| b | 30 | s |\n| c | 100 | k |\n| d | 170 | p |\n\n## Desc\n\nText`,
      ),
    ).toThrow(/name is 31 characters/);
  });
});
