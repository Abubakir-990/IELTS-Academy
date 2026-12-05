"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { checkRateLimit } from "@/lib/rate-limit";
import { safeRedirectPath } from "@/lib/auth/permissions";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyCodeSchema,
  type RegisterInput,
} from "@/lib/validations/auth";

export interface AuthState {
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
}

const NOT_CONFIGURED: AuthState = {
  error: "Authentication is not configured yet. Add your Supabase keys to the environment (see README).",
};

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
}

/** Rate limit auth attempts per IP when the service role is available. */
async function authRateLimited(action: string): Promise<boolean> {
  if (!isServiceRoleConfigured()) return false;
  return !(await checkRateLimit(`auth:${action}:${await clientIp()}`, 10, 600));
}

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= i.message;
  return out;
}

export async function registerAction(input: RegisterInput): Promise<AuthState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (await authRateLimited("register")) return { error: "Too many attempts. Please wait a few minutes." };

  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      emailRedirectTo: `${publicEnv.siteUrl}/auth/callback?next=/onboarding`,
      data: {
        full_name: v.fullName,
        native_language: v.nativeLanguage,
        english_level: v.englishLevel,
        target_band: v.targetBand,
        exam_track: v.examTrack,
        exam_date: v.examDate ?? null,
      },
    },
  });
  if (error) {
    if (/already registered|already exists/i.test(error.message)) {
      return { fieldErrors: { email: "An account with this email already exists. Try logging in." } };
    }
    if (/password/i.test(error.message)) return { fieldErrors: { password: error.message } };
    return { error: "We could not create your account. Please try again." };
  }
  // With email confirmation disabled Supabase returns a session immediately.
  if (data.session) redirect("/onboarding");
  redirect(`/verify-email?email=${encodeURIComponent(v.email)}`);
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (await authRateLimited("login")) return { error: "Too many sign-in attempts. Please wait a few minutes." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Reached only with the correct password, so this reveals nothing to a guesser.
    if (/not confirmed/i.test(error.message)) redirect(`/verify-email?email=${encodeURIComponent(parsed.data.email)}&unconfirmed=1`);
    return { error: "Incorrect email or password." };
  }
  redirect(safeRedirectPath(String(formData.get("next") ?? ""), "/dashboard"));
}

export async function googleSignInAction(formData: FormData): Promise<void> {
  if (!isSupabaseConfigured() || !publicEnv.googleAuthEnabled) redirect("/login?error=oauth_unavailable");
  const next = safeRedirectPath(String(formData.get("next") ?? ""), "/dashboard");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${publicEnv.siteUrl}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/login?error=oauth_failed");
  redirect(data.url);
}

export async function forgotPasswordAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  if (await authRateLimited("forgot")) return { error: "Too many requests. Please wait a few minutes." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv.siteUrl}/auth/callback?next=/reset-password`,
  });
  // Same response whether or not the account exists (prevents account enumeration).
  return { message: "If an account exists for that email, we've sent a link to reset your password." };
}

export async function resetPasswordAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = resetPasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { error: "Your reset link has expired. Please request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };
  redirect("/dashboard?password=updated");
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function resendVerificationAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const email = String(formData.get("email") ?? "");
  const parsed = forgotPasswordSchema.safeParse({ email });
  if (!parsed.success) return { error: "Enter a valid email address." };
  if (await authRateLimited("resend")) return { error: "Too many requests. Please wait a few minutes." };
  const supabase = await createClient();
  await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: `${publicEnv.siteUrl}/auth/callback?next=/onboarding` },
  });
  return { message: "A new code is on its way. Check your inbox (and spam folder)." };
}

export async function verifyEmailCodeAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = verifyCodeSchema.safeParse({ email: formData.get("email") ?? "", code: formData.get("code") ?? "" });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  // Per-IP limit on top of Supabase's own per-project limits, so codes can't be brute-forced from here.
  if (await authRateLimited("verify")) return { error: "Too many attempts. Please wait a few minutes." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: "email" });
  if (error || !data.session) {
    return { fieldErrors: { code: "This code is incorrect or has expired. Check the latest email or request a new code." } };
  }
  redirect("/onboarding");
}
