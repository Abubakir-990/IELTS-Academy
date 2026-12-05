"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import {
  loginAction,
  forgotPasswordAction,
  resetPasswordAction,
  registerAction,
  resendVerificationAction,
  verifyEmailCodeAction,
  type AuthState,
} from "@/features/auth/actions";
import { registerSchema, BAND_OPTIONS, type RegisterInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/form-controls";
import { Alert } from "@/components/ui/misc";
import { CEFR_LEVELS } from "@/types/domain";

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-10" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(loginAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert variant="danger">{state.error}</Alert>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" htmlFor="email" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe.email} />
      </Field>
      <Field label="Password" htmlFor="password" error={fe.password}>
        <PasswordInput id="password" name="password" autoComplete="current-password" required aria-invalid={!!fe.password} />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" className="w-full" loading={pending}>
        Log in
      </Button>
    </form>
  );
}

export function RegisterForm() {
  const [serverError, setServerError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { examTrack: "academic", englishLevel: "B1", targetBand: 6.5, acceptTerms: false as unknown as true },
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(undefined);
    startTransition(async () => {
      const res = await registerAction(values);
      if (res?.error) setServerError(res.error);
      for (const [k, msg] of Object.entries(res?.fieldErrors ?? {})) setError(k as keyof RegisterInput, { message: msg });
    });
  });

  const err = (k: keyof RegisterInput) => errors[k]?.message as string | undefined;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {serverError && <Alert variant="danger">{serverError}</Alert>}
      <Field label="Full name" htmlFor="fullName" error={err("fullName")}>
        <Input id="fullName" autoComplete="name" aria-invalid={!!errors.fullName} {...register("fullName")} />
      </Field>
      <Field label="Email" htmlFor="email" error={err("email")}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field label="Password" htmlFor="password" error={err("password")} hint="At least 8 characters with a letter and a number.">
        <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Native language" htmlFor="nativeLanguage" error={err("nativeLanguage")}>
          <Input id="nativeLanguage" placeholder="e.g. Uzbek" aria-invalid={!!errors.nativeLanguage} {...register("nativeLanguage")} />
        </Field>
        <Field label="Current English level" htmlFor="englishLevel" error={err("englishLevel")}>
          <NativeSelect id="englishLevel" {...register("englishLevel")}>
            {CEFR_LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Target IELTS band" htmlFor="targetBand" error={err("targetBand")}>
          <NativeSelect id="targetBand" {...register("targetBand")}>
            {BAND_OPTIONS.map((b) => (
              <option key={b} value={b}>{b.toFixed(1)}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="IELTS module" htmlFor="examTrack" error={err("examTrack")}>
          <NativeSelect id="examTrack" {...register("examTrack")}>
            <option value="academic">Academic</option>
            <option value="general">General Training</option>
          </NativeSelect>
        </Field>
      </div>
      <Field label="Planned exam date (optional)" htmlFor="examDate" error={err("examDate")}>
        <Input id="examDate" type="date" aria-invalid={!!errors.examDate} {...register("examDate")} />
      </Field>
      <div className="space-y-1">
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" {...register("acceptTerms")} />
          <span className="text-muted-foreground">
            I agree to the{" "}
            <Link href="/terms" className="text-primary hover:underline" target="_blank">Terms</Link> and{" "}
            <Link href="/privacy" className="text-primary hover:underline" target="_blank">Privacy Policy</Link>.
          </span>
        </label>
        {errors.acceptTerms && <p role="alert" className="text-[13px] text-danger">{errors.acceptTerms.message}</p>}
      </div>
      <Button type="submit" className="w-full" loading={pending}>
        Create account
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(forgotPasswordAction, {});
  if (state.message) {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <MailCheck className="size-10 text-success" />
        <p className="text-sm text-muted-foreground">{state.message}</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert variant="danger">{state.error}</Alert>}
      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>
        Send reset link
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(resetPasswordAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert variant="danger">{state.error}</Alert>}
      <Field label="New password" htmlFor="password" error={fe.password}>
        <PasswordInput id="password" name="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={fe.confirm}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>
        Update password
      </Button>
    </form>
  );
}

export function VerifyCodeForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(verifyEmailCodeAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert variant="danger">{state.error}</Alert>}
      {email ? (
        <input type="hidden" name="email" value={email} />
      ) : (
        <Field label="Email" htmlFor="email" error={fe.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe.email} />
        </Field>
      )}
      <Field label="Verification code" htmlFor="code" error={fe.code ?? (email ? fe.email : undefined)}>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={12}
          placeholder="123456"
          required
          autoFocus
          aria-invalid={!!fe.code}
          className="text-center font-mono text-xl tracking-[0.4em]"
        />
      </Field>
      <Button type="submit" className="w-full" loading={pending}>
        Verify and continue
      </Button>
    </form>
  );
}

export function ResendVerificationForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(resendVerificationAction, {});
  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert variant="success">{state.message}</Alert>}
      {state.error && <Alert variant="danger">{state.error}</Alert>}
      <input type="hidden" name="email" value={email} />
      <Button type="submit" variant="ghost" className="w-full" loading={pending} disabled={!email}>
        Send a new code
      </Button>
    </form>
  );
}
