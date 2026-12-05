import type { Metadata } from "next";
import { Section, FaqList, FinalCta } from "@/components/marketing/sections";
import { FAQ_ITEMS } from "@/config/marketing";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers to common questions about IELTS Academy, AI band estimates, plans and privacy.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Section as="h1" eyebrow="FAQ" title="Frequently asked questions">
        <FaqList />
      </Section>
      <FinalCta />
    </>
  );
}
