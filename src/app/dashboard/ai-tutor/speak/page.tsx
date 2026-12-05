import type { Metadata } from "next";
import { z } from "zod";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isAiConfigured, isVoiceConfigured } from "@/lib/server-env";
import { limitFor, usageFor } from "@/lib/quota";
import { getPersona, type AtlasLanguage } from "@/config/atlas-personas";
import { AtlasSpeak } from "@/components/atlas/atlas-speak";

export const metadata: Metadata = { title: "Atlas Speak" };

export default async function AtlasSpeakPage({ searchParams }: PageProps<"/dashboard/ai-tutor/speak">) {
  const viewer = await requireOnboardedViewer();
  const sp = await searchParams;
  const requested = typeof sp.c === "string" && z.string().uuid().safeParse(sp.c).success ? sp.c : null;
  const supabase = await createClient();
  const [{ data: conversations }, { data: prefs }, used] = await Promise.all([
    supabase
      .from("tutor_conversations")
      .select("id, persona, language, updated_at")
      .eq("user_id", viewer.user.id)
      .eq("mode", "voice")
      .order("updated_at", { ascending: false })
      .limit(9),
    supabase.from("user_preferences").select("tutor_language").eq("user_id", viewer.user.id).maybeSingle(),
    usageFor(viewer.user.id, "voice"),
  ]);

  let resume = null;
  if (requested) {
    const { data: conv } = await supabase
      .from("tutor_conversations")
      .select("id, persona, language, mode")
      .eq("id", requested)
      .eq("user_id", viewer.user.id)
      .maybeSingle();
    if (conv?.mode === "voice" && conv.persona && getPersona(conv.persona)) {
      const { data: messages } = await supabase.from("tutor_messages").select("id, role, content").eq("conversation_id", conv.id).order("created_at").limit(200);
      const list = (messages ?? []) as { id: string; role: "user" | "assistant"; content: string }[];
      resume = {
        id: conv.id as string,
        persona: conv.persona as string,
        language: conv.language as AtlasLanguage,
        learnerTurns: list.filter((m) => m.role === "user").length,
        messages: list,
      };
    }
  }

  return (
    <AtlasSpeak
      aiConfigured={isAiConfigured()}
      voiceConfigured={isVoiceConfigured()}
      defaultLanguage={((prefs?.tutor_language as AtlasLanguage | undefined) ?? "uz")}
      quota={{ used, limit: limitFor(viewer.plan, "voice") }}
      recent={(conversations ?? []).map((c) => ({ id: c.id, persona: c.persona, language: c.language as AtlasLanguage, updatedAt: c.updated_at }))}
      resume={resume}
    />
  );
}
