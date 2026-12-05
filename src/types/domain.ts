export type Skill = "listening" | "reading" | "writing" | "speaking";
export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];
export type ExamTrack = "academic" | "general";
export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export const CEFR_LEVELS: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export type AppRole = "student" | "admin" | "super_admin";
export type PlanTier = "free" | "pro" | "premium";
export type ContentStatus = "draft" | "published" | "archived";
export type TutorLanguage = "en" | "uz" | "ru";

export type QuestionType =
  | "multiple_choice"
  | "multiple_choice_multi"
  | "matching"
  | "map_labelling"
  | "plan_labelling"
  | "form_completion"
  | "note_completion"
  | "table_completion"
  | "sentence_completion"
  | "summary_completion"
  | "flow_chart_completion"
  | "diagram_labelling"
  | "short_answer"
  | "true_false_not_given"
  | "yes_no_not_given"
  | "matching_headings"
  | "matching_information"
  | "matching_features"
  | "matching_sentence_endings";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: "Multiple choice",
  multiple_choice_multi: "Multiple choice (choose more than one)",
  matching: "Matching",
  map_labelling: "Map labelling",
  plan_labelling: "Plan labelling",
  form_completion: "Form completion",
  note_completion: "Note completion",
  table_completion: "Table completion",
  sentence_completion: "Sentence completion",
  summary_completion: "Summary completion",
  flow_chart_completion: "Flow-chart completion",
  diagram_labelling: "Diagram labelling",
  short_answer: "Short answer",
  true_false_not_given: "True / False / Not Given",
  yes_no_not_given: "Yes / No / Not Given",
  matching_headings: "Matching headings",
  matching_information: "Matching information",
  matching_features: "Matching features",
  matching_sentence_endings: "Matching sentence endings",
};

/** Question types answered by choosing a key (letter / TRUE / etc.). */
export const CHOICE_TYPES: QuestionType[] = [
  "multiple_choice",
  "multiple_choice_multi",
  "matching",
  "map_labelling",
  "plan_labelling",
  "true_false_not_given",
  "yes_no_not_given",
  "matching_headings",
  "matching_information",
  "matching_features",
  "matching_sentence_endings",
];

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  native_language: string | null;
  english_level: Cefr | null;
  target_band: number | null;
  exam_track: ExamTrack;
  exam_date: string | null;
  daily_study_minutes: number | null;
  weakest_skill: Skill | null;
  onboarding_completed: boolean;
  onboarding_step: number;
  xp: number;
  level: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  is_suspended: boolean;
  created_at: string;
}

/* ------------- Test engine (client-safe shapes: never include answers) ------------- */
export interface OptionDTO {
  key: string;
  content: string;
}

export interface QuestionDTO {
  id: string;
  number: number;
  prompt: string;
  imageUrl: string | null;
  options: OptionDTO[];
}

export interface GroupContext {
  title?: string;
  /** Text with gaps written as {{n}} (n = question number). Lines separated by \n. */
  template?: string;
  table?: { headers: string[]; rows: string[][] };
  image_url?: string;
  word_limit?: string;
  /** For multiple_choice_multi: how many letters to choose. */
  choose?: number;
  /** For flow charts: ordered step strings with {{n}} gaps. */
  steps?: string[];
}

export interface QuestionGroupDTO {
  id: string;
  order: number;
  type: QuestionType;
  instructions: string;
  context: GroupContext;
  passageId: string | null;
  options: OptionDTO[];
  questions: QuestionDTO[];
}

export interface PassageDTO {
  id: string;
  order: number;
  title: string;
  subtitle: string | null;
  body: string;
}

export interface SectionDTO {
  id: string;
  skill: Skill;
  order: number;
  title: string;
  instructions: string | null;
  durationMinutes: number | null;
  audio: { url: string; durationSeconds: number | null } | null;
  passages: PassageDTO[];
  groups: QuestionGroupDTO[];
  writingPrompt: WritingPromptDTO | null;
}

export interface WritingPromptDTO {
  id: string;
  examTrack: ExamTrack;
  taskNumber: 1 | 2;
  taskType: string;
  title: string;
  prompt: string;
  visual: WritingVisual | null;
  imageUrl: string | null;
  minWords: number;
  timeMinutes: number;
}

export type WritingVisual =
  | { kind: "line" | "bar"; title: string; xLabel?: string; yLabel?: string; unit?: string; categories: string[]; series: { name: string; values: number[] }[] }
  | { kind: "pie"; title: string; unit?: string; charts: { label: string; slices: { name: string; value: number }[] }[] }
  | { kind: "table"; title: string; headers: string[]; rows: string[][] }
  | { kind: "process"; title: string; steps: string[] }
  | { kind: "map"; title: string; panels: { label: string; features: { name: string; x: number; y: number; w: number; h: number; type: "building" | "green" | "water" | "road" | "parking" }[] }[] };

export interface AttemptProgress {
  order: Skill[];
  current: Skill | null;
  started: Partial<Record<Skill, string>>;
  closed: Partial<Record<Skill, string>>;
}
