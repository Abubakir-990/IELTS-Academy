import Link from "next/link";
import {
  Hero,
  SkillsGrid,
  AiFeatures,
  MockExamFeatures,
  ProgressPreview,
  HowItWorks,
  PricingCards,
  FaqList,
  FinalCta,
  Section,
} from "@/components/marketing/sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <SkillsGrid />
      <AiFeatures />
      <MockExamFeatures />
      <ProgressPreview />
      <HowItWorks />
      <Section id="pricing" eyebrow="Pricing" title="Start free, upgrade when you need more">
        <PricingCards />
      </Section>
      <Section id="faq" eyebrow="FAQ" title="Frequently asked questions" className="pt-0 sm:pt-0">
        <FaqList limit={5} />
        <p className="mt-6 text-center text-sm">
          <Link href="/faq" className="text-primary hover:underline">
            See all questions
          </Link>
        </p>
      </Section>
      <FinalCta />
    </>
  );
}
