import type { Metadata } from "next";
import { requireAdminViewer } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · IELTS Academy" }, robots: { index: false, follow: false } };

/** Server-side gate: non-admins get a 404 (requireAdminViewer), so the area isn't discoverable. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const viewer = await requireAdminViewer();
  return (
    <AppShell
      variant="admin"
      unread={0}
      user={{
        name: viewer.profile.full_name,
        email: viewer.profile.email,
        avatarUrl: viewer.profile.avatar_url,
        isAdmin: true,
        plan: viewer.isSuperAdmin ? "super admin" : "admin",
        streak: 0,
        level: viewer.profile.level,
      }}
    >
      {children}
    </AppShell>
  );
}
