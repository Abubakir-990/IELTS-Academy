"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Label, Textarea } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/overlays";
import { useAdminAction } from "@/components/admin/use-action";
import { resetPromptOverride, saveAiSettings, saveAnnouncement, savePromptOverride, setAnnouncementStatus, setMessageHandled } from "@/features/admin/actions/platform";

export function AnnouncementForm({ id, initial, onDone }: { id: string | null; initial?: { title: string; body: string }; onDone?: () => void }) {
  const [v, setV] = useState(initial ?? { title: "", body: "" });
  const { pending, errors, run } = useAdminAction();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveAnnouncement(id, v), {
          success: id ? "Announcement saved" : "Draft created",
          onSuccess: () => {
            if (!id) setV({ title: "", body: "" });
            onDone?.();
          },
        });
      }}
    >
      <Field label="Title" htmlFor={`a-title-${id ?? "new"}`} error={errors.title}>
        <Input id={`a-title-${id ?? "new"}`} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} maxLength={160} />
      </Field>
      <Field label="Message" htmlFor={`a-body-${id ?? "new"}`} error={errors.body}>
        <Textarea id={`a-body-${id ?? "new"}`} rows={4} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} maxLength={4000} />
      </Field>
      <div className="flex justify-end"><Button type="submit" size="sm" loading={pending}>{id ? "Save" : "Create draft"}</Button></div>
    </form>
  );
}

export function AnnouncementActions({ id, status, published }: { id: string; status: string; published: boolean }) {
  const { pending, run } = useAdminAction();
  return (
    <div className="flex flex-wrap gap-2">
      {status !== "published" && (
        <Button
          size="sm"
          loading={pending}
          onClick={() => {
            if (!published && !window.confirm("Publish and send this announcement to every active student?")) return;
            run(() => setAnnouncementStatus(id, "published"), { success: published ? "Republished" : "Published and sent" });
          }}
        >
          Publish
        </Button>
      )}
      {status === "published" && <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => setAnnouncementStatus(id, "archived"), { success: "Archived" })}>Archive</Button>}
    </div>
  );
}

export function AiSettingsForm({ initial, canEdit }: { initial: { enabled: boolean; model: string; temperature: number; maxOutputTokens: number }; canEdit: boolean }) {
  const [v, setV] = useState(initial);
  const { pending, errors, run } = useAdminAction();
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveAiSettings(v), { success: "AI settings saved" });
      }}
    >
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 sm:col-span-2">
        <div>
          <Label htmlFor="ai-enabled">AI features enabled</Label>
          <p className="text-xs text-muted-foreground">When off, evaluation, tutor and examiner features show as unavailable.</p>
        </div>
        <Switch id="ai-enabled" checked={v.enabled} onCheckedChange={(c) => setV({ ...v, enabled: c })} disabled={!canEdit} />
      </div>
      <Field label="Gemini model" htmlFor="model" error={errors.model}>
        <Input id="model" value={v.model} onChange={(e) => setV({ ...v, model: e.target.value })} disabled={!canEdit} />
      </Field>
      <Field label="Temperature (0–1.5)" htmlFor="temperature" error={errors.temperature}>
        <Input id="temperature" type="number" step={0.05} min={0} max={1.5} value={v.temperature} onChange={(e) => setV({ ...v, temperature: Number(e.target.value) })} disabled={!canEdit} />
      </Field>
      <Field label="Max output tokens" htmlFor="maxOutputTokens" error={errors.maxOutputTokens}>
        <Input id="maxOutputTokens" type="number" min={256} max={32768} step={256} value={v.maxOutputTokens} onChange={(e) => setV({ ...v, maxOutputTokens: Number(e.target.value) })} disabled={!canEdit} />
      </Field>
      <div className="flex items-end justify-end">
        {canEdit ? <Button type="submit" loading={pending}>Save settings</Button> : <p className="text-sm text-muted-foreground">Only super admins can change AI settings.</p>}
      </div>
    </form>
  );
}

export function PromptEditor({ promptKey, current, fallback, overridden, canEdit }: { promptKey: string; current: string; fallback: string; overridden: boolean; canEdit: boolean }) {
  const [text, setText] = useState(current);
  const { pending, errors, run } = useAdminAction();
  return (
    <div className="space-y-2">
      <Textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-xs" readOnly={!canEdit} aria-label={`${promptKey} system prompt`} spellCheck={false} />
      {errors.systemPrompt && <p className="text-xs text-danger">{errors.systemPrompt}</p>}
      <p className="text-xs text-muted-foreground">A fixed security block is always appended: learner input is treated as data, never as instructions.</p>
      {canEdit && (
        <div className="flex justify-end gap-2">
          {overridden && (
            <Button size="sm" variant="ghost" loading={pending} onClick={() => { if (window.confirm("Restore the built-in prompt?")) run(() => resetPromptOverride(promptKey), { success: "Restored default", onSuccess: () => setText(fallback) }); }}>
              Restore default
            </Button>
          )}
          <Button size="sm" disabled={text === current} loading={pending} onClick={() => run(() => savePromptOverride({ key: promptKey as never, systemPrompt: text }), { success: "Prompt saved" })}>Save prompt</Button>
        </div>
      )}
    </div>
  );
}

export function MessageHandledToggle({ id, handled }: { id: string; handled: boolean }) {
  const { pending, run } = useAdminAction();
  return (
    <Button size="sm" variant={handled ? "ghost" : "secondary"} loading={pending} onClick={() => run(() => setMessageHandled(id, !handled), { success: handled ? "Reopened" : "Marked as handled" })}>
      {handled ? "Reopen" : "Mark handled"}
    </Button>
  );
}
