import { needsTermsAcceptance } from "@smartroute/core/application/account/terms-acceptance";
import { userRepository } from "@/src/infrastructure/container";

/** Whether the app should ask this user to agree to the current terms (sent with every sign-in). */
export async function userNeedsTerms(userId: string): Promise<boolean> {
  return needsTermsAcceptance(await userRepository.findTermsAcceptedAt(userId));
}
