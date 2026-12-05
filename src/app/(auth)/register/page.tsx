import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard, GoogleButton } from "@/components/auth/auth-card";
import { RegisterForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Create your account", description: "Start preparing for IELTS for free." };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create your free account"
      description="Tell us about your goal so we can personalise your preparation."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <GoogleButton next="/onboarding" />
      <RegisterForm />
    </AuthCard>
  );
}
