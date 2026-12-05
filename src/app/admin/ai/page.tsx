import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getAiConfig } from "@/lib/ai/gemini";
import { DEFAULT_PROMPTS } from "@/lib/ai/prompts";
import { isAiConfigured } from "@/lib/server-env";
import { PROMPT_KEYS } from "@/features/admin/schemas";
import { AiSettingsForm, PromptEditor } from "@/components/admin/platform-forms";
import { SectionCard } from "@/components/dashboard/widgets";
import { Alert, Badge, PageHeader } from "@/components/ui/misc";
import { NativeSelect } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";
import { formatRelative } from "@/lib/utils/format";

export const metadata: Metadata = { title: "AI" };

const FEATURES = ["writing_evaluation", "speaking_examiner", "speaking_evaluation", "speaking_transcription", "study_plan", "vocabulary_assistant", "grammar_tutor", "personal_tutor", "atlas_voice", "atlas_tts"] as const;

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export default async function AdminAiPage({ searchParams }: PageProps<"/admin/ai">) {
  const viewer = await requireAdminViewer();
  const sp = await searchParams;
  const feature = typeof sp.feature === "string" && (FEATURES as readonly string[]).includes(sp.feature) ? sp.feature : "";
  const status = sp.status === "error" || sp.status === "success" ? sp.status : "";
  const supabase = await createClient();
  let logs = supabase.from("ai_usage_logs").select("id, feature, model, status, total_tokens, latency_ms, attempts, error_message, created_at, user_id").order("created_at", { ascending: false }).limit(100);
  if (feature) logs = logs.eq("feature", feature);
  if (status) logs = logs.eq("status", status);
  const since = daysAgoIso(30);
  const [cfg, { data: overrides }, { data: rows }, { data: usage }] = await Promise.all([
    getAiConfig(),
    supabase.from("ai_prompts").select("key, system_prompt, updated_at"),
    logs,
    supabase.from("ai_usage_logs").select("feature, status, total_tokens").gte("created_at", since).limit(20000),
  ]);
  const byFeature = new Map<string, { n: number; errors: number; tokens: number }>();
  for (const u of usage ?? []) {
    const f = byFeature.get(u.feature) ?? { n: 0, errors: 0, tokens: 0 };
    f.n++;
    if (u.status === "error") f.errors++;
    f.tokens += u.total_tokens;
    byFeature.set(u.feature, f);
  }
  const override = new Map((overrides ?? []).map((o) => [o.key as string, o]));

  return (
    <div className="space-y-5">
      <PageHeader title="AI settings & logs" description="Gemini runs on the server only. The API key is read from environment variables and never sent to the browser." />
      {!isAiConfigured() && <Alert variant="warning" title="GEMINI_API_KEY is not set">AI features are unavailable until the key is added to the server environment.</Alert>}

      <SectionCard title="Runtime settings"><AiSettingsForm initial={cfg} canEdit={viewer.isSuperAdmin} /></SectionCard>

      <SectionCard title="Usage (last 30 days)">
        {byFeature.size === 0 ? (
          <p className="text-sm text-muted-foreground">No AI requests in the last 30 days.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1.5 font-medium">Feature</th><th className="py-1.5 text-right font-medium">Requests</th><th className="py-1.5 text-right font-medium">Errors</th><th className="py-1.5 text-right font-medium">Tokens</th></tr></thead>
            <tbody className="divide-y divide-border">
              {[...byFeature.entries()].sort((a, b) => b[1].n - a[1].n).map(([f, s]) => (
                <tr key={f}><td className="py-2 font-mono text-xs">{f}</td><td className="py-2 text-right tabular-nums">{s.n}</td><td className="py-2 text-right tabular-nums">{s.errors}</td><td className="py-2 text-right tabular-nums">{s.tokens.toLocaleString()}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>

      <SectionCard title="System prompts" description={viewer.isSuperAdmin ? "Override the built-in prompt for each AI service." : "Read-only. Only super admins can edit prompts."}>
        <div className="space-y-3">
          {PROMPT_KEYS.map((k) => {
            const o = override.get(k);
            return (
              <details key={k} className="rounded-lg border border-border p-3">
                <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <span className="font-mono">{k}</span>
                  {o ? <Badge>Custom · {formatRelative(o.updated_at)}</Badge> : <Badge variant="neutral">Default</Badge>}
                </summary>
                <div className="pt-3">
                  <PromptEditor promptKey={k} current={o?.system_prompt ?? DEFAULT_PROMPTS[k]} fallback={DEFAULT_PROMPTS[k]} overridden={!!o} canEdit={viewer.isSuperAdmin} />
                </div>
              </details>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Request log" description="Latest 100 requests. Learner content is not stored in this log.">
        <form className="mb-3 flex flex-wrap gap-2" action="/admin/ai">
          <NativeSelect name="feature" defaultValue={feature} className="w-56" aria-label="Feature">
            <option value="">All features</option>
            {FEATURES.map((f) => <option key={f} value={f}>{f}</option>)}
          </NativeSelect>
          <NativeSelect name="status" defaultValue={status} className="w-36" aria-label="Status">
            <option value="">Any status</option>
            <option value="success">Success</option>
            <option value="error">Error</option>
          </NativeSelect>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>
        {!rows?.length ? (
          <p className="text-sm text-muted-foreground">No matching requests.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-1.5 pr-3 font-medium">When</th><th className="py-1.5 pr-3 font-medium">Feature</th><th className="py-1.5 pr-3 font-medium">Model</th><th className="py-1.5 pr-3 font-medium">Status</th><th className="py-1.5 pr-3 text-right font-medium">Tokens</th><th className="py-1.5 pr-3 text-right font-medium">Latency</th><th className="py-1.5 font-medium">User</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="py-2 pr-3 whitespace-nowrap text-muted-foreground">{formatRelative(r.created_at)}</td>
                    <td className="py-2 pr-3 font-mono text-xs">{r.feature}</td>
                    <td className="py-2 pr-3 text-xs">{r.model}</td>
                    <td className="py-2 pr-3">
                      <Badge variant={r.status === "success" ? "success" : "danger"}>{r.status}</Badge>
                      {r.error_message && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{r.error_message}</p>}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r.total_tokens.toLocaleString()}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{(r.latency_ms / 1000).toFixed(1)}s{r.attempts > 1 ? ` (${r.attempts}×)` : ""}</td>
                    <td className="py-2">{r.user_id ? <Link href={`/admin/users/${r.user_id}`} className="text-xs text-primary hover:underline">View</Link> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
