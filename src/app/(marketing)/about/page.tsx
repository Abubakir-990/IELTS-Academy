import type { Metadata } from "next";
import { Compass, HeartHandshake, ShieldCheck } from "lucide-react";
import { Section, FinalCta } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "About",
  description: "Why we built IELTS Academy and the principles behind it.",
  alternates: { canonical: "/about" },
};

const VALUES = [
  { icon: Compass, title: "Honest estimates", text: "We label every band score as an estimate and explain how it was calculated. No inflated promises." },
  { icon: ShieldCheck, title: "Original content", text: "Our practice tests, passages and prompts are written for IELTS Academy. We do not reuse protected commercial exam material." },
  { icon: HeartHandshake, title: "Learner first", text: "Feedback is specific and actionable, explanations are available in your language, and your data stays yours." },
];

export default function AboutPage() {
  return (
    <>
      <Section as="h1"
        eyebrow="About"
        title="Preparation that respects your time"
        description="IELTS Academy brings realistic practice, targeted feedback and a clear plan into one calm, focused workspace."
      >
        <div className="mx-auto max-w-3xl space-y-5 text-[15px] leading-relaxed text-muted-foreground">
          <p>
            Preparing for IELTS often means juggling PDFs, timers, audio files and guesswork about your writing and
            speaking. We built IELTS Academy so that every practice session produces useful information: which
            question types cost you marks, which criteria hold back your writing, and what to study tomorrow.
          </p>
          <p>
            The platform supports both Academic and General Training, from first steps at band 4 to fine-tuning for
            band 8 and above. AI features are used where they genuinely help — detailed writing feedback, a speaking
            examiner, and a tutor that can explain things in English, Uzbek or Russian — and every AI result is
            clearly marked as unofficial.
          </p>
        </div>
        <div className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {VALUES.map((v) => (
            <div key={v.title} className="rounded-xl border border-border bg-surface p-6 shadow-card">
              <v.icon className="mb-3 size-5 text-primary" />
              <h2 className="font-semibold">{v.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{v.text}</p>
            </div>
          ))}
        </div>
      </Section>
      <FinalCta />
    </>
  );
}
