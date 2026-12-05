"use server";

import { headers } from "next/headers";
import { contactSchema } from "@/lib/validations/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { getSessionUser } from "@/lib/auth/session";

export interface ContactState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function submitContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  if (parsed.data.website) return { ok: true }; // honeypot: silently drop bots
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return { error: "The contact form is not available yet. Please try again later." };
  }
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
  if (!(await checkRateLimit(`contact:${ip}`, 5, 3600))) {
    return { error: "You have sent several messages recently. Please try again later." };
  }
  const user = await getSessionUser();
  const { error } = await createAdminClient()
    .from("contact_messages")
    .insert({
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
      user_id: user?.id ?? null,
    });
  if (error) {
    console.error("[contact] insert failed", error.message);
    return { error: "We could not send your message. Please try again." };
  }
  return { ok: true };
}
