import { describe, expect, it } from "vitest";
import { needsTermsAcceptance } from "@smartroute/core/application/account/terms-acceptance";

const SINCE = "2026-12-06T00:00:00.000Z";

describe("needsTermsAcceptance", () => {
  it("asks accounts that never agreed", () => {
    expect(needsTermsAcceptance(null, SINCE)).toBe(true);
  });

  it("asks again when the agreement predates the current terms", () => {
    expect(needsTermsAcceptance("2026-12-03T12:00:00.000Z", SINCE)).toBe(true);
  });

  it("accepts an agreement given after the current terms", () => {
    expect(needsTermsAcceptance("2026-12-07T09:30:00.000Z", SINCE)).toBe(false);
  });

  it("reads Postgres's zone-less UTC spelling as UTC", () => {
    expect(needsTermsAcceptance("2026-12-05 23:59:59.999", SINCE)).toBe(true);
    expect(needsTermsAcceptance("2026-12-06 00:00:00", SINCE)).toBe(false);
  });
});
