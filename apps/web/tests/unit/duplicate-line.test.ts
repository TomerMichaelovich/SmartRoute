import { describe, expect, it } from "vitest";
import { findDuplicateLine, splitDuplicateLines } from "@smartroute/core/application/shopping-list/duplicate-line";

const list = (...texts: string[]) => texts.map((rawText, i) => ({ id: String(i), rawText }));

describe("findDuplicateLine", () => {
  it("finds the same product written again", () => {
    expect(findDuplicateLine("שמן", list("חלב", "שמן"))?.rawText).toBe("שמן");
    expect(findDuplicateLine(" שמן ", list("שמן"))).toBeDefined();
  });

  it("ignores a count, singular/plural and an inner yod", () => {
    expect(findDuplicateLine("2 שמן", list("שמן"))).toBeDefined();
    expect(findDuplicateLine("שמן", list("שמן x3"))).toBeDefined();
    expect(findDuplicateLine("ביצה", list("ביצים"))).toBeDefined();
    expect(findDuplicateLine("גבינות צהובות", list("גבינה צהובה"))).toBeDefined();
    expect(findDuplicateLine("פרכיות", list("פריכיות"))).toBeDefined();
  });

  it("keeps different products apart", () => {
    expect(findDuplicateLine("שמן זית", list("שמן"))).toBeUndefined();
    expect(findDuplicateLine("שמן", list("שמן זית"))).toBeUndefined();
    expect(findDuplicateLine("חלב 3%", list("חלב 1%"))).toBeUndefined();
    expect(findDuplicateLine("שומן", list("שמן"))).toBeUndefined();
  });

  it("lets the same text through as a different kind", () => {
    const items = [{ rawText: "קולה", kindChoice: { groups: [], label: "שישייה", text: "קולה", chosenAt: "" } }];
    expect(findDuplicateLine("קולה", items, "בקבוק")).toBeUndefined();
    expect(findDuplicateLine("קולה", items, "שישייה")).toBeDefined();
    expect(findDuplicateLine("קולה", items)).toBeDefined();
  });

  it("doesn't count a collected item", () => {
    expect(findDuplicateLine("שמן", [{ rawText: "שמן", checked: true }])).toBeUndefined();
  });
});

describe("splitDuplicateLines", () => {
  it("drops lines already on the list or repeated among themselves", () => {
    expect(splitDuplicateLines(["שמן", "לחם", "ביצים", "לחם"], list("שמן", "ביצה"))).toEqual({
      fresh: ["לחם"],
      repeated: ["שמן", "ביצה", "לחם"],
    });
  });
});
