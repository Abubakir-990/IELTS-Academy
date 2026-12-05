import type { Metadata } from "next";
import {
  BookOpen,
  Brain,
  CalendarCheck,
  ClipboardList,
  GraduationCap,
  Headphones,
  Languages,
  LineChart,
  Mic,
  PenLine,
  Trophy,
  Bell,
} from "lucide-react";
import { Section, FinalCta, SkillsGrid } from "@/components/marketing/sections";

export const metadata: Metadata = {
  title: "Features",
  description: "Listening, Reading, Writing and Speaking practice, AI feedback, mock exams, vocabulary, grammar and study plans.",
  alternates: { canonical: "/features" },
};

const FEATURES = [
  { icon: Headphones, title: "Listening lab", points: ["4 sections · 40 questions · ~30 minutes", "Exam mode: one play, no transcript until you submit", "Practice mode: replay, transcript and explanations", "Form, note, table, map, plan, matching and MCQ"] },
  { icon: BookOpen, title: "Reading lab", points: ["Academic: 3 passages · 40 questions · 60 minutes", "General Training texts and task types", "Resizable split view, highlighting and notes", "TFNG, YNNG, headings, matching, completion and more"] },
  { icon: PenLine, title: "Writing lab", points: ["Task 1 graphs, tables, maps, processes and letters", "Task 2 opinion, discussion, problem-solution and more", "Timer, word count, autosave and draft history", "AI scores for all four criteria with corrections"] },
  { icon: Mic, title: "Speaking examiner", points: ["Parts 1, 2 and 3 with preparation timer", "Recording, playback and transcription", "Natural AI follow-up questions", "Feedback on fluency, vocabulary, grammar, pronunciation"] },
  { icon: ClipboardList, title: "Full mock exams", points: ["Academic and General Training mocks", "Full-screen interface with official timings", "Automatic submission when time runs out", "Detailed review and attempt history"] },
  { icon: Brain, title: "Atlas AI tutor", points: ["Explains grammar, answers and strategies", "Knows your level, goals and recent results", "English, Uzbek and Russian", "Saved conversation history"] },
  { icon: Languages, title: "Vocabulary lab", points: ["Academic and topic vocabulary", "Uzbek and Russian translations", "Flashcards with spaced repetition", "Quizzes, favourites and personal lists"] },
  { icon: GraduationCap, title: "Grammar lab", points: ["A1 to C2 lessons", "English and Uzbek explanations", "Common mistakes and examples", "Exercises and scored quizzes"] },
  { icon: CalendarCheck, title: "Personal study plans", points: ["Built from your bands, goal and exam date", "Daily tasks and weekly goals", "Reschedule or regenerate any time", "Adapts as your results change"] },
  { icon: LineChart, title: "Progress analytics", points: ["Band trends for every skill", "Accuracy, study time and activity", "Vocabulary growth", "Weakness detection and recommendations"] },
  { icon: Trophy, title: "Motivation", points: ["XP and levels", "Daily streaks", "Achievements and milestones", "Weekly goals"] },
  { icon: Bell, title: "Notifications", points: ["Daily reminders", "Evaluation results", "Study plan updates and new tests", "Fully configurable"] },
];

export default function FeaturesPage() {
  return (
    <>
      <Section as="h1"
        eyebrow="Features"
        title="A complete IELTS preparation platform"
        description="Practice, feedback, planning and analytics designed around the real exam — for Academic and General Training."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-border bg-surface p-6 shadow-card">
              <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <f.icon className="size-5" />
              </div>
              <h2 className="font-semibold">{f.title}</h2>
              <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                {f.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <SkillsGrid />
      <FinalCta />
    </>
  );
}
