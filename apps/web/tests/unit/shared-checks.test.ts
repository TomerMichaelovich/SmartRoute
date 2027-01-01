import { describe, expect, it } from "vitest";
import {
  CHECK_FRESH_MS,
  listItemCheckState,
  listProgress,
  localChanges,
  localCheckState,
  reconcileChecks,
  withoutCheckState,
  type ItemCheckState,
} from "@smartroute/core/application/shopping-list/shared-checks";
import type { ShoppingListItem } from "@smartroute/core/domain/entities/shopping-list";

const NOW = Date.parse("2027-01-01T10:00:00Z");
const recent = new Date(NOW - 60_000).toISOString();
const stale = new Date(NOW - CHECK_FRESH_MS - 60_000).toISOString();

const item = (id: string, over: Partial<ShoppingListItem> = {}): ShoppingListItem => ({ id, rawText: id, ...over });
const taken = (id: string, name = "נועה", at = recent) => item(id, { checked: true, checkedByName: name, checkedAt: at });
const missing = (id: string, at = recent) => item(id, { notFound: true, notFoundAt: at });

const TAKEN: ItemCheckState = { checked: true, notFound: false };
const NOT_FOUND: ItemCheckState = { checked: false, notFound: true };
const NONE: ItemCheckState = { checked: false, notFound: false };

describe("shared shopping checks", () => {
  it("reads an item's state, dropping ticks from an earlier trip", () => {
    expect(listItemCheckState(taken("a"), NOW)).toEqual(TAKEN);
    expect(listItemCheckState(missing("a"), NOW)).toEqual(NOT_FOUND);
    expect(listItemCheckState(taken("a", "נועה", stale), NOW)).toEqual(NONE);
    expect(listItemCheckState(missing("a", stale), NOW)).toEqual(NONE);
    // not found wins over a leftover tick
    expect(listItemCheckState(item("a", { checked: true, checkedAt: recent, notFound: true, notFoundAt: recent }), NOW)).toEqual(NOT_FOUND);
  });

  it("maps the screens' sets (not found is also in checked) to the list's state", () => {
    const checked = new Set(["a", "b"]);
    const notFound = new Set(["b"]);
    expect(localCheckState("a", checked, notFound)).toEqual(TAKEN);
    expect(localCheckState("b", checked, notFound)).toEqual(NOT_FOUND);
    expect(localCheckState("c", checked, notFound)).toEqual(NONE);
  });

  it("brings in another shopper's ticks and unticks", () => {
    const r = reconcileChecks({
      items: [taken("a"), missing("b"), item("c")],
      checked: new Set(["c"]),
      notFound: new Set(),
      pending: new Map(),
      initial: false,
      nowMs: NOW,
    });
    expect([...r.checked].sort()).toEqual(["a", "b"]);
    expect([...r.notFound]).toEqual(["b"]);
    expect(r.changed).toBe(true);
    expect(r.toSend).toEqual([]);
  });

  it("keeps this device's changes on their way, resending until the list shows them", () => {
    const pending = new Map([["a", TAKEN]]);
    const stillOld = reconcileChecks({
      items: [item("a")],
      checked: new Set(["a"]),
      notFound: new Set(),
      pending,
      initial: false,
      nowMs: NOW,
    });
    expect(stillOld.checked.has("a")).toBe(true);
    expect(stillOld.toSend).toEqual([["a", TAKEN]]);
    expect(stillOld.pending.get("a")).toEqual(TAKEN);

    const landed = reconcileChecks({
      items: [taken("a", "תומר")],
      checked: new Set(["a"]),
      notFound: new Set(),
      pending,
      initial: false,
      nowMs: NOW,
    });
    expect(landed.pending.size).toBe(0);
    expect(landed.toSend).toEqual([]);
    expect(landed.changed).toBe(false);
  });

  it("on the first sync, sends ticks made before it instead of losing them", () => {
    const r = reconcileChecks({
      items: [item("a"), taken("b")],
      checked: new Set(["a"]),
      notFound: new Set(),
      pending: new Map(),
      initial: true,
      nowMs: NOW,
    });
    expect(r.toSend).toEqual([["a", TAKEN]]);
    expect([...r.checked].sort()).toEqual(["a", "b"]);
  });

  it("finds the shopper's own taps since the last fetch", () => {
    const known = new Map([
      ["a", NONE],
      ["b", NONE],
      ["c", TAKEN],
    ]);
    const pending = new Map([["b", TAKEN]]);
    // a: newly ticked; b: already on its way; c: unticked
    expect(localChanges(known, pending, new Set(["a", "b"]), new Set())).toEqual([
      ["a", TAKEN],
      ["c", NONE],
    ]);
  });

  it("summarizes progress with the shoppers' names, null before anyone starts", () => {
    expect(listProgress([item("a"), taken("b", "נועה", stale)], NOW)).toBeNull();
    const p = listProgress(
      [
        taken("a", "תומר", new Date(NOW - 30_000).toISOString()),
        taken("b", "נועה", new Date(NOW - 50_000).toISOString()),
        taken("c", "תומר", new Date(NOW - 10_000).toISOString()),
        missing("d"),
        item("e"),
      ],
      NOW,
    );
    expect(p).toEqual({ taken: 3, notFound: 1, total: 5, shoppers: ["נועה", "תומר"] });
  });

  it("clears an item's shopping marks for the next trip, keeping the rest", () => {
    const cleared = withoutCheckState({ ...taken("a"), ...missing("a"), quantity: 2, addedByUserId: "u1" });
    expect(cleared).toEqual({ id: "a", rawText: "a", quantity: 2, addedByUserId: "u1" });
  });
});
