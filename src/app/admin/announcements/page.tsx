import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { requireAdminViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementActions, AnnouncementForm } from "@/components/admin/platform-forms";
import { SectionCard } from "@/components/dashboard/widgets";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Announcements" };

export default async function AdminAnnouncementsPage() {
  await requireAdminViewer();
  const supabase = await createClient();
  const { data } = await supabase.from("announcements").select("id, title, body, status, published_at, created_at").order("created_at", { ascending: false }).limit(50);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Announcements" description="Published announcements appear on students' overview and are sent once as an in-app notification." />
      <SectionCard title="New announcement"><AnnouncementForm id={null} /></SectionCard>
      {!data?.length ? (
        <EmptyState icon={Megaphone} title="No announcements yet" />
      ) : (
        data.map((a) => (
          <SectionCard
            key={a.id}
            title={a.title}
            description={a.published_at ? `Published ${formatDate(a.published_at)}` : `Draft · created ${formatDate(a.created_at)}`}
            action={<Badge variant={a.status === "published" ? "success" : "neutral"} className="capitalize">{a.status}</Badge>}
          >
            <details>
              <summary className="cursor-pointer text-sm text-muted-foreground">Edit</summary>
              <div className="pt-3"><AnnouncementForm id={a.id} initial={{ title: a.title, body: a.body }} /></div>
            </details>
            <p className="my-3 whitespace-pre-line text-sm">{a.body}</p>
            <AnnouncementActions id={a.id} status={a.status} published={!!a.published_at} />
          </SectionCard>
        ))
      )}
    </div>
  );
}
