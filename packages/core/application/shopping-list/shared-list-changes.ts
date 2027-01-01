import type { ShoppingListItem } from "../../domain/entities/shopping-list";
import { listItemCheckState } from "./shared-checks";

/**
 * What a shopper mid-trip is told when another participant changes the shared
 * list: the items they added and the ones they took off. Pure, so the list-mode
 * screen, the route screen and the tests share one definition.
 */

/** An item as last seen on the list: its name (to still name it once removed) and whether it was taken. */
export interface SeenListItem {
  name: string;
  taken: boolean;
}

export function seenListItems(items: ShoppingListItem[], nowMs: number): Map<string, SeenListItem> {
  return new Map(items.map((item) => [item.id, { name: item.rawText, taken: listItemCheckState(item, nowMs).checked }]));
}

export interface SharedListRemoval {
  itemId: string;
  name: string;
}

export interface SharedListChanges {
  added: ShoppingListItem[];
  removed: SharedListRemoval[];
}

/**
 * The list as just fetched, against how it was last seen. An item this shopper added
 * is no news to them. An item that was marked taken before it left the list was bought
 * (another shopper finished and took their purchases off), not taken off the list -
 * that isn't reported as a removal.
 */
export function sharedListChanges(
  seen: ReadonlyMap<string, SeenListItem>,
  items: ShoppingListItem[],
  myUserId: string | null,
): SharedListChanges {
  const ids = new Set(items.map((i) => i.id));
  const added = items.filter((i) => !seen.has(i.id) && (!myUserId || i.addedByUserId !== myUserId));
  const removed: SharedListRemoval[] = [];
  for (const [itemId, item] of seen) {
    if (!ids.has(itemId) && !item.taken) removed.push({ itemId, name: item.name });
  }
  return { added, removed };
}

/**
 * Folds newer changes into a notice still open on screen: an item added and then
 * taken off again before the shopper looked drops out of both; nothing repeats.
 */
export function mergeSharedListChanges(open: SharedListChanges, next: SharedListChanges): SharedListChanges {
  const goneIds = new Set(next.removed.map((r) => r.itemId));
  const openAddedIds = new Set(open.added.map((i) => i.id));
  const openRemovedIds = new Set(open.removed.map((r) => r.itemId));
  return {
    added: [
      ...open.added.filter((i) => !goneIds.has(i.id)),
      ...next.added.filter((i) => !openAddedIds.has(i.id)),
    ],
    removed: [
      ...open.removed,
      ...next.removed.filter((r) => !openAddedIds.has(r.itemId) && !openRemovedIds.has(r.itemId)),
    ],
  };
}
