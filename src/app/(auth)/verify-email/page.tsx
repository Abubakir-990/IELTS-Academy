import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { ResendVerificationForm, VerifyCodeForm } from "@/components/auth/forms";
import { Alert } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Verify your email", robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 254) : "";
  const unconfirmed = sp.unconfirmed === "1";
  return (
    <AuthCard
      title="Verify your email"
      footer={
        <Link href="/login" className="font-medium text-primary hover:underline">
          Back to log in
        </Link>
      }
    >
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
          <MailCheck className="size-7" />
        </div>
        <p className="text-sm text-muted-foreground">
          We sent a 6-digit code to <strong className="text-foreground">{email || "your email"}</strong>. Enter it below
          to activate your account. The code expires after a while, so use the most recent email.
        </p>
      </div>
      {unconfirmed && (
        <Alert variant="warning" className="mb-4">
          Your email isn&apos;t verified yet. Enter the code from your inbox, or send a new one.
        </Alert>
      )}
      <VerifyCodeForm email={email} />
      <div className="mt-3">
        <ResendVerificationForm email={email} />
      </div>
    </AuthCard>
  );
}
