/**
 * Singular <-> plural forms of what shoppers write: "טורטיות" for the "טורטיה" the
 * stores call it, "גבינות צהובות" for "גבינה צהובה", "תפוח אדמה" for "תפוחי אדמה",
 * "חיתול" for "חיתולים". Hebrew number is mostly a suffix swap, but which one
 * depends on the word, so every plausible form is produced and the caller keeps
 * only those that are exactly a known name or alias - a form that names nothing
 * ("גבינים") costs nothing. Words are normalized (normalizeHebrewText).
 */

const TO_FINAL: Record<string, string> = { כ: "ך", מ: "ם", נ: "ן", פ: "ף", צ: "ץ" };
const FROM_FINAL: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

/** The word with its last letter in final form, as it's spelled at the end of a word. */
const finalize = (word: string) => word.slice(0, -1) + (TO_FINAL[word.slice(-1)] ?? word.slice(-1));
/** The word with a final last letter made regular, so a suffix can follow it. */
const unfinalize = (word: string) => word.slice(0, -1) + (FROM_FINAL[word.slice(-1)] ?? word.slice(-1));

/**
 * Words the suffix rules get wrong: an irregular plural ("פרי" / "פירות"), or a
 * word whose regular-looking form is another product ("פירה" isn't one "פירות").
 */
const IRREGULAR: Record<string, string[]> = {
  פרי: ["פירות"],
  פירות: ["פרי"],
  פירה: [],
  דג: ["דגים"],
  רוטב: ["רטבים"],
  רטבים: ["רוטב"],
  עדשים: [],
};

const HEBREW_WORD = /^[א-ת]+$/;
const MAX_VARIANTS = 150;

/** The other-number forms of one word; `last` says whether it ends the phrase (else it may be in construct, "תפוחי אדמה"). */
export function wordNumberForms(word: string, last = true): string[] {
  if (word in IRREGULAR) return IRREGULAR[word];
  if (!HEBREW_WORD.test(word) || word.length < 3) return [];
  const forms: string[] = [];

  if (word.endsWith("ים") && word.length >= 4) {
    // תפוזים -> תפוז, ביצים -> ביצה, כנפיים -> כנף
    const stem = word.slice(0, -2);
    forms.push(finalize(stem), stem + "ה");
    if (stem.endsWith("י") && stem.length >= 3) forms.push(finalize(stem.slice(0, -1)));
  } else if (word.endsWith("ות") && word.length >= 4) {
    // גבינות -> גבינה, צלחות -> צלחת, שקיות -> שקית, כוסות -> כוס, עוגיות -> עוגייה
    const stem = word.slice(0, -2);
    forms.push(stem + "ה", stem + "ת", finalize(stem));
    if (stem.endsWith("י")) forms.push(stem + "יה");
  } else {
    if (!last && word.endsWith("י") && word.length >= 4) {
      // Plural construct: תפוחי (אדמה) -> תפוח, תפוחים
      const stem = word.slice(0, -1);
      forms.push(finalize(stem), stem + "ים");
    }
    if (word.endsWith("ייה")) {
      forms.push(word.slice(0, -3) + "יות"); // עוגייה -> עוגיות
    } else if (word.endsWith("ה")) {
      const stem = word.slice(0, -1);
      forms.push(stem + "ות", stem + "ים"); // גבינה -> גבינות, ביצה -> ביצים
    } else if (word.endsWith("ת")) {
      forms.push(word.slice(0, -1) + "ות", word + "ים"); // צלחת -> צלחות, זית -> זיתים
    } else {
      const base = unfinalize(word);
      forms.push(base + "ים", base + "ות", base + "יים"); // חיתול -> חיתולים, כוס -> כוסות, כנף -> כנפיים
      if (!last) forms.push(base + "י"); // תפוח (אדמה) -> תפוחי
    }
  }
  return [...new Set(forms)].filter((f) => f !== word && f.length >= 2);
}

/**
 * The phrase with its words' number changed, in every combination (adjectives agree:
 * "גבינות צהובות" -> "גבינה צהובה"; a construct changes alone: "תפוח אדמה" -> "תפוחי
 * אדמה"). Counts, sizes and non-Hebrew words stay as they are. Excludes the phrase itself.
 */
export function numberVariants(text: string): string[] {
  const words = text.split(" ");
  const options = words.map((word, i) => [word, ...wordNumberForms(word, i === words.length - 1)]);
  let phrases: string[][] = [[]];
  for (const choices of options) {
    const next: string[][] = [];
    for (const phrase of phrases) {
      for (const choice of choices) {
        if (next.length >= MAX_VARIANTS) break;
        next.push([...phrase, choice]);
      }
    }
    phrases = next;
  }
  return [...new Set(phrases.map((p) => p.join(" ")))].filter((p) => p !== text);
}
