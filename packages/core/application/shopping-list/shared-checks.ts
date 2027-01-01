import type { ShoppingListItem } from "../../domain/entities/shopping-list";

/**
 * Live shopping progress on a shared list. The shopping screens (route, list
 * mode) keep their ticks locally and mirror them onto the list's items
 * (`checked` / `notFound`), so the other participants see what was taken and
 * what is left, and two people shopping the same list see each other's ticks.
 *
 * Pure, so the app's sync hook, the home card and tests share one definition.
 */

/** Ticks older than this are from an earlier trip (one abandoned without "finish") and are ignored. */
export const CHECK_FRESH_MS = 12 * 60 * 60 * 1000;

/** An item's state as stored on the list: taken, or looked for and not found. */
export interface ItemCheckState {
  checked: boolean;
  notFound: boolean;
}

const NONE: ItemCheckState = { checked: false, notFound: false };

export const sameCheckState = (a: ItemCheckState, b: ItemCheckState): boolean =>
  a.checked === b.checked && a.notFound === b.notFound;

const isFresh = (at: string | undefined, nowMs: number): boolean => {
  // A tick written before timestamps existed counts as fresh rather than vanishing.
  if (!at) return true;
  const ms = Date.parse(at);
  return Number.isNaN(ms) || nowMs - ms < CHECK_FRESH_MS;
};

/** The item's current state on the list, with stale ticks from an earlier trip dropped. */
export function listItemCheckState(item: ShoppingListItem, nowMs: number): ItemCheckState {
  const notFound = Boolean(item.notFound) && isFresh(item.notFoundAt, nowMs);
  const checked = !notFound && Boolean(item.checked) && isFresh(item.checkedAt, nowMs);
  return { checked, notFound };
}

/**
 * The shopping screens' local sets -> the list's state. Locally a not-found item is
 * also in `checked` (it counts as done); on the list it is only `notFound`.
 */
export function localCheckState(itemId: string, checked: ReadonlySet<string>, notFound: ReadonlySet<string>): ItemCheckState {
  const isNotFound = notFound.has(itemId);
  return { checked: checked.has(itemId) && !isNotFound, notFound: isNotFound };
}

export interface ReconcileInput {
  /** The list as just fetched. */
  items: ShoppingListItem[];
  checked: ReadonlySet<string>;
  notFound: ReadonlySet<string>;
  /** This device's changes the list doesn't show yet. */
  pending: ReadonlyMap<string, ItemCheckState>;
  /** First sync of this screen: local ticks made before it (offline, an earlier visit) are sent, not overwritten. */
  initial: boolean;
  nowMs: number;
}

export interface ReconcileResult {
  checked: Set<string>;
  notFound: Set<string>;
  /** Still unconfirmed by the list after this fetch. */
  pending: Map<string, ItemCheckState>;
  /** The list's state per item, as this fetch showed it (after `toSend` lands, theirs). */
  known: Map<string, ItemCheckState>;
  /** Changes to (re)send to the list. */
  toSend: [string, ItemCheckState][];
  /** Whether `checked` / `notFound` differ from the input. */
  changed: boolean;
}

/**
 * Merges a fetched list into the local ticks. The list wins - another shopper's
 * tick or untick shows up here - except for this device's own changes still on
 * their way, which are kept and sent again until the list shows them.
 * Local ids that aren't on the list are left alone.
 */
export function reconcileChecks({ items, checked, notFound, pending, initial, nowMs }: ReconcileInput): ReconcileResult {
  const nextChecked = new Set(checked);
  const nextNotFound = new Set(notFound);
  const nextPending = new Map<string, ItemCheckState>();
  const known = new Map<string, ItemCheckState>();
  const toSend: [string, ItemCheckState][] = [];

  for (const item of items) {
    const onList = listItemCheckState(item, nowMs);
    known.set(item.id, onList);
    const local = localCheckState(item.id, checked, notFound);
    const mine = pending.get(item.id) ?? (initial && !sameCheckState(local, NONE) ? local : undefined);
    if (mine) {
      if (!sameCheckState(mine, onList)) {
        nextPending.set(item.id, mine);
        toSend.push([item.id, mine]);
      }
      continue;
    }
    if (sameCheckState(local, onList)) continue;
    if (onList.checked || onList.notFound) nextChecked.add(item.id);
    else nextChecked.delete(item.id);
    if (onList.notFound) nextNotFound.add(item.id);
    else nextNotFound.delete(item.id);
  }

  const changed =
    nextChecked.size !== checked.size ||
    nextNotFound.size !== notFound.size ||
    [...nextChecked].some((id) => !checked.has(id)) ||
    [...nextNotFound].some((id) => !notFound.has(id));
  return { checked: nextChecked, notFound: nextNotFound, pending: nextPending, known, toSend, changed };
}

/**
 * The local changes since the list was last seen: items whose local state differs
 * from both what the list showed and what is already on its way.
 */
export function localChanges(
  known: ReadonlyMap<string, ItemCheckState>,
  pending: ReadonlyMap<string, ItemCheckState>,
  checked: ReadonlySet<string>,
  notFound: ReadonlySet<string>,
): [string, ItemCheckState][] {
  const changes: [string, ItemCheckState][] = [];
  for (const [id, onList] of known) {
    const local = localCheckState(id, checked, notFound);
    const sent = pending.get(id);
    if (sent ? !sameCheckState(local, sent) : !sameCheckState(local, onList)) changes.push([id, local]);
  }
  return changes;
}

export interface ListProgress {
  taken: number;
  notFound: number;
  total: number;
  /** Who ticked items, in order of their first tick (guests' ticks carry no name). */
  shoppers: string[];
}

/** How far the current shopping trip is, for the participants watching the list. Null when nobody has started. */
export function listProgress(items: ShoppingListItem[], nowMs: number): ListProgress | null {
  let taken = 0;
  let notFound = 0;
  const firstTick = new Map<string, string>();
  for (const item of items) {
    const state = listItemCheckState(item, nowMs);
    if (state.notFound) notFound++;
    if (!state.checked) continue;
    taken++;
    const name = item.checkedByName;
    const at = item.checkedAt ?? "";
    if (name && (!firstTick.has(name) || at < firstTick.get(name)!)) firstTick.set(name, at);
  }
  if (taken + notFound === 0) return null;
  const shoppers = [...firstTick].sort((a, b) => a[1].localeCompare(b[1])).map(([name]) => name);
  return { taken, notFound, total: items.length, shoppers };
}

/** An item back on the list for the next trip: no tick, no "not found". */
export function withoutCheckState(item: ShoppingListItem): ShoppingListItem {
  const { checked: _c, checkedByUserId: _u, checkedByName: _n, checkedAt: _a, notFound: _f, notFoundAt: _fa, ...rest } = item;
  return rest;
}
