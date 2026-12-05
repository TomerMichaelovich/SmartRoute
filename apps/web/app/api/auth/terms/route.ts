import { NextResponse } from "next/server";
import { userRepository } from "@/src/infrastructure/container";
import { getCurrentUser } from "@/src/presentation/auth/dal";

/**
 * The signed-in user agrees to the current terms of use + privacy policy -
 * the app's prompt for accounts that never did, or did before they changed
 * (see TERMS_ACCEPTANCE_REQUIRED_SINCE).
 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await userRepository.setTermsAcceptedAt(user.id, new Date().toISOString());
  return NextResponse.json({ ok: true });
}
