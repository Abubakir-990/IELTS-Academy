import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard } from "lucide-react";
import { requireViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PLANS, PAYMENTS_ENABLED } from "@/config/plans";
import { DeleteAccount, PasswordForm, PreferencesForm, ProfileForm, type PreferenceValues } from "@/components/settings/settings-forms";
import { SectionCard } from "@/components/dashboard/widgets";
import { Alert, Badge, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils/format";
import { supportedTimeZones } from "@/config/timezones";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const viewer = await requireViewer();
  const { profile } = viewer;
  const supabase = await createClient();
  const [{ data: prefs }, { data: sub }] = await Promise.all([
    supabase.from("user_preferences").select("*").eq("user_id", viewer.user.id).maybeSingle(),
    supabase.from("subscriptions").select("plan, status, provider, current_period_end").eq("user_id", viewer.user.id).maybeSingle(),
  ]);
  const plan = PLANS[viewer.plan];
  const p = prefs ?? {};
  const prefValues: PreferenceValues = {
    tutorLanguage: p.tutor_language ?? "en",
    explanationLanguage: p.explanation_language ?? "en",
    timezone: p.timezone ?? "UTC",
    weeklyGoalMinutes: p.weekly_goal_minutes ?? 300,
    dailyReminder: p.daily_reminder ?? true,
    reminderTime: String(p.reminder_time ?? "19:00").slice(0, 5),
    notifyAchievements: p.notify_achievements ?? true,
    notifyEvaluations: p.notify_evaluations ?? true,
    notifyStudyPlan: p.notify_study_plan ?? true,
    notifyNewTests: p.notify_new_tests ?? true,
    notifyStreak: p.notify_streak ?? true,
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Manage your profile, learning preferences and account." />

      <SectionCard title="Profile" description="Your exam goals shape your study plan and feedback.">
        <ProfileForm
          email={viewer.user.email}
          initial={{
            fullName: profile.full_name ?? "",
            nativeLanguage: profile.native_language ?? "",
            englishLevel: profile.english_level ?? "B1",
            targetBand: profile.target_band ?? 6.5,
            examTrack: profile.exam_track,
            examDate: profile.exam_date ?? "",
            dailyStudyMinutes: profile.daily_study_minutes ?? 45,
            weakestSkill: profile.weakest_skill ?? "writing",
          }}
        />
      </SectionCard>

      <SectionCard title="Learning preferences">
        <PreferencesForm initial={prefValues} timezones={supportedTimeZones()} />
      </SectionCard>

      <SectionCard title="Subscription">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary"><CreditCard className="size-5" /></span>
            <div>
              <p className="font-medium">{plan.name} plan <Badge variant={viewer.plan === "free" ? "neutral" : "success"} className="ml-1">{sub?.status ?? "active"}</Badge></p>
              <p className="text-sm text-muted-foreground">
                {plan.tagline}
                {sub?.current_period_end ? ` · Renews or ends ${formatDate(sub.current_period_end)}` : ""}
              </p>
            </div>
          </div>
          <Button asChild variant="secondary" size="sm"><Link href="/pricing">Compare plans</Link></Button>
        </div>
        {!PAYMENTS_ENABLED && (
          <Alert className="mt-4" title="Online payments are not available yet">
            Plan changes are currently handled by the IELTS Academy team. <Link href="/contact">Contact us</Link> if you&apos;d like to upgrade.
          </Alert>
        )}
      </SectionCard>

      <SectionCard title="Password">
        <PasswordForm />
      </SectionCard>

      <SectionCard title="Delete account" className="border-danger/30">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-md text-sm text-muted-foreground">
            {viewer.isSuperAdmin
              ? "Super admin accounts can't be deleted from here. Transfer the super admin role first."
              : "Permanently delete your account and all of your learning data."}
          </p>
          <DeleteAccount email={viewer.user.email} disabled={viewer.isSuperAdmin} />
        </div>
      </SectionCard>
    </div>
  );
}
