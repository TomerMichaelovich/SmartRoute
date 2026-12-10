import { numberVariants } from "../classification/hebrew-number";
import { withoutQuantities } from "../classification/list-line";
import { normalizeHebrewText, spellingKey } from "../classification/normalize-hebrew-text";
import type { ShoppingListItem } from "../../domain/entities/shopping-list";

/**
 * The same product written twice on one list ("שמן" and "שמן", "2 שמן", "ביצה" and
 * "ביצים", "פריכיות" and "פרכיות"): the shopper is told it's already there instead of
 * getting a second line. What tells products apart stays: "שמן" and "שמן זית", "חלב 3%"
 * and "חלב 1%", or the same text tapped as different kinds ("קולה" as a six-pack and as a
 * bottle). Collected items don't count - buying it again is a new line.
 */

type ExistingLine = Pick<ShoppingListItem, "rawText" | "checked" | "kindChoice">;

function core(rawText: string): string {
  const normalized = normalizeHebrewText(rawText);
  return withoutQuantities(normalized) || normalized;
}

/** Every key the line may already be on the list under: itself and its other-number forms. */
function keysOf(rawText: string): Set<string> {
  const c = core(rawText);
  return new Set([c, ...numberVariants(c)].map(spellingKey));
}

/** The item already on the list that the new line repeats, if any. */
export function findDuplicateLine<T extends ExistingLine>(
  rawText: string,
  items: readonly T[],
  kindLabel?: string,
): T | undefined {
  if (!core(rawText)) return undefined;
  const keys = keysOf(rawText);
  return items.find(
    (item) =>
      !item.checked &&
      !(kindLabel && item.kindChoice && item.kindChoice.label !== kindLabel) &&
      keys.has(spellingKey(core(item.rawText))),
  );
}

/**
 * New lines split into those to add and those already on the list (or repeated among
 * themselves). `repeated` holds what's shown to the shopper: the earlier line's text.
 */
export function splitDuplicateLines(
  lines: readonly string[],
  items: readonly ExistingLine[],
): { fresh: string[]; repeated: string[] } {
  const fresh: string[] = [];
  const repeated: string[] = [];
  for (const line of lines) {
    const existing = findDuplicateLine(line, items) ?? findDuplicateLine(line, fresh.map((rawText) => ({ rawText })));
    if (existing) {
      if (!repeated.includes(existing.rawText)) repeated.push(existing.rawText);
    } else {
      fresh.push(line);
    }
  }
  return { fresh, repeated };
}
