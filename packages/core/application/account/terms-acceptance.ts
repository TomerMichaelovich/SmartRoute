import { toInstant } from "../shopping-list/same-instant";

/**
 * Agreements given before this moment no longer count: the app asks those
 * users (and everyone who never agreed - accounts older than the sign-up
 * checkbox) to agree again before going on. Move it forward only for a
 * material change to /terms or /privacy, together with LEGAL_UPDATED_AT in
 * apps/web's legal-content.ts - every signed-in user will be asked again.
 * It's a UTC instant: set it to when the new text went live, never ahead of
 * now, or agreements given in the meantime won't count either.
 */
// The 13+ wording (commit 3bb2e23) went live shortly before this.
export const TERMS_ACCEPTANCE_REQUIRED_SINCE = "2026-12-05T22:15:00.000Z";

/** `termsAcceptedAt` in either spelling (ISO, or Postgres's zone-less UTC). */
export function needsTermsAcceptance(
  termsAcceptedAt: string | null,
  requiredSince: string = TERMS_ACCEPTANCE_REQUIRED_SINCE,
): boolean {
  return termsAcceptedAt === null || toInstant(termsAcceptedAt) < toInstant(requiredSince);
}
