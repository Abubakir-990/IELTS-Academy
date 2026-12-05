import type { Metadata } from "next";
import { Mail, MessageCircleQuestion } from "lucide-react";
import Link from "next/link";
import { Section } from "@/components/marketing/sections";
import { ContactForm } from "@/components/marketing/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with the IELTS Academy team.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <Section as="h1" eyebrow="Contact" title="We'd love to hear from you" description="Questions, feedback or partnership ideas — send us a message.">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-surface p-5">
            <MessageCircleQuestion className="mb-2 size-5 text-primary" />
            <p className="font-medium">Common questions</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Many answers are already in our <Link href="/faq" className="text-primary hover:underline">FAQ</Link>.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5">
            <Mail className="mb-2 size-5 text-primary" />
            <p className="font-medium">Account &amp; data requests</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Use this form for privacy or account deletion requests. Choose a clear subject so we can route it quickly.
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-6 shadow-card">
          <ContactForm />
        </div>
      </div>
    </Section>
  );
}
