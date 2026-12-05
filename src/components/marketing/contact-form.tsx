"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { submitContact, type ContactState } from "@/features/marketing/contact-action";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { Alert } from "@/components/ui/misc";

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(submitContact, {});
  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <CheckCircle2 className="size-10 text-success" />
        <p className="font-medium">Thanks — your message has been sent.</p>
        <p className="text-sm text-muted-foreground">We usually reply within two working days.</p>
      </div>
    );
  }
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <Alert variant="danger">{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name" error={fe.name}>
          <Input id="name" name="name" autoComplete="name" required aria-invalid={!!fe.name} />
        </Field>
        <Field label="Email" htmlFor="email" error={fe.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!fe.email} />
        </Field>
      </div>
      <Field label="Subject" htmlFor="subject" error={fe.subject}>
        <Input id="subject" name="subject" required aria-invalid={!!fe.subject} />
      </Field>
      <Field label="Message" htmlFor="message" error={fe.message}>
        <Textarea id="message" name="message" rows={6} required aria-invalid={!!fe.message} />
      </Field>
      <div className="hidden" aria-hidden>
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <Button type="submit" loading={pending} className="w-full sm:w-auto">
        Send message
      </Button>
    </form>
  );
}
