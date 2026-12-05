import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard, GoogleButton } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/forms";
import { Alert } from "@/components/ui/misc";
import { safeRedirectPath } from "@/lib/auth/permissions";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

const ERRORS: Record<string, string> = {
  not_configured: "Authentication is not configured yet. Add your Supabase keys to the environment (see README).",
  link_invalid: "That link is invalid or has expired. Please try again.",
  oauth_failed: "Google sign-in failed. Please try again.",
  oauth_unavailable: "Google sign-in is not enabled.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeRedirectPath(sp.next) : undefined;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  return (
    <AuthCard
      title="Welcome back"
      description="Log in to continue your IELTS preparation."
      footer={
        <>
          New to IELTS Academy?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create a free account
          </Link>
        </>
      }
    >
      {error && <Alert variant="warning" className="mb-4">{error}</Alert>}
      <GoogleButton next={next} />
      <LoginForm next={next} />
    </AuthCard>
  );
}
