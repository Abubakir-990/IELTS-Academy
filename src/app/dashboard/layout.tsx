import type { Metadata } from "next";
import { requireOnboardedViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · IELTS Academy" }, robots: { index: false } };

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const viewer = await requireOnboardedViewer();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", viewer.user.id)
    .is("read_at", null);
  return (
    <AppShell
      unread={count ?? 0}
      user={{
        name: viewer.profile.full_name,
        email: viewer.profile.email,
        avatarUrl: viewer.profile.avatar_url,
        isAdmin: viewer.isAdmin,
        plan: viewer.plan,
        streak: viewer.profile.current_streak,
        level: viewer.profile.level,
      }}
    >
      {children}
    </AppShell>
  );
}
