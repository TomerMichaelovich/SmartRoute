import type { ClassificationLayer } from "../classification-layer.interface";
import { exactAliasMatch } from "../imported-aliases";
import { inflectedForms, listLineCores } from "../list-line";
import { normalizeHebrewText } from "../normalize-hebrew-text";

/**
 * Colloquial/brand substitutions that aren't simple string edits, e.g. a brand
 * name that should resolve to the generic product it's colloquially used for.
 */
const SYNONYMS: Record<string, string> = Object.fromEntries(
  Object.entries({
    "קוקה קולה": "קולה",
    קוק: "קולה",
    תפוד: "תפוח אדמה",
    תפודים: "תפוחי אדמה",
    פיירי: "סבון כלים",
    קולגייט: "משחת שיניים",
    האגיס: "חיתולים",
    פמפרס: "חיתולים",
    "חלב שוקו": "שוקו",
    מילקי: "מעדן",
    דני: "מעדן",
    "ז'אוול": "אקונומיקה",
    "סנו ז'אוול": "אקונומיקה",
  }).map(([from, to]) => [normalizeHebrewText(from), normalizeHebrewText(to)]),
);

const BOUND_PREFIXES = ["ה", "ו", "ב", "ל", "מ"];

function rewrites(text: string, variants: Set<string>): void {
  const synonym = SYNONYMS[text];
  if (synonym) variants.add(synonym);

  for (const prefix of BOUND_PREFIXES) {
    if (text.startsWith(prefix) && text.length > prefix.length + 1) {
      variants.add(text.slice(prefix.length));
    }
  }
}

/**
 * Candidate rewrites of `normalized` worth re-checking against the exact-match
 * corpus: the line itself rewritten, then the line without counts, units and
 * brands ("3 חלב", "פסטה ברילה"), as is and rewritten.
 */
function candidateVariants(normalized: string): string[] {
  const variants = new Set<string>();
  rewrites(normalized, variants);
  for (const core of listLineCores(normalized)) {
    variants.add(core);
    rewrites(core, variants);
  }
  variants.delete(normalized);
  return Array.from(variants);
}

/**
 * Applies synonym/prefix rewrites and re-attempts an exact match, then the line
 * in the other number ("טורטיות" -> "טורטיה", "גבינות צהובות" -> "גבינה צהובה").
 * A rewrite is only ever surfaced if it lands on a real catalog entry - this
 * is what keeps prefix/suffix rewriting safe against mangling real product
 * names that legitimately start or end with those letters.
 */
export const normalizationLayer: ClassificationLayer = {
  name: "normalization",
  acceptThreshold: 0.9,
  async classify(_rawText, ctx) {
    const byAlias = new Map<string, string>();
    for (const product of ctx.products) {
      for (const alias of product.normalizedAliases) if (!byAlias.has(alias)) byAlias.set(alias, product.id);
    }
    const firstHit = (variants: string[]) => {
      for (const variant of variants) {
        const productId = byAlias.get(variant);
        if (productId) return { productId, confidence: 0.9 };
      }
      return null;
    };
    const rewritten = firstHit(candidateVariants(ctx.normalized));
    if (rewritten) return rewritten;
    // A line the stores' products are named exactly ("דניות" - cookies) is theirs, not
    // a generic product's in the other number ("דני"): the imported-alias layer takes it.
    if (ctx.aliases && exactAliasMatch(ctx.normalized, ctx.aliases, { inflected: false })) return null;
    return firstHit(inflectedForms(ctx.normalized));
  },
};
