import { describe, expect, it } from "vitest";
import { numberVariants, wordNumberForms } from "@smartroute/core/application/classification/hebrew-number";
import { inflectedForms } from "@smartroute/core/application/classification/list-line";

describe("wordNumberForms", () => {
  it.each([
    ["טורטיות", "טורטיה"],
    ["גבינות", "גבינה"],
    ["בננות", "בננה"],
    ["עגבניות", "עגבנייה"],
    ["עוגיות", "עוגייה"],
    ["צלחות", "צלחת"],
    ["שקיות", "שקית"],
    ["כוסות", "כוס"],
    ["יינות", "יין"],
    ["לימונים", "לימון"],
    ["שזיפים", "שזיף"],
    ["ביצים", "ביצה"],
    ["זיתים", "זית"],
    ["כנפיים", "כנף"],
    ["פירות", "פרי"],
  ])("plural %s -> singular %s", (plural, singular) => {
    expect(wordNumberForms(plural)).toContain(singular);
  });

  it.each([
    ["טורטיה", "טורטיות"],
    ["גבינה", "גבינות"],
    ["עוגייה", "עוגיות"],
    ["צלחת", "צלחות"],
    ["שקית", "שקיות"],
    ["זית", "זיתים"],
    ["חיתול", "חיתולים"],
    ["לימון", "לימונים"],
    ["כוס", "כוסות"],
    ["כנף", "כנפיים"],
    ["ביצה", "ביצים"],
    ["דג", "דגים"],
  ])("singular %s -> plural %s", (singular, plural) => {
    expect(wordNumberForms(singular)).toContain(plural);
  });

  it("puts a word in plural construct only before another word", () => {
    expect(wordNumberForms("תפוח", false)).toContain("תפוחי");
    expect(wordNumberForms("תפוח", true)).not.toContain("תפוחי");
    expect(wordNumberForms("תפוחי", false)).toContain("תפוח");
  });

  it("leaves short words, numbers and foreign words alone", () => {
    expect(wordNumberForms("תה")).toEqual([]);
    expect(wordNumberForms("מים")).not.toContain("מ");
    expect(wordNumberForms("תות")).not.toContain("תה");
    expect(wordNumberForms("3%")).toEqual([]);
    expect(wordNumberForms("xl")).toEqual([]);
  });

  it("doesn't turn mashed potatoes into fruit", () => {
    expect(wordNumberForms("פירה")).toEqual([]);
    expect(wordNumberForms("פירות")).not.toContain("פירה");
  });
});

describe("numberVariants", () => {
  it("changes agreeing words together", () => {
    expect(numberVariants("גבינות צהובות")).toContain("גבינה צהובה");
    expect(numberVariants("גבינה צהובה")).toContain("גבינות צהובות");
  });

  it("changes a construct alone", () => {
    expect(numberVariants("תפוח אדמה")).toContain("תפוחי אדמה");
    expect(numberVariants("תפוחי אדמה")).toContain("תפוח אדמה");
    expect(numberVariants("שקית אשפה")).toContain("שקיות אשפה");
  });

  it("keeps counts and fat % as they are", () => {
    expect(numberVariants("גבינות 9%")).toContain("גבינה 9%");
  });

  it("excludes the phrase itself", () => {
    expect(numberVariants("טורטיות")).not.toContain("טורטיות");
  });
});

describe("inflectedForms", () => {
  it("inflects the line without counts and brands too", () => {
    expect(inflectedForms("3 טורטיות")).toContain("טורטיה");
    expect(inflectedForms("גבינות צהובות תנובה")).toContain("גבינה צהובה");
  });
});
