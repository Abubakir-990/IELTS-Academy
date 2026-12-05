import type { PlanTier } from "@/types/domain";

export interface PlanLimits {
  /** Objective practice tests (listening/reading) started per day. */
  practiceTestsPerDay: number;
  /** Full mock exams started per 7 days. */
  mockTestsPerWeek: number;
  writingEvaluationsPerDay: number;
  speakingEvaluationsPerDay: number;
  tutorMessagesPerDay: number;
  /** Spoken exchanges with Atlas (voice replies cost TTS credits). */
  atlasVoiceTurnsPerDay: number;
  vocabularyAssistantPerDay: number;
  studyPlans: boolean;
  fullAnalytics: boolean;
  detailedFeedback: boolean;
}

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  priceLabel: string;
  tagline: string;
  features: string[];
  limits: PlanLimits;
  highlighted?: boolean;
}

export const PLANS: Record<PlanTier, PlanDefinition> = {
  free: {
    tier: "free",
    name: "Free",
    priceLabel: "$0",
    tagline: "Start practising today",
    features: [
      "2 listening or reading practice tests per day",
      "1 full mock exam per week",
      "1 AI writing evaluation per day",
      "15 messages per day with Atlas, the AI tutor",
      "12 voice turns per day with Atlas Speak",
      "Community: share and read exam experiences",
      "Core vocabulary and grammar lessons",
      "Basic progress overview",
    ],
    limits: {
      practiceTestsPerDay: 2,
      mockTestsPerWeek: 1,
      writingEvaluationsPerDay: 1,
      speakingEvaluationsPerDay: 1,
      tutorMessagesPerDay: 15,
      atlasVoiceTurnsPerDay: 12,
      vocabularyAssistantPerDay: 10,
      studyPlans: true,
      fullAnalytics: false,
      detailedFeedback: false,
    },
  },
  pro: {
    tier: "pro",
    name: "Pro",
    priceLabel: "Coming soon",
    tagline: "For focused, consistent preparation",
    highlighted: true,
    features: [
      "10 practice tests per day",
      "3 full mock exams per week",
      "5 AI writing evaluations per day",
      "3 AI speaking evaluations per day",
      "100 tutor messages per day",
      "60 Atlas Speak voice turns per day",
      "Full analytics and weakness detection",
      "Personalised, adaptive study plans",
    ],
    limits: {
      practiceTestsPerDay: 10,
      mockTestsPerWeek: 3,
      writingEvaluationsPerDay: 5,
      speakingEvaluationsPerDay: 3,
      tutorMessagesPerDay: 100,
      atlasVoiceTurnsPerDay: 60,
      vocabularyAssistantPerDay: 50,
      studyPlans: true,
      fullAnalytics: true,
      detailedFeedback: true,
    },
  },
  premium: {
    tier: "premium",
    name: "Premium",
    priceLabel: "Coming soon",
    tagline: "Maximum practice and feedback",
    features: [
      "Unlimited practice tests",
      "Unlimited* full mock exams",
      "20 AI writing evaluations per day",
      "10 AI speaking evaluations per day",
      "300 tutor messages per day",
      "200 Atlas Speak voice turns per day",
      "Most detailed AI feedback with improved rewrites",
      "Advanced analytics",
    ],
    limits: {
      practiceTestsPerDay: 1000,
      mockTestsPerWeek: 50,
      writingEvaluationsPerDay: 20,
      speakingEvaluationsPerDay: 10,
      tutorMessagesPerDay: 300,
      atlasVoiceTurnsPerDay: 200,
      vocabularyAssistantPerDay: 200,
      studyPlans: true,
      fullAnalytics: true,
      detailedFeedback: true,
    },
  },
};

export const PLAN_ORDER: PlanTier[] = ["free", "pro", "premium"];

export function planAtLeast(current: PlanTier, required: PlanTier): boolean {
  return PLAN_ORDER.indexOf(current) >= PLAN_ORDER.indexOf(required);
}

/** Payment processing is not connected yet; upgrades are applied by admins. */
export const PAYMENTS_ENABLED = false;

/** Paid access only while the subscription is active and its period hasn't ended. */
export function effectivePlan(
  sub: { plan: string; status: string; current_period_end: string | null } | null | undefined,
  now = Date.now(),
): PlanTier {
  if (!sub || (sub.status !== "active" && sub.status !== "trialing")) return "free";
  if (sub.current_period_end && new Date(sub.current_period_end).getTime() < now) return "free";
  return (PLAN_ORDER as string[]).includes(sub.plan) ? (sub.plan as PlanTier) : "free";
}
