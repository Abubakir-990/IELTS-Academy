import type { Metadata } from "next";
import { Section, PricingCards, FaqList } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Start free. Pro and Premium plans add more practice, AI feedback and analytics.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <>
      <Section as="h1"
        eyebrow="Pricing"
        title="Simple plans for every stage of preparation"
        description="The Free plan is available now. Paid plans are being prepared and will open when online payments launch."
      >
        <PricingCards />
      </Section>
      <Section title="Questions about plans" className="pt-0 sm:pt-0">
        <FaqList />
      </Section>
    </>
  );
}
