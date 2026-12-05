import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="5 December 2026">
      <p>
        These Terms govern your use of IELTS Academy (the &quot;Service&quot;). By creating an account you agree to them.
        If you do not agree, please do not use the Service.
      </p>
      <h2>1. The Service</h2>
      <p>
        IELTS Academy provides IELTS preparation materials, practice tests, AI-generated feedback, study plans and
        related tools. IELTS Academy is independent and is not affiliated with or endorsed by the British Council,
        IDP: IELTS Australia or Cambridge University Press &amp; Assessment.
      </p>
      <h2>2. Estimates, not official results</h2>
      <p>
        All band scores, including those produced by AI for Writing and Speaking and those converted from raw
        Listening and Reading scores, are unofficial estimates for practice purposes. They do not guarantee any result
        in an official IELTS test and must not be presented as official scores.
      </p>
      <h2>3. Your account</h2>
      <ul>
        <li>You must provide accurate information and keep your password secure.</li>
        <li>You are responsible for activity on your account.</li>
        <li>You must be at least 13 years old, or have permission from a parent or guardian.</li>
      </ul>
      <h2>4. Acceptable use</h2>
      <ul>
        <li>Do not attempt to access other users&apos; data, administrative areas or unreleased answers.</li>
        <li>Do not manipulate scores, XP or rate limits, or interfere with the Service&apos;s security.</li>
        <li>Do not use the AI features to generate unlawful, harmful or abusive content.</li>
        <li>Do not copy or redistribute our test content outside the Service.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>
      <h2>5. Your content</h2>
      <p>
        You keep ownership of essays, recordings and other content you submit. You grant us a limited licence to
        store and process it in order to provide feedback and the Service. Content is processed by our AI provider
        solely to generate your feedback.
      </p>
      <h2>6. Plans and payments</h2>
      <p>
        The Free plan is provided at no charge with usage limits. Paid plans will be offered once online payment is
        available; their prices and terms will be shown before you buy.
      </p>
      <h2>7. Availability and changes</h2>
      <p>
        We work to keep the Service available but do not guarantee uninterrupted access. We may change features or
        these Terms; material changes will be announced in the app.
      </p>
      <h2>8. Liability</h2>
      <p>
        The Service is provided &quot;as is&quot;. To the extent permitted by law, we are not liable for indirect or
        consequential losses, including the outcome of any official examination.
      </p>
      <h2>9. Contact</h2>
      <p>
        Questions about these Terms? <Link href="/contact">Contact us</Link>.
      </p>
    </LegalPage>
  );
}
