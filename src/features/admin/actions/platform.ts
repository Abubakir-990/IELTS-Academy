"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { notifyMany } from "@/services/notifications";
import { adminAction, audit, zodFieldErrors, type ActionResult } from "@/features/admin/guard";
import { aiSettingsSchema, announcementSchema, promptOverrideSchema, PROMPT_KEYS } from "@/features/admin/schemas";

const uuid = z.string().uuid();

// ---------- Announcements ----------
export async function saveAnnouncement(id: string | null, input: z.input<typeof announcementSchema>): Promise<ActionResult<{ id: string }>> {
  return adminAction(async (viewer) => {
    if (id !== null && !uuid.safeParse(id).success) return { error: "Invalid announcement." };
    const parsed = announcementSchema.safeParse(input);
    if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
    const admin = createAdminClient();
    const row = { title: parsed.data.title, body: parsed.data.body };
    const res = id
      ? await admin.from("announcements").update(row).eq("id", id).select("id").single()
      : await admin.from("announcements").insert({ ...row, status: "draft", created_by: viewer.user.id }).select("id").single();
    if (res.error || !res.data) return { error: "Could not save the announcement." };
    await audit(viewer.user.id, id ? "announcement.update" : "announcement.create", "announcement", res.data.id);
    revalidatePath("/admin/announcements");
    return { data: { id: res.data.id } };
  });
}

/** Publishing sends one in-app notification to every active student (only the first time). */
export async function setAnnouncementStatus(id: string, status: "draft" | "published" | "archived", notifyStudents = true): Promise<ActionResult<{ notified: number }>> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(id).success || !["draft", "published", "archived"].includes(status)) return { error: "Invalid request." };
    const admin = createAdminClient();
    const { data: a } = await admin.from("announcements").select("id, title, body, published_at").eq("id", id).maybeSingle();
    if (!a) return { error: "Announcement not found." };
    const firstPublish = status === "published" && !a.published_at;
    const { error } = await admin
      .from("announcements")
      .update({ status, published_at: status === "published" ? (a.published_at ?? new Date().toISOString()) : a.published_at })
      .eq("id", id);
    if (error) return { error: "Could not change the status." };
    let notified = 0;
    if (firstPublish && notifyStudents) {
      const ids: string[] = [];
      for (let from = 0; ; from += 1000) {
        const { data } = await admin.from("profiles").select("id").eq("is_suspended", false).order("id").range(from, from + 999);
        ids.push(...(data ?? []).map((r) => r.id as string));
        if (!data || data.length < 1000) break;
      }
      notified = await notifyMany(ids, "announcement", a.title, a.body.slice(0, 300), "/dashboard");
    }
    await audit(viewer.user.id, `announcement.${status}`, "announcement", id, { notified });
    revalidatePath("/admin/announcements");
    revalidatePath("/dashboard");
    return { data: { notified } };
  });
}

// ---------- AI settings (super admin: these affect cost and every learner) ----------
export async function saveAiSettings(input: z.input<typeof aiSettingsSchema>): Promise<ActionResult> {
  return adminAction(
    async (viewer) => {
      const parsed = aiSettingsSchema.safeParse(input);
      if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
      const v = parsed.data;
      const now = new Date().toISOString();
      const rows = [
        { key: "enabled", value: v.enabled },
        { key: "model", value: v.model },
        { key: "temperature", value: v.temperature },
        { key: "max_output_tokens", value: v.maxOutputTokens },
      ].map((r) => ({ ...r, updated_by: viewer.user.id, updated_at: now }));
      const { error } = await createAdminClient().from("ai_settings").upsert(rows, { onConflict: "key" });
      if (error) return { error: "Could not save AI settings." };
      await audit(viewer.user.id, "ai.settings_update", "ai_settings", null, v);
      revalidatePath("/admin/ai");
      return {};
    },
    { superAdmin: true },
  );
}

export async function savePromptOverride(input: z.input<typeof promptOverrideSchema>): Promise<ActionResult> {
  return adminAction(
    async (viewer) => {
      const parsed = promptOverrideSchema.safeParse(input);
      if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error.issues) };
      const { error } = await createAdminClient()
        .from("ai_prompts")
        .upsert({ key: parsed.data.key, system_prompt: parsed.data.systemPrompt, updated_by: viewer.user.id, updated_at: new Date().toISOString() }, { onConflict: "key" });
      if (error) return { error: "Could not save the prompt." };
      await audit(viewer.user.id, "ai.prompt_override", "ai_prompt", parsed.data.key, { length: parsed.data.systemPrompt.length });
      revalidatePath("/admin/ai");
      return {};
    },
    { superAdmin: true },
  );
}

export async function resetPromptOverride(key: string): Promise<ActionResult> {
  return adminAction(
    async (viewer) => {
      if (!(PROMPT_KEYS as readonly string[]).includes(key)) return { error: "Unknown prompt." };
      const { error } = await createAdminClient().from("ai_prompts").delete().eq("key", key);
      if (error) return { error: "Could not reset the prompt." };
      await audit(viewer.user.id, "ai.prompt_reset", "ai_prompt", key);
      revalidatePath("/admin/ai");
      return {};
    },
    { superAdmin: true },
  );
}

// ---------- Contact messages ----------
export async function setMessageHandled(id: string, handled: boolean): Promise<ActionResult> {
  return adminAction(async (viewer) => {
    if (!uuid.safeParse(id).success) return { error: "Invalid message." };
    const { error } = await createAdminClient().from("contact_messages").update({ handled: Boolean(handled) }).eq("id", id);
    if (error) return { error: "Could not update the message." };
    await audit(viewer.user.id, handled ? "contact.handled" : "contact.reopened", "contact_message", id);
    revalidatePath("/admin/messages");
    return {};
  });
}
