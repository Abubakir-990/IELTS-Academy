/**
 * Deterministic study-plan generator. Uses only real inputs (current bands,
 * target, weakest skill, time available, exam date) — no invented progress.
 */
import type { Skill } from "@/types/domain";

export type PlanSkill = Skill | "vocabulary" | "grammar" | "mock";

export interface PlanInputs {
  startDate: string; // yyyy-mm-dd
  examDate: string | null;
  targetBand: number;
  dailyMinutes: number;
  weakestSkill: Skill | null;
  /** Latest estimated band per skill; null when unknown. */
  bands: Record<Skill, number | null>;
  /** Overall estimate (diagnostic or latest mock) used when a skill is unknown. */
  overallEstimate: number | null;
  examTrack: "academic" | "general";
}

export interface PlannedTask {
  scheduledDate: string;
  skill: PlanSkill;
  activityType: string;
  title: string;
  description: string;
  durationMinutes: number;
  href: string;
  sortOrder: number;
}

export interface WeeklyGoal {
  week: number;
  startDate: string;
  focus: Skill[];
  goals: string[];
  targetMinutes: number;
}

export interface GeneratedPlan {
  startDate: string;
  endDate: string;
  tasks: PlannedTask[];
  weeklyGoals: WeeklyGoal[];
  summary: string;
  priorities: { skill: Skill; gap: number; weight: number }[];
}

interface Activity {
  type: string;
  title: string;
  description: string;
  minutes: number;
  href: string;
}

const ACTIVITIES: Record<Skill, Activity[]> = {
  listening: [
    { type: "listening_section", title: "Listening practice test", description: "Complete a listening practice set in practice mode and review the transcript for every mistake.", minutes: 30, href: "/dashboard/listening" },
    { type: "listening_review", title: "Listening mistakes review", description: "Revisit your last listening results and note the distractors that caught you.", minutes: 15, href: "/dashboard/progress" },
  ],
  reading: [
    { type: "reading_passage", title: "Reading practice", description: "Work through a reading practice set. Aim for 20 minutes per passage.", minutes: 30, href: "/dashboard/reading" },
    { type: "reading_review", title: "Reading question-type drill", description: "Review explanations for the question types you miss most often.", minutes: 15, href: "/dashboard/progress" },
  ],
  writing: [
    { type: "writing_task2", title: "Writing Task 2 essay", description: "Plan for 5 minutes, write for 35. Submit for AI feedback.", minutes: 45, href: "/dashboard/writing?task=2" },
    { type: "writing_task1", title: "Writing Task 1 report", description: "Describe the key features and comparisons in 20 minutes.", minutes: 25, href: "/dashboard/writing?task=1" },
  ],
  speaking: [
    { type: "speaking_session", title: "Speaking practice with the AI examiner", description: "Answer Part 1–3 questions aloud and review the feedback.", minutes: 20, href: "/dashboard/speaking" },
    { type: "speaking_part2", title: "Speaking Part 2 long turn", description: "One minute to prepare, two minutes to speak on a cue card.", minutes: 10, href: "/dashboard/speaking?mode=part2" },
  ],
};

const VOCAB: Activity = { type: "vocabulary_review", title: "Vocabulary review", description: "Review due flashcards and learn new topic words.", minutes: 10, href: "/dashboard/vocabulary" };
const GRAMMAR: Activity = { type: "grammar_lesson", title: "Grammar lesson", description: "Study one lesson and complete its quiz.", minutes: 15, href: "/dashboard/grammar" };
const MOCK: Activity = { type: "full_mock", title: "Full mock exam", description: "Sit a full mock under exam conditions: Listening, Reading and Writing, then Speaking.", minutes: 180, href: "/dashboard/mock-tests" };

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

export function skillPriorities(inputs: PlanInputs): { skill: Skill; gap: number; weight: number }[] {
  const skills: Skill[] = ["listening", "reading", "writing", "speaking"];
  const fallback = inputs.overallEstimate ?? Math.max(4, inputs.targetBand - 1);
  return skills
    .map((skill) => {
      const current = inputs.bands[skill] ?? fallback;
      const gap = Math.max(0, inputs.targetBand - current);
      // Productive skills typically need more practice time per half band.
      const productive = skill === "writing" || skill === "speaking" ? 0.25 : 0;
      const weight = Math.round((0.5 + gap + productive + (inputs.weakestSkill === skill ? 1 : 0)) * 100) / 100;
      return { skill, gap: Math.round(gap * 10) / 10, weight };
    })
    .sort((a, b) => b.weight - a.weight);
}

