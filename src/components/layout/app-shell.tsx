"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Bell, LogOut, Menu, Settings, Shield, User, Flame } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ADMIN_MOBILE_TABS, ADMIN_NAV_SECTIONS, NAV_SECTIONS, MOBILE_TABS, isActive } from "@/components/layout/nav-config";
import { Button } from "@/components/ui/button";
import {
  Avatar,
  Dialog,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  SheetContent,
} from "@/components/ui/overlays";
import { signOutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils/cn";
import { initials } from "@/lib/utils/format";

export interface ShellUser {
  name: string;
  email: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  plan: string;
  streak: number;
  level: number;
}

type Variant = "student" | "admin";

function SidebarNav({ onNavigate, variant }: { onNavigate?: () => void; variant: Variant }) {
  const pathname = usePathname();
  const sections = variant === "admin" ? ADMIN_NAV_SECTIONS : NAV_SECTIONS;
  return (
    <nav className="flex flex-col gap-5 px-3 py-4" aria-label={variant === "admin" ? "Admin" : "Dashboard"}>
      {sections.map((section, i) => (
        <div key={i} className="space-y-0.5">
          {section.title && (
            <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{section.title}</p>
          )}
          {section.items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  active ? "bg-primary-soft font-medium text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon className="size-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function SwitchLink({ variant, onNavigate }: { variant: Variant; onNavigate?: () => void }) {
  return variant === "admin" ? (
    <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
      <ArrowLeft className="size-4" /> Back to student dashboard
    </Link>
  ) : (
    <Link href="/admin" onClick={onNavigate} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
      <Shield className="size-4" /> Admin panel
    </Link>
  );
}

export function AppShell({ user, unread, children, variant = "student" }: { user: ShellUser; unread: number; children: React.ReactNode; variant?: Variant }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const tabs = variant === "admin" ? ADMIN_MOBILE_TABS : MOBILE_TABS;
  const home = variant === "admin" ? "/admin" : "/dashboard";
  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Logo href={home} />
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          <SidebarNav variant={variant} />
        </div>
        {user.isAdmin && (
          <div className="border-t border-border p-3">
            <SwitchLink variant={variant} />
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-lg sm:h-16 sm:px-6">
          <div className="flex items-center gap-2 lg:hidden">
            <Logo href={home} className="[&>span]:hidden sm:[&>span]:inline" />
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1 sm:gap-2">
            {user.streak > 0 && (
              <Link
                href="/dashboard/achievements"
                className="hidden items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-medium text-warning sm:flex"
                title="Daily streak"
              >
                <Flame className="size-3.5" /> {user.streak}
              </Link>
            )}
            <ThemeToggle />
            <Button asChild variant="ghost" size="icon-sm" className="relative" aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}>
              <Link href="/dashboard/notifications">
                <Bell />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="rounded-full focus-visible:outline-2 focus-visible:outline-ring" aria-label="Account menu">
                  <Avatar src={user.avatarUrl} fallback={initials(user.name)} className="size-8" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="space-y-0.5">
                  <p className="truncate text-sm font-medium text-foreground">{user.name || "Student"}</p>
                  <p className="truncate">{user.email}</p>
                  <p className="pt-1 text-[11px] uppercase tracking-wide">
                    {user.plan} plan · Level {user.level}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/settings"><User /> Profile</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/dashboard/settings#notifications"><Settings /> Notification settings</Link>
                </DropdownMenuItem>
                {user.isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin"><Shield /> Admin panel</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <form action={signOutAction}>
                  <DropdownMenuItem asChild>
                    <button type="submit" className="w-full"><LogOut /> Sign out</button>
                  </DropdownMenuItem>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
        aria-label="Mobile"
      >
        <div className="grid grid-cols-5">
          {tabs.map((t) => {
            const active = isActive(pathname, t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px]", active ? "text-primary" : "text-muted-foreground")}
              >
                <t.icon className="size-5" />
                {t.label}
              </Link>
            );
          })}
          <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground"
              aria-label="Open full menu"
            >
              <Menu className="size-5" />
              More
            </button>
            <SheetContent side="left" aria-describedby={undefined}>
              <DialogTitle className="sr-only">Navigation</DialogTitle>
              <div className="flex h-14 items-center border-b border-border px-5">
                <Logo href={home} />
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarNav variant={variant} onNavigate={() => setMenuOpen(false)} />
                {user.isAdmin && (
                  <div className="border-t border-border p-3">
                    <SwitchLink variant={variant} onNavigate={() => setMenuOpen(false)} />
                  </div>
                )}
              </div>
            </SheetContent>
          </Dialog>
        </div>
      </nav>
    </div>
  );
}
