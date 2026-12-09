// Hebrew niqqud (vowel points) and cantillation marks (U+0591-U+05C7) - purely decorative for matching.
const NIQQUD_REGEX = /[֑-ׇ]/g;
// Punctuation that shows up in pasted shopping lists but carries no matching signal, incl.
// Hebrew geresh/gershayim (U+05F3, U+05F4). Deliberately keeps "%" - meaningful in "חלב 3%".
const PUNCTUATION_REGEX = /["'.,;:!?()[\]{}\-_/\\׳״]/g;

/**
 * Base normalization shared by every classification layer: strips niqqud and
 * punctuation, lowercases, and collapses whitespace. Does not touch prefixes,
 * plural/singular suffixes, or synonyms - that's the normalization layer's job.
 */
/**
 * The same word spelled with or without an inner yod ("פרכיות" / "פריכיות", "גבנה" /
 * "גבינה") gives one key: a yod inside a word is dropped, a first or last one kept
 * ("יין", "חלבי"). Vav is left alone - "שמן" and "שומן" are different products.
 * For a normalized text (normalizeHebrewText).
 */
export function spellingKey(normalized: string): string {
  return normalized
    .split(" ")
    .map((word) => (word.length > 2 ? word[0] + word.slice(1, -1).replace(/י/g, "") + word.slice(-1) : word))
    .join(" ");
}

export function normalizeHebrewText(text: string): string {
  return text
    .replace(NIQQUD_REGEX, "")
    .replace(PUNCTUATION_REGEX, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
