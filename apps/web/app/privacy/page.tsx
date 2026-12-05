import type { Metadata } from "next";
import { he } from "@smartroute/core/i18n/he";
import { LegalPage, legalContact } from "@/src/presentation/components/landing/LegalPage";
import { privacyPolicy } from "@/src/presentation/components/landing/legal-content";

export const metadata: Metadata = {
  title: `מדיניות הפרטיות | ${he.common.appName}`,
};

export default function PrivacyPage() {
  return <LegalPage doc={privacyPolicy(legalContact())} />;
}
