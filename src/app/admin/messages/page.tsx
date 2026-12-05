import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { MessageHandledToggle } from "@/components/admin/platform-forms";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Contact messages" };

export default async function AdminMessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  await requireAdminViewer();
  const sp = await searchParams;
  const view = sp.view === "handled" ? "handled" : sp.view === "all" ? "all" : "open";
  const supabase = await createClient();
  let q = supabase.from("contact_messages").select("id, name, email, subject, message, user_id, handled, created_at");
  if (view !== "all") q = q.eq("handled", view === "handled");
  const { data } = await q.order("created_at", { ascending: false }).limit(100);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Contact messages" description="Messages sent through the public contact form. Reply from your own email client." />
      <nav className="flex gap-1" aria-label="Filter">
        {(["open", "handled", "all"] as const).map((v) => (
          <Link key={v} href={`/admin/messages?view=${v}`} aria-current={view === v ? "page" : undefined} className={cn("rounded-lg px-3 py-1.5 text-sm capitalize", view === v ? "bg-primary-soft font-medium text-primary" : "text-muted-foreground hover:bg-muted")}>{v}</Link>
        ))}
      </nav>
      {!data?.length ? (
        <EmptyState icon={Inbox} title="No messages" />
      ) : (
        <ul className="space-y-3">
          {data.map((m) => (
            <li key={m.id} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{m.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.name} · <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className="text-primary hover:underline">{m.email}</a> · {formatDate(m.created_at)}
                    {m.user_id && <> · <Link href={`/admin/users/${m.user_id}`} className="text-primary hover:underline">account</Link></>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {m.handled && <Badge variant="success">Handled</Badge>}
                  <MessageHandledToggle id={m.id} handled={m.handled} />
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
