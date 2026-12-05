import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession } from "@/src/infrastructure/auth/session";
import { userNeedsTerms } from "@/src/infrastructure/auth/terms";
import { isGoogleNativeSignInConfigured, verifyGoogleIdToken } from "@/src/infrastructure/auth/google-oauth";
import { findOrCreateUserFromGoogleProfile } from "@/src/infrastructure/auth/google-user";

const requestSchema = z.object({ idToken: z.string().min(1) });

/**
 * Mobile counterpart of /api/auth/google/callback: the phone runs the
 * OAuth/PKCE dance natively (expo-auth-session, no server round-trip to
 * start it), then hands the resulting id_token here to be verified and
 * turned into a session - see google-oauth.ts's verifyGoogleIdToken.
 */
export async function POST(request: Request) {
  if (!isGoogleNativeSignInConfigured()) {
    return NextResponse.json({ error: "not_configured" }, { status: 501 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  let profile;
  try {
    profile = await verifyGoogleIdToken(parsed.data.idToken);
  } catch {
    return NextResponse.json({ error: "google_verification_failed" }, { status: 401 });
  }

  // Both of the app's Google buttons sit above the "by continuing you agree to
  // the terms and privacy policy" notice, so a new account made here has agreed.
  const user = await findOrCreateUserFromGoogleProfile(profile, { termsAcceptedAt: new Date().toISOString() });
  const { token, expiresAt } = await createSession(user.id);
  return NextResponse.json({
    user,
    token,
    expiresAt: expiresAt.toISOString(),
    needsTerms: await userNeedsTerms(user.id),
  });
}
