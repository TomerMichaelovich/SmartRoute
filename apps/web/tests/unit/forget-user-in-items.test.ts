import { describe, expect, it } from "vitest";
import { forgetUserInItems } from "@smartroute/core/application/shopping-list/forget-user-in-items";
import type { ShoppingListItem } from "@smartroute/core/domain/entities/shopping-list";

const GONE = "user-gone";
const OTHER = "user-other";

describe("forgetUserInItems", () => {
  it("drops who added and who checked an item, keeping the check mark", () => {
    const items: ShoppingListItem[] = [
      {
        id: "1",
        rawText: "חלב",
        addedByUserId: GONE,
        checked: true,
        checkedByUserId: GONE,
        checkedByName: "דנה",
        checkedAt: "2026-12-01T10:00:00.000Z",
      },
    ];
    expect(forgetUserInItems(items, GONE)).toEqual([
      { id: "1", rawText: "חלב", checked: true, checkedAt: "2026-12-01T10:00:00.000Z" },
    ]);
  });

  it("leaves other participants' attributions alone", () => {
    const items: ShoppingListItem[] = [
      { id: "1", rawText: "לחם", addedByUserId: GONE, checked: true, checkedByUserId: OTHER, checkedByName: "יוסי" },
      { id: "2", rawText: "ביצים", addedByUserId: OTHER },
    ];
    expect(forgetUserInItems(items, GONE)).toEqual([
      { id: "1", rawText: "לחם", checked: true, checkedByUserId: OTHER, checkedByName: "יוסי" },
      { id: "2", rawText: "ביצים", addedByUserId: OTHER },
    ]);
  });

  it("returns null when the user isn't mentioned, so nothing is written", () => {
    const items: ShoppingListItem[] = [{ id: "1", rawText: "גבינה", addedByUserId: OTHER }];
    expect(forgetUserInItems(items, GONE)).toBeNull();
  });

  it("does not mutate the input", () => {
    const item: ShoppingListItem = { id: "1", rawText: "חלב", addedByUserId: GONE };
    forgetUserInItems([item], GONE);
    expect(item.addedByUserId).toBe(GONE);
  });
});
