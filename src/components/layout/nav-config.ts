import {
  LayoutDashboard,
  CalendarCheck,
  Headphones,
  BookOpen,
  PenLine,
  Mic,
  ClipboardList,
  Bot,
  Languages,
  GraduationCap,
  LineChart,
  Trophy,
  Settings,
  Gauge,
  Users,
  FileStack,
  Library,
  Megaphone,
  Sparkles,
  Inbox,
  ScrollText,
  MessagesSquare,
  AudioLines,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_SECTIONS: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/study-plan", label: "Study plan", icon: CalendarCheck },
    ],
  },
  {
    title: "Practice",
    items: [
      { href: "/dashboard/listening", label: "Listening", icon: Headphones },
      { href: "/dashboard/reading", label: "Reading", icon: BookOpen },
      { href: "/dashboard/writing", label: "Writing", icon: PenLine },
      { href: "/dashboard/speaking", label: "Speaking", icon: Mic },
      { href: "/dashboard/mock-tests", label: "Mock tests", icon: ClipboardList },
    ],
  },
  {
    title: "Learn",
    items: [
      { href: "/dashboard/ai-tutor", label: "Atlas AI tutor", icon: Bot },
      { href: "/dashboard/ai-tutor/speak", label: "Atlas Speak", icon: AudioLines },
      { href: "/dashboard/vocabulary", label: "Vocabulary", icon: Languages },
      { href: "/dashboard/grammar", label: "Grammar", icon: GraduationCap },
    ],
  },
  {
    title: "Community",
    items: [{ href: "/dashboard/community", label: "Community", icon: MessagesSquare }],
  },
  {
    title: "Progress",
    items: [
      { href: "/dashboard/progress", label: "Analytics", icon: LineChart },
      { href: "/dashboard/achievements", label: "Achievements", icon: Trophy },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const MOBILE_TABS: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/dashboard/study-plan", label: "Plan", icon: CalendarCheck },
  { href: "/dashboard/ai-tutor", label: "Tutor", icon: Bot },
  { href: "/dashboard/progress", label: "Progress", icon: LineChart },
];

export const ADMIN_NAV_SECTIONS: { title?: string; items: NavItem[] }[] = [
  { items: [{ href: "/admin", label: "Overview", icon: Gauge }] },
  {
    title: "Manage",
    items: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/tests", label: "Tests", icon: FileStack },
      { href: "/admin/content", label: "Content", icon: Library },
      { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
      { href: "/admin/community", label: "Community", icon: ShieldAlert },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/admin/ai", label: "AI settings & logs", icon: Sparkles },
      { href: "/admin/messages", label: "Contact messages", icon: Inbox },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText },
    ],
  },
];

export const ADMIN_MOBILE_TABS: NavItem[] = [
  { href: "/admin", label: "Overview", icon: Gauge },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/tests", label: "Tests", icon: FileStack },
  { href: "/admin/content", label: "Content", icon: Library },
];

export function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard" || href === "/admin") return pathname === href;
  // Atlas Speak has its own nav item, so the text tutor isn't highlighted there.
  if (href === "/dashboard/ai-tutor" && pathname.startsWith("/dashboard/ai-tutor/speak")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
