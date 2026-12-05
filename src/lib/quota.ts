import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { PLANS } from "@/config/plans";
import { ApiError } from "@/lib/api";
import type { PlanTier } from "@/types/domain";

export type QuotaFeature = "practice" | "mock" | "writing" | "speaking" | "tutor" | "voice" | "vocab_ai";

function startOfUtcDay(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function usageFor(userId: string, feature: QuotaFeature): Promise<number> {
  const admin = createAdminClient();
  const today = startOfUtcDay();
  switch (feature) {
    case "practice": {
      const { count } = await admin
        .from("test_attempts")
        .select("id, mock_tests!inner(test_type)", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", today)
        .neq("mock_tests.test_type", "full");
      return count ?? 0;
    }
    case "mock": {
      const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const { count } = await admin
        .from("test_attempts")
        .select("id, mock_tests!inner(test_type)", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", weekAgo)
        .eq("mock_tests.test_type", "full");
      return count ?? 0;
    }
    case "writing": {
      const { count } = await admin
        .from("writing_submissions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("attempt_id", null) // tasks inside a mock exam are covered by the mock quota
        .gte("submitted_at", today);
      return count ?? 0;
    }
    case "speaking": {
      const { count } = await admin
        .from("speaking_sessions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("attempt_id", null)
        .gte("completed_at", today);
      return count ?? 0;
    }
    case "tutor": {
      // Typed chat only; spoken turns have their own allowance.
      const { count } = await admin
        .from("tutor_messages")
        .select("id, tutor_conversations!inner(mode)", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("role", "user")
        .eq("tutor_conversations.mode", "chat")
        .gte("created_at", today);
      return count ?? 0;
    }
    case "voice": {
      const { count } = await admin
        .from("tutor_messages")
        .select("id, tutor_conversations!inner(mode)", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("role", "user")
        .eq("tutor_conversations.mode", "voice")
        .gte("created_at", today);
      return count ?? 0;
    }
    case "vocab_ai": {
      const { count } = await admin
        .from("ai_usage_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .in("feature", ["vocabulary_assistant", "grammar_tutor"])
        .gte("created_at", today);
      return count ?? 0;
    }
  }
}

export function limitFor(plan: PlanTier, feature: QuotaFeature): number {
  const l = PLANS[plan].limits;
  return {
    practice: l.practiceTestsPerDay,
    mock: l.mockTestsPerWeek,
    writing: l.writingEvaluationsPerDay,
    speaking: l.speakingEvaluationsPerDay,
    tutor: l.tutorMessagesPerDay,
    voice: l.atlasVoiceTurnsPerDay,
    vocab_ai: l.vocabularyAssistantPerDay,
  }[feature];
}

const LABELS: Record<QuotaFeature, string> = {
  practice: "practice tests today",
  mock: "full mock exams this week",
  writing: "AI writing evaluations today",
  speaking: "AI speaking evaluations today",
  tutor: "tutor messages today",
  voice: "Atlas Speak voice turns today",
  vocab_ai: "AI vocabulary and grammar explanations today",
};

/** Throws ApiError(402) when the plan limit is reached. */
export async function assertQuota(userId: string, plan: PlanTier, feature: QuotaFeature): Promise<void> {
  const limit = limitFor(plan, feature);
  const used = await usageFor(userId, feature);
  if (used >= limit) {
    throw new ApiError(
      402,
      `You've used all ${limit} ${LABELS[feature]} on the ${PLANS[plan].name} plan. Your allowance resets soon.`,
      "quota_exceeded",
    );
  }
}
