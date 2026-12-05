/** Community categories, shared by server and client. */

export const COMMUNITY_CATEGORIES = [
  {
    id: "exam_story",
    label: "Exam stories",
    short: "Exam story",
    description: "How your real IELTS test went — tips for test day, surprises, results.",
    icon: "Trophy",
    tone: "from-amber-400 to-orange-500",
    chip: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  },
  {
    id: "tips",
    label: "Tips & strategies",
    short: "Tip",
    description: "What actually worked for you in Listening, Reading, Writing or Speaking.",
    icon: "Lightbulb",
    tone: "from-sky-400 to-indigo-500",
    chip: "bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200",
  },
  {
    id: "question",
    label: "Questions",
    short: "Question",
    description: "Stuck on something? Ask learners who have been there.",
    icon: "CircleHelp",
    tone: "from-violet-400 to-fuchsia-500",
    chip: "bg-violet-100 text-violet-900 dark:bg-violet-500/15 dark:text-violet-200",
  },
  {
    id: "resources",
    label: "Resources",
    short: "Resource",
    description: "Books, channels, podcasts and methods worth your time.",
    icon: "BookMarked",
    tone: "from-emerald-400 to-teal-500",
    chip: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  },
  {
    id: "study_buddy",
    label: "Study buddies",
    short: "Study buddy",
    description: "Find a speaking partner or someone with the same exam date.",
    icon: "Users",
    tone: "from-rose-400 to-pink-500",
    chip: "bg-rose-100 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200",
  },
  {
    id: "motivation",
    label: "Motivation",
    short: "Motivation",
    description: "Wins, setbacks and the journey in between.",
    icon: "Flame",
    tone: "from-orange-500 to-red-500",
    chip: "bg-orange-100 text-orange-900 dark:bg-orange-500/15 dark:text-orange-200",
  },
] as const;

export type CommunityCategory = (typeof COMMUNITY_CATEGORIES)[number]["id"];
export const CATEGORY_IDS = COMMUNITY_CATEGORIES.map((c) => c.id) as [CommunityCategory, ...CommunityCategory[]];

export function categoryById(id: string) {
  return COMMUNITY_CATEGORIES.find((c) => c.id === id);
}

/** Public display name: first name + last initial ("Abubakir O."), never the email. */
export function communityDisplayName(fullName: string | null | undefined): string {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "IELTS learner";
  const first = parts[0]!.slice(0, 24);
  const last = parts.length > 1 ? ` ${parts[parts.length - 1]![0]!.toUpperCase()}.` : "";
  return `${first}${last}`;
}

/** Stable avatar gradient per user. */
const AVATAR_TONES = [
  "from-sky-500 to-indigo-500",
  "from-fuchsia-500 to-rose-500",
  "from-amber-500 to-orange-600",
  "from-emerald-500 to-teal-600",
  "from-violet-500 to-purple-600",
  "from-rose-500 to-red-600",
  "from-cyan-500 to-blue-600",
];
export function avatarTone(userId: string): string {
  let h = 0;
  for (const ch of userId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length]!;
}

/** Posts auto-hide for review after this many open reports from different users. */
export const AUTO_HIDE_REPORTS = 3;
