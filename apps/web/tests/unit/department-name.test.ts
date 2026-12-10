import { describe, expect, it } from "vitest";
import { shopperDepartmentName } from "@smartroute/core/map/department-name";

describe("shopperDepartmentName", () => {
  it("drops the number that tells areas of the same department apart", () => {
    expect(shopperDepartmentName("מוצרי חלב 2")).toBe("מוצרי חלב");
    expect(shopperDepartmentName("חלבי 8")).toBe("חלבי");
    expect(shopperDepartmentName("3 ירקות")).toBe("ירקות");
  });

  it("joins a label broken over lines", () => {
    expect(shopperDepartmentName("מוצרי\nחלב 12")).toBe("מוצרי חלב");
  });

  it("keeps numbers that are part of a word", () => {
    expect(shopperDepartmentName("מקרר A1")).toBe("מקרר A1");
  });

  it("keeps a label that is only a number", () => {
    expect(shopperDepartmentName("7")).toBe("7");
  });
});
