import { describe, expect, it } from "vitest";
import {
  mergeSharedListChanges,
  seenListItems,
  sharedListChanges,
} from "@smartroute/core/application/shopping-list/shared-list-changes";
import type { ShoppingListItem } from "@smartroute/core/domain/entities/shopping-list";

const NOW = Date.parse("2027-01-01T10:00:00Z");
const recent = new Date(NOW - 60_000).toISOString();

const item = (id: string, over: Partial<ShoppingListItem> = {}): ShoppingListItem => ({ id, rawText: `name-${id}`, ...over });

describe("shared list changes during a shop", () => {
  it("reports others' additions and removals, not this shopper's own additions", () => {
    const seen = seenListItems([item("a"), item("b")], NOW);
    const changes = sharedListChanges(
      seen,
      [item("a"), item("c", { addedByUserId: "dana" }), item("d", { addedByUserId: "me" })],
      "me",
    );
    expect(changes.added.map((i) => i.id)).toEqual(["c"]);
    expect(changes.removed).toEqual([{ itemId: "b", name: "name-b" }]);
  });

  it("doesn't report an item that was bought (taken, then taken off by a finish) as removed", () => {
    const seen = seenListItems([item("a", { checked: true, checkedAt: recent }), item("b", { notFound: true, notFoundAt: recent })], NOW);
    const changes = sharedListChanges(seen, [], "me");
    // b wasn't found - its removal is a real change to the list
    expect(changes.removed.map((r) => r.itemId)).toEqual(["b"]);
  });

  it("nothing changed means nothing to report", () => {
    const items = [item("a"), item("b")];
    expect(sharedListChanges(seenListItems(items, NOW), items, null)).toEqual({ added: [], removed: [] });
  });

  it("folds newer changes into an open notice without repeating, cancelling add-then-remove", () => {
    const open = { added: [item("c"), item("d")], removed: [{ itemId: "b", name: "name-b" }] };
    const next = {
      added: [item("e")],
      removed: [
        { itemId: "c", name: "name-c" },
        { itemId: "f", name: "name-f" },
      ],
    };
    const merged = mergeSharedListChanges(open, next);
    expect(merged.added.map((i) => i.id)).toEqual(["d", "e"]);
    expect(merged.removed.map((r) => r.itemId)).toEqual(["b", "f"]);
  });
});
