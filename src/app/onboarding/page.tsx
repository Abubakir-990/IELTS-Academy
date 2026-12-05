import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth/session";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { DIAGNOSTIC_QUESTIONS } from "@/features/diagnostic/questions";

export default async function OnboardingPage() {
  const { profile } = await requireViewer();
  if (profile.onboarding_completed) redirect("/dashboard");
  return (
    <OnboardingWizard
      questions={DIAGNOSTIC_QUESTIONS}
      initial={{
        name: profile.full_name,
        englishLevel: profile.english_level,
        targetBand: profile.target_band,
        examTrack: profile.exam_track,
        examDate: profile.exam_date,
        dailyStudyMinutes: profile.daily_study_minutes,
        weakestSkill: profile.weakest_skill,
      }}
    />
  );
}
