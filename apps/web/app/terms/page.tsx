import type { Metadata } from "next";
import { he } from "@smartroute/core/i18n/he";
import { LegalPage, legalContact } from "@/src/presentation/components/landing/LegalPage";
import { termsOfUse } from "@/src/presentation/components/landing/legal-content";

export const metadata: Metadata = {
  title: `תנאי השימוש | ${he.common.appName}`,
};

export default function TermsPage() {
  return <LegalPage doc={termsOfUse(legalContact())} />;
}
