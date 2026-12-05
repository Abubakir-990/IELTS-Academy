import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="5 December 2026">
      <p>This policy explains what personal data IELTS Academy collects, why, and the choices you have.</p>
      <h2>Data we collect</h2>
      <ul>
        <li><strong>Account data:</strong> name, email address, password (stored hashed by our authentication provider).</li>
        <li><strong>Learning profile:</strong> native language, English level, target band, exam track and date, study preferences.</li>
        <li><strong>Learning activity:</strong> test answers, scores, essays, speaking recordings and transcripts, vocabulary progress, tutor conversations.</li>
        <li><strong>Technical data:</strong> session cookies required to keep you signed in, and basic logs for security and rate limiting.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To provide practice, scoring, feedback, study plans and progress analytics.</li>
        <li>To send in-app notifications you have enabled.</li>
        <li>To keep the Service secure and prevent abuse.</li>
      </ul>
      <p>We do not sell your personal data and we do not use it for advertising.</p>
      <h2>Processors</h2>
      <ul>
        <li><strong>Supabase</strong> — database, authentication and file storage.</li>
        <li><strong>Google Gemini API</strong> — generates AI feedback, examiner questions, transcriptions and tutor replies. Only the content needed for the specific request is sent.</li>
        <li><strong>Vercel</strong> — application hosting.</li>
      </ul>
      <h2>Security</h2>
      <p>
        Data is protected by row-level security so that students can only access their own records. API keys are
        kept on the server, and access to administrative tools is restricted and checked on the server.
      </p>
      <h2>Retention and your rights</h2>
      <p>
        We keep your data while your account is active. You can update your profile at any time in Settings, and you
        may request a copy or deletion of your data through our <Link href="/contact">contact form</Link>.
      </p>
      <h2>Cookies</h2>
      <p>We use only essential cookies for authentication and your theme preference.</p>
      <h2>Changes</h2>
      <p>We will post updates to this page and highlight significant changes in the app.</p>
    </LegalPage>
  );
}
