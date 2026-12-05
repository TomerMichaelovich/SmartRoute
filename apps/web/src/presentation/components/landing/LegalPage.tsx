import type { ReactNode } from "react";
import { CONTACT_EMAIL } from "@/src/presentation/app-links";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { CONTACT_FALLBACK, LEGAL_UPDATED_AT, type LegalDocument } from "./legal-content";

export const LEGAL_LINKS = [
  { href: "/terms", label: "תנאי השימוש" },
  { href: "/privacy", label: "מדיניות הפרטיות" },
  { href: "/delete-account", label: "מחיקת חשבון" },
];

/** The contact line the legal texts quote: the site's contact email, once set. */
export function legalContact(): string {
  return CONTACT_EMAIL ?? CONTACT_FALLBACK;
}

/** Turns the contact email inside a legal sentence into a mailto link. */
function withEmailLink(text: string): ReactNode {
  if (!CONTACT_EMAIL || !text.includes(CONTACT_EMAIL)) return text;
  return text.split(CONTACT_EMAIL).flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <a key={i} href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className="font-medium text-cyan-700 underline hover:text-navy-900">
            {CONTACT_EMAIL}
          </a>,
          part,
        ],
  );
}

/** One legal text (/terms, /privacy, /delete-account) in the public site's chrome. */
export function LegalPage({ doc }: { doc: LegalDocument }) {
  return (
    <div className="flex flex-1 flex-col bg-white">
      <SiteHeader nav={[]} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-extrabold text-navy-900 sm:text-4xl">{doc.title}</h1>
        <p className="mt-2 text-sm text-neutral-500">עודכן לאחרונה: {LEGAL_UPDATED_AT}</p>
        <p className="mt-6 text-lg leading-relaxed text-neutral-700">{doc.intro}</p>
        {doc.sections.map((section) => (
          <section key={section.heading} className="mt-10">
            <h2 className="text-xl font-bold text-navy-900">{section.heading}</h2>
            {section.bullets && (
              <ul className="mt-3 list-disc space-y-2 ps-6 leading-relaxed text-neutral-700">
                {section.bullets.map((b) => (
                  <li key={b}>{withEmailLink(b)}</li>
                ))}
              </ul>
            )}
            {section.paragraphs?.map((p) => (
              <p key={p} className="mt-3 leading-relaxed text-neutral-700">
                {withEmailLink(p)}
              </p>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter links={[{ href: "/", label: "לדף הבית" }, ...LEGAL_LINKS]} rights="כל הזכויות שמורות." />
    </div>
  );
}
