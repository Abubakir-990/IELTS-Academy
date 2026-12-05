import type { Metadata } from "next";
import { z } from "zod";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured } from "@/lib/server-env";
import { limitFor, usageFor } from "@/lib/quota";
import { TutorChat, type ChatMessage } from "@/components/tutor/tutor-chat";

export const metadata: Metadata = { title: "Atlas AI tutor" };

export default async function AiTutorPage({ searchParams }: PageProps<"/dashboard/ai-tutor">) {
  const viewer = await requireOnboardedViewer();
  const sp = await searchParams;
  const requested = typeof sp.c === "string" && z.string().uuid().safeParse(sp.c).success ? sp.c : null;
  const supabase = await createClient();
  const [{ data: conversations }, { data: prefs }, used] = await Promise.all([
    supabase.from("tutor_conversations").select("id, title, updated_at").eq("user_id", viewer.user.id).eq("mode", "chat").order("updated_at", { ascending: false }).limit(50),
    supabase.from("user_preferences").select("tutor_language").eq("user_id", viewer.user.id).maybeSingle(),
    usageFor(viewer.user.id, "tutor"),
  ]);
  const active = requested && conversations?.some((c) => c.id === requested) ? requested : null;
  const { data: messages } = active
    ? await supabase.from("tutor_messages").select("id, role, content").eq("conversation_id", active).order("created_at").limit(200)
    : { data: [] };

  return (
    <TutorChat
      key={active ?? "new"}
      conversations={(conversations ?? []).map((c) => ({ id: c.id, title: c.title, updatedAt: c.updated_at }))}
      activeId={active}
      initialMessages={(messages ?? []) as ChatMessage[]}
      defaultLanguage={(prefs?.tutor_language ?? "en") as "en" | "uz" | "ru"}
      aiConfigured={isAiConfigured()}
      quota={{ used, limit: limitFor(viewer.plan, "tutor") }}
    />
  );
}