export function generateStudyPlan(inputs: PlanInputs): GeneratedPlan {
  const daily = Math.max(10, Math.min(480, Math.round(inputs.dailyMinutes)));
  const untilExam = inputs.examDate ? diffDays(inputs.startDate, inputs.examDate) : null;
  const length = untilExam !== null && untilExam >= 1 ? Math.min(14, untilExam) : 14;
  const priorities = skillPriorities(inputs);

  // Smooth weighted round-robin: deterministic, proportional skill rotation.
  const current: Record<Skill, number> = { listening: 0, reading: 0, writing: 0, speaking: 0 };
  const totalWeight = priorities.reduce((s, p) => s + p.weight, 0);
  const usage: Record<Skill, number> = { listening: 0, reading: 0, writing: 0, speaking: 0 };
  const nextSkill = (): Skill => {
    for (const p of priorities) current[p.skill] += p.weight;
    const best = priorities.reduce((a, b) => (current[b.skill] > current[a.skill] ? b : a));
    current[best.skill] -= totalWeight;
    return best.skill;
  };

  const examSoon = untilExam !== null && untilExam <= 45;
  const mockDays = new Set<number>();
  if (daily >= 60 || examSoon) {
    if (length >= 7) mockDays.add(6);
    if (length >= 14 && (examSoon || daily >= 90)) mockDays.add(13);
  }

  const tasks: PlannedTask[] = [];
  for (let day = 0; day < length; day++) {
    const date = addDays(inputs.startDate, day);
    let budget = daily;
    let order = 0;
    const push = (skill: PlanSkill, a: Activity, minutes = a.minutes) => {
      tasks.push({
        scheduledDate: date,
        skill,
        activityType: a.type,
        title: a.title,
        description: a.description,
        durationMinutes: minutes,
        href: a.href,
        sortOrder: order++,
      });
      budget -= minutes;
    };

    if (mockDays.has(day) && budget >= 60) {
      push("mock", MOCK, Math.min(MOCK.minutes, Math.max(daily, 60)));
      continue;
    }
    if (budget >= 25) push("vocabulary", VOCAB);
    const grammarDay = day % 2 === 1 || (inputs.bands.writing ?? 9) < inputs.targetBand - 1;
    if (grammarDay && budget >= 40) push("grammar", GRAMMAR);

    let guard = 0;
    while (budget >= 10 && guard++ < 8) {
      const skill = nextSkill();
      const options = ACTIVITIES[skill];
      const variant = options[usage[skill] % options.length]!;
      usage[skill]++;
      const fitting = variant.minutes <= budget ? variant : options.find((o) => o.minutes <= budget);
      if (!fitting) {
        if (budget >= 10 && tasks.filter((t) => t.scheduledDate === date).length === 0) {
          push(skill, variant, budget);
        }
        break;
      }
      push(skill, fitting);
    }
    if (tasks.every((t) => t.scheduledDate !== date)) push("vocabulary", VOCAB, Math.min(VOCAB.minutes, daily));
  }

  const weeks = Math.ceil(length / 7);
  const weeklyGoals: WeeklyGoal[] = [];
  for (let w = 0; w < weeks; w++) {
    const startDate = addDays(inputs.startDate, w * 7);
    const weekTasks = tasks.filter((t) => diffDays(inputs.startDate, t.scheduledDate) >= w * 7 && diffDays(inputs.startDate, t.scheduledDate) < (w + 1) * 7);
    const focus = priorities.slice(0, 2).map((p) => p.skill);
    const goals = [
      `Complete ${weekTasks.length} planned activities`,
      `Study for ${weekTasks.reduce((s, t) => s + t.durationMinutes, 0)} minutes`,
      ...focus.map((s) => `Extra focus on ${s}`),
    ];
    if (weekTasks.some((t) => t.skill === "mock")) goals.push("Sit one full mock exam under timed conditions");
    weeklyGoals.push({ week: w + 1, startDate, focus, goals, targetMinutes: weekTasks.reduce((s, t) => s + t.durationMinutes, 0) });
  }

  const top = priorities[0]!;
  const summary =
    `A ${length}-day plan with about ${daily} minutes per day. ` +
    `Highest priority: ${top.skill}${top.gap > 0 ? ` (about ${top.gap.toFixed(1)} bands below your target)` : ""}. ` +
    (untilExam !== null && untilExam > 0 ? `Your exam is in ${untilExam} days.` : "Set an exam date to fine-tune the schedule.");

  return { startDate: inputs.startDate, endDate: addDays(inputs.startDate, length - 1), tasks, weeklyGoals, summary, priorities };
}
