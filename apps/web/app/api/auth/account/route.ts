import { NextResponse } from "next/server";
import { userRepository } from "@/src/infrastructure/container";
import { destroySession } from "@/src/infrastructure/auth/session";
import { getCurrentUser } from "@/src/presentation/auth/dal";

/**
 * Deletes the signed-in user's account and personal data (see
 * IUserRepository.deleteAccount for exactly what goes). Required by the app
 * stores for any app that lets people sign up. Irreversible - the app asks
 * for confirmation before calling this.
 */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  await userRepository.deleteAccount(user.id);
  // The session rows are already gone; this also clears a web session cookie.
  await destroySession();
  return NextResponse.json({ ok: true });
}
