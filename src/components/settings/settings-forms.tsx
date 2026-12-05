"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, NativeSelect } from "@/components/ui/form-controls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, Switch } from "@/components/ui/overlays";
import { changePassword, deleteAccount, updatePreferences, updateProfile, type SettingsResult } from "@/features/settings/actions";
import { BAND_OPTIONS } from "@/lib/validations/auth";

type Errors = Record<string, string>;

function useSubmit() {
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const run = (fn: () => Promise<SettingsResult>, success: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      setErrors(res.fieldErrors ?? {});
      if (res.error) toast.error(res.error);
      else if (!res.fieldErrors) {
        toast.success(success);
        after?.();
      }
    });
  return { pending, errors, run };
}

export interface ProfileValues {
  fullName: string;
  nativeLanguage: string;
  englishLevel: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
  targetBand: number;
  examTrack: "academic" | "general";
  examDate: string;
  dailyStudyMinutes: number;
  weakestSkill: "listening" | "reading" | "writing" | "speaking";
}

export function ProfileForm({ initial, email }: { initial: ProfileValues; email: string }) {
  const [v, setV] = useState(initial);
  const { pending, errors, run } = useSubmit();
  const set = <K extends keyof ProfileValues>(k: K, value: ProfileValues[K]) => setV((s) => ({ ...s, [k]: value }));
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateProfile({ ...v, examDate: v.examDate || undefined }), "Profile saved");
      }}
    >
      <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
        <Input id="fullName" value={v.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={120} autoComplete="name" />
      </Field>
      <Field label="Email" htmlFor="email" hint="Contact support to change your email.">
        <Input id="email" value={email} disabled readOnly />
      </Field>
      <Field label="Native language" htmlFor="nativeLanguage" error={errors.nativeLanguage}>
        <Input id="nativeLanguage" value={v.nativeLanguage} onChange={(e) => set("nativeLanguage", e.target.value)} maxLength={60} />
      </Field>
      <Field label="Current English level" htmlFor="englishLevel" error={errors.englishLevel}>
        <NativeSelect id="englishLevel" value={v.englishLevel} onChange={(e) => set("englishLevel", e.target.value as ProfileValues["englishLevel"])}>
          {(["A1", "A2", "B1", "B2", "C1", "C2"] as const).map((l) => <option key={l} value={l}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Target band" htmlFor="targetBand" error={errors.targetBand}>
        <NativeSelect id="targetBand" value={String(v.targetBand)} onChange={(e) => set("targetBand", Number(e.target.value))}>
          {BAND_OPTIONS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
        </NativeSelect>
      </Field>
      <Field label="Exam type" htmlFor="examTrack" error={errors.examTrack}>
        <NativeSelect id="examTrack" value={v.examTrack} onChange={(e) => set("examTrack", e.target.value as ProfileValues["examTrack"])}>
          <option value="academic">Academic</option>
          <option value="general">General Training</option>
        </NativeSelect>
      </Field>
      <Field label="Exam date" htmlFor="examDate" error={errors.examDate} hint="Leave empty if you haven't booked yet.">
        <Input id="examDate" type="date" value={v.examDate} onChange={(e) => set("examDate", e.target.value)} />
      </Field>
      <Field label="Daily study time (minutes)" htmlFor="dailyStudyMinutes" error={errors.dailyStudyMinutes}>
        <Input id="dailyStudyMinutes" type="number" min={10} max={480} step={5} value={v.dailyStudyMinutes} onChange={(e) => set("dailyStudyMinutes", Number(e.target.value))} />
      </Field>
      <Field label="Skill you find hardest" htmlFor="weakestSkill" error={errors.weakestSkill}>
        <NativeSelect id="weakestSkill" value={v.weakestSkill} onChange={(e) => set("weakestSkill", e.target.value as ProfileValues["weakestSkill"])}>
          {(["listening", "reading", "writing", "speaking"] as const).map((s) => <option key={s} value={s} className="capitalize">{s[0]!.toUpperCase() + s.slice(1)}</option>)}
        </NativeSelect>
      </Field>
      <div className="flex items-end justify-between gap-3 sm:col-span-2">
        <p className="text-xs text-muted-foreground">Changed your exam date or target? Regenerate your study plan afterwards.</p>
        <Button type="submit" loading={pending}>Save profile</Button>
      </div>
    </form>
  );
}

export interface PreferenceValues {
  tutorLanguage: "en" | "uz" | "ru";
  explanationLanguage: "en" | "uz";
  timezone: string;
  weeklyGoalMinutes: number;
  dailyReminder: boolean;
  reminderTime: string;
  notifyAchievements: boolean;
  notifyEvaluations: boolean;
  notifyStudyPlan: boolean;
  notifyNewTests: boolean;
  notifyStreak: boolean;
}

const TOGGLES: { key: keyof PreferenceValues; label: string; hint: string }[] = [
  { key: "notifyEvaluations", label: "Evaluation results", hint: "When writing or speaking feedback is ready" },
  { key: "notifyStudyPlan", label: "Study plan updates", hint: "When your plan is created or changed" },
  { key: "notifyAchievements", label: "Achievements", hint: "When you unlock a badge" },
  { key: "notifyStreak", label: "Streak alerts", hint: "Streak milestones" },
  { key: "notifyNewTests", label: "New content", hint: "When new tests are published" },
];

export function PreferencesForm({ initial, timezones }: { initial: PreferenceValues; timezones: string[] }) {
  const [v, setV] = useState(initial);
  const { pending, errors, run } = useSubmit();
  const set = <K extends keyof PreferenceValues>(k: K, value: PreferenceValues[K]) => setV((s) => ({ ...s, [k]: value }));
  const zones = timezones.includes(v.timezone) ? timezones : [v.timezone, ...timezones];
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updatePreferences(v), "Preferences saved");
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Atlas tutor language" htmlFor="tutorLanguage" error={errors.tutorLanguage}>
          <NativeSelect id="tutorLanguage" value={v.tutorLanguage} onChange={(e) => set("tutorLanguage", e.target.value as PreferenceValues["tutorLanguage"])}>
            <option value="en">English</option>
            <option value="uz">O&apos;zbekcha</option>
            <option value="ru">Русский</option>
          </NativeSelect>
        </Field>
        <Field label="Grammar explanations" htmlFor="explanationLanguage" error={errors.explanationLanguage}>
          <NativeSelect id="explanationLanguage" value={v.explanationLanguage} onChange={(e) => set("explanationLanguage", e.target.value as PreferenceValues["explanationLanguage"])}>
            <option value="en">English</option>
            <option value="uz">O&apos;zbekcha</option>
          </NativeSelect>
        </Field>
        <Field label="Time zone" htmlFor="timezone" error={errors.timezone} hint="Used for streaks, daily limits and your plan.">
          <NativeSelect id="timezone" value={v.timezone} onChange={(e) => set("timezone", e.target.value)}>
            {zones.map((z) => <option key={z} value={z}>{z.replaceAll("_", " ")}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Weekly study goal (minutes)" htmlFor="weeklyGoalMinutes" error={errors.weeklyGoalMinutes}>
          <Input id="weeklyGoalMinutes" type="number" min={30} max={3000} step={10} value={v.weeklyGoalMinutes} onChange={(e) => set("weeklyGoalMinutes", Number(e.target.value))} />
        </Field>
      </div>

      <fieldset id="notifications" className="scroll-mt-24 space-y-3">
        <legend className="mb-2 font-medium">In-app notifications</legend>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
          <div>
            <Label htmlFor="dailyReminder">Daily study reminder</Label>
            <p className="text-xs text-muted-foreground">A reminder in your notifications if you haven&apos;t studied yet</p>
          </div>
          <div className="flex items-center gap-3">
            <Input aria-label="Reminder time" type="time" className="h-9 w-28" value={v.reminderTime} onChange={(e) => set("reminderTime", e.target.value)} disabled={!v.dailyReminder} />
            <Switch id="dailyReminder" checked={v.dailyReminder} onCheckedChange={(c) => set("dailyReminder", c)} />
          </div>
        </div>
        {errors.reminderTime && <p className="text-[13px] text-danger">{errors.reminderTime}</p>}
        {TOGGLES.map((t) => (
          <div key={t.key} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <div>
              <Label htmlFor={t.key}>{t.label}</Label>
              <p className="text-xs text-muted-foreground">{t.hint}</p>
            </div>
            <Switch id={t.key} checked={v[t.key] as boolean} onCheckedChange={(c) => set(t.key, c as never)} />
          </div>
        ))}
      </fieldset>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>Save preferences</Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [v, setV] = useState({ current: "", password: "", confirm: "" });
  const { pending, errors, run } = useSubmit();
  return (
    <form
      className="grid max-w-md gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => changePassword(v), "Password changed", () => setV({ current: "", password: "", confirm: "" }));
      }}
    >
      <Field label="Current password" htmlFor="current" error={errors.current}>
        <Input id="current" type="password" autoComplete="current-password" value={v.current} onChange={(e) => setV({ ...v, current: e.target.value })} />
      </Field>
      <Field label="New password" htmlFor="password" error={errors.password} hint="At least 8 characters with a letter and a number.">
        <Input id="password" type="password" autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm}>
        <Input id="confirm" type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} />
      </Field>
      <div>
        <Button type="submit" loading={pending} disabled={!v.current || !v.password || !v.confirm}>Change password</Button>
      </div>
    </form>
  );
}

export function DeleteAccount({ email, disabled }: { email: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const { pending, errors, run } = useSubmit();
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)} disabled={disabled}>Delete account</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This permanently deletes your profile, results, essays, recordings, vocabulary progress and conversations. It can&apos;t be undone.
          </DialogDescription>
          <Field label={`Type ${email} to confirm`} htmlFor="confirmEmail" error={errors.confirmEmail}>
            <Input id="confirmEmail" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" loading={pending} disabled={confirm.trim().toLowerCase() !== email.toLowerCase()} onClick={() => run(() => deleteAccount(confirm), "Account deleted")}>
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
