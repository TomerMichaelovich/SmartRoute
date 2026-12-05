import type { Metadata } from "next";
import { he } from "@smartroute/core/i18n/he";
import { LegalPage, legalContact } from "@/src/presentation/components/landing/LegalPage";
import { deleteAccountInfo } from "@/src/presentation/components/landing/legal-content";

// Google Play's Data safety form asks for a web page that explains how to
// delete an account - this is it.
export const metadata: Metadata = {
  title: `מחיקת חשבון | ${he.common.appName}`,
};

export default function DeleteAccountPage() {
  return <LegalPage doc={deleteAccountInfo(legalContact())} />;
}
