#!/usr/bin/env node
/**
 * Builds supabase/seed.sql from the original content in supabase/seed/content.
 *
 *   node scripts/build-seed.mjs
 *
 * IDs are deterministic (name-based UUIDs), and every insert uses
 * ON CONFLICT DO NOTHING, so the seed can be re-applied safely and never
 * overwrites content an admin has edited.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(ROOT, "supabase", "seed", "content");
const load = async (f) => (await import(`file://${join(CONTENT, f).replace(/\\/g, "/")}`));

const listening1 = (await load("listening-1.mjs")).default;
const listening2 = (await load("listening-2.mjs")).default;
const academic1 = (await load("reading-academic-1.mjs")).default;
const academic2 = (await load("reading-academic-2.mjs")).default;
const general1 = (await load("reading-general-1.mjs")).default;
const writing = (await load("writing.mjs")).default;
const speaking = await load("speaking.mjs");
const vocabulary = (await load("vocabulary.mjs")).default;
const grammar = (await load("grammar.mjs")).default;
const achievements = (await load("achievements.mjs")).default;

const manifestPath = join(ROOT, "supabase", "seed", "audio-manifest.json");
const audioManifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8").replace(/^\uFEFF/, "")) : {};

// ---------- helpers ----------
function uuid(name) {
  const h = createHash("sha1").update(`ielts-academy-seed:${name}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50; // version 5
  h[8] = (h[8] & 0x3f) | 0x80; // RFC 4122 variant
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
const q = (v) => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  return `'${String(v).replace(/'/g, "''")}'`;
};
const arr = (list) => (list.length ? `array[${list.map(q).join(", ")}]::text[]` : "'{}'::text[]");
const json = (v) => `${q(JSON.stringify(v))}::jsonb`;
const words = (text) => text.split(/\s+/).filter(Boolean).length;

const out = [];
const emit = (s) => out.push(s);
function insert(table, row, conflict = "do nothing") {
  const cols = Object.keys(row);
  emit(`insert into public.${table} (${cols.join(", ")}) values (${cols.map((c) => row[c]).join(", ")}) on conflict ${conflict};`);
}

const stats = { tests: 0, questions: 0, passages: 0, prompts: 0, vocab: 0, lessons: 0, topics: 0, audio: 0 };

// ---------- validation ----------
function validateGroups(label, groups, expectedStart) {
  let n = expectedStart;
  for (const g of groups) {
    for (const qu of g.questions) {
      if (qu.n !== n) throw new Error(`${label}: expected question ${n}, found ${qu.n}`);
      if (!Array.isArray(qu.answer) || !qu.answer.length) throw new Error(`${label} Q${qu.n}: missing answer`);
      const groupKeys = (g.options ?? []).map(([k]) => k);
      const ownKeys = (qu.options ?? []).map(([k]) => k);
      const keys = ownKeys.length ? ownKeys : groupKeys;
      if (keys.length && !["true_false_not_given", "yes_no_not_given"].includes(g.type)) {
        for (const a of qu.answer) if (!keys.includes(a)) throw new Error(`${label} Q${qu.n}: answer ${a} not among options`);
      }
      if (g.context?.template && !g.context.template.includes(`{{${qu.n}}}`)) throw new Error(`${label} Q${qu.n}: gap missing in template`);
      if (g.context?.steps && !g.context.steps.some((s) => s.includes(`{{${qu.n}}}`))) throw new Error(`${label} Q${qu.n}: gap missing in steps`);
      if (g.context?.table && !g.context.table.rows.flat().some((c) => c.includes(`{{${qu.n}}}`))) throw new Error(`${label} Q${qu.n}: gap missing in table`);
      n++;
    }
  }
  return n;
}

// ---------- question groups ----------
function emitGroups(testSlug, sectionKey, sectionId, groups, passageIds) {
  groups.forEach((g, gi) => {
    const groupId = uuid(`${testSlug}:${sectionKey}:group:${gi}`);
    insert("question_groups", {
      id: q(groupId),
      section_id: q(sectionId),
      passage_id: passageIds.length ? q(passageIds[g.passage ?? 0]) : "null",
      group_order: gi + 1,
      question_type: q(g.type),
      instructions: q(g.instructions),
      context: json(g.context ?? {}),
    });
    (g.options ?? []).forEach(([key, content], oi) => {
      insert("question_options", { id: q(uuid(`${groupId}:opt:${key}`)), question_id: "null", group_id: q(groupId), option_key: q(key), content: q(content), option_order: oi });
    });
    for (const qu of g.questions) {
      const qid = uuid(`${testSlug}:${sectionKey}:q:${qu.n}`);
      insert("questions", { id: q(qid), group_id: q(groupId), section_id: q(sectionId), question_number: qu.n, prompt: q(qu.prompt ?? "") });
      (qu.options ?? []).forEach(([key, content], oi) => {
        insert("question_options", { id: q(uuid(`${qid}:opt:${key}`)), question_id: q(qid), group_id: "null", option_key: q(key), content: q(content), option_order: oi });
      });
      insert("question_answers", { question_id: q(qid), answers: arr(qu.answer), explanation: q(qu.explanation ?? null) }, "(question_id) do nothing");
      stats.questions++;
    }
  });
}

// ---------- listening ----------
const LISTENING_MINUTES = [7, 7, 8, 8];

function audioRow(test, partIndex) {
  const file = `${test.slug}-part${partIndex + 1}.mp3`;
  const id = uuid(`audio:${file}`);
  const part = test.parts[partIndex];
  const meta = audioManifest[file];
  if (!meta || !existsSync(join(ROOT, "public", "audio", "seed", file))) {
    throw new Error(`Missing audio ${file}. Run: node scripts/build-audio.mjs`);
  }
  const transcript = part.script
    .filter((l) => "t" in l && l.s !== "N")
    .map((l) => `${part.speakers?.[l.s] ?? "SPEAKER"}: ${l.t}`)
    .join("\n\n");
  return { id, file, meta, transcript, title: `${test.title} – ${part.title}` };
}

const emittedAudio = new Set();
function emitListeningSections(testSlug, test, startOrder) {
  let n = 1;
  test.parts.forEach((part, i) => {
    n = validateGroups(`${test.slug} ${part.title}`, part.groups, n);
    const a = audioRow(test, i);
    if (!emittedAudio.has(a.id)) {
      emittedAudio.add(a.id);
      insert("listening_audio", {
        id: q(a.id),
        title: q(a.title),
        source: q("public"),
        storage_path: q(`/audio/seed/${a.file}`),
        mime_type: q("audio/mpeg"),
        size_bytes: a.meta.size_bytes,
        duration_seconds: a.meta.duration_seconds,
        transcript: q(a.transcript),
      });
      stats.audio++;
    }
    const sectionKey = `listening:${test.slug}:${i}`;
    const sectionId = uuid(`${testSlug}:${sectionKey}`);
    insert("test_sections", {
      id: q(sectionId),
      test_id: q(uuid(`test:${testSlug}`)),
      skill: q("listening"),
      section_order: startOrder + i,
      title: q(part.title),
      instructions: q(part.instructions),
      duration_minutes: LISTENING_MINUTES[i] ?? 8,
      audio_id: q(a.id),
      writing_prompt_id: "null",
    });
    emitGroups(testSlug, sectionKey, sectionId, part.groups, []);
  });
  if (n !== 41) throw new Error(`${test.slug}: expected 40 questions, found ${n - 1}`);
  return startOrder + test.parts.length;
}

// ---------- reading ----------
function emitReadingSections(testSlug, test, startOrder) {
  let n = 1;
  test.passages.forEach((sec, i) => {
    n = validateGroups(`${test.slug} ${sec.title}`, sec.groups, n);
    const sectionKey = `reading:${test.slug}:${i}`;
    const sectionId = uuid(`${testSlug}:${sectionKey}`);
    insert("test_sections", {
      id: q(sectionId),
      test_id: q(uuid(`test:${testSlug}`)),
      skill: q("reading"),
      section_order: startOrder + i,
      title: q(sec.title),
      instructions: q(sec.instructions),
      duration_minutes: 20,
      audio_id: "null",
      writing_prompt_id: "null",
    });
    const passages = sec.passages ?? [sec.passage];
    const passageIds = passages.map((p, pi) => {
      const pid = uuid(`${testSlug}:${sectionKey}:passage:${pi}`);
      insert("reading_passages", { id: q(pid), section_id: q(sectionId), passage_order: pi + 1, title: q(p.title), subtitle: q(p.subtitle ?? null), body: q(p.body), word_count: words(p.body) });
      stats.passages++;
      return pid;
    });
    emitGroups(testSlug, sectionKey, sectionId, sec.groups, passageIds);
  });
  if (n !== 41) throw new Error(`${test.slug}: expected 40 questions, found ${n - 1}`);
  return startOrder + test.passages.length;
}

// ---------- writing prompts ----------
const promptId = (key, track) => uuid(`writing:${key}:${track}`);
const T2_TYPES = new Set(["opinion", "discussion", "advantages_disadvantages", "problem_solution", "two_part"]);

function emitWritingPrompts() {
  for (const p of writing) {
    if ((p.task_number === 2) !== T2_TYPES.has(p.task_type)) throw new Error(`writing ${p.key}: task type/number mismatch`);
    for (const track of p.tracks) {
      insert("writing_prompts", {
        id: q(promptId(p.key, track)),
        exam_track: q(track),
        task_number: p.task_number,
        task_type: q(p.task_type),
        title: q(p.title),
        prompt: q(p.prompt),
        visual: p.visual ? json(p.visual) : "null",
        min_words: p.task_number === 1 ? 150 : 250,
        time_minutes: p.task_number === 1 ? 20 : 40,
        sample_answer: q(p.sample_answer ?? null),
        difficulty: q(p.difficulty ?? "medium"),
      });
      stats.prompts++;
    }
  }
}

function emitWritingSections(testSlug, track, t1Key, t2Key, startOrder) {
  const keys = [t1Key, t2Key];
  keys.forEach((key, i) => {
    const p = writing.find((w) => w.key === key);
    if (!p || !p.tracks.includes(track)) throw new Error(`writing prompt ${key} not available for ${track}`);
    insert("test_sections", {
      id: q(uuid(`${testSlug}:writing:${i}`)),
      test_id: q(uuid(`test:${testSlug}`)),
      skill: q("writing"),
      section_order: startOrder + i,
      title: q(`Writing Task ${i + 1}`),
      instructions: q(i === 0 ? "You should spend about 20 minutes on this task. Write at least 150 words." : "You should spend about 40 minutes on this task. Write at least 250 words."),
      duration_minutes: i === 0 ? 20 : 40,
      audio_id: "null",
      writing_prompt_id: q(promptId(key, track)),
    });
  });
  return startOrder + 2;
}

function emitTest({ slug, title, description, test_type, exam_track, difficulty, min_plan }) {
  insert("mock_tests", {
    id: q(uuid(`test:${slug}`)),
    slug: q(slug),
    title: q(title),
    description: q(description),
    test_type: q(test_type),
    exam_track: q(exam_track),
    difficulty: q(difficulty ?? "medium"),
    status: q("published"),
    min_plan: q(min_plan ?? "free"),
    published_at: "now()",
  });
  stats.tests++;
}

// ---------- build ----------
emit("-- IELTS Academy seed content. GENERATED by scripts/build-seed.mjs. Do not edit by hand.");
emit("-- All passages, scripts, questions and prompts are original material written for IELTS Academy.");
emit("begin;");

emit("\n-- Achievements");
achievements.forEach((a, i) => {
  insert("achievements", { id: q(uuid(`achievement:${a.code}`)), code: q(a.code), title: q(a.title), description: q(a.description), icon: q(a.icon), category: q(a.category), xp_reward: a.xp_reward, threshold: a.threshold, sort_order: i + 1 }, "(code) do nothing");
});

emit("\n-- Vocabulary");
for (const [topic, rows] of Object.entries(vocabulary)) {
  for (const [word, pos, definition, example, synonyms, level, ipa, uz, ru] of rows) {
    insert("vocabulary", {
      id: q(uuid(`vocab:${word}:${pos}`)),
      word: q(word),
      part_of_speech: q(pos),
      definition: q(definition),
      example: q(example),
      synonyms: arr(synonyms ? synonyms.split("|") : []),
      topic: q(topic),
      level: q(level),
      is_academic: topic === "academic" ? "true" : "false",
      ipa: q(ipa),
      translation_uz: q(uz),
      translation_ru: q(ru),
    });
    stats.vocab++;
  }
}

emit("\n-- Grammar lessons (answers stored separately in grammar_answer_keys)");
grammar.forEach((l, i) => {
  const id = uuid(`grammar:${l.slug}`);
  const exercises = l.exercises.map(({ answers: _a, explanation: _e, ...rest }) => rest);
  const keys = Object.fromEntries(l.exercises.map((e) => [e.id, { answers: e.answers, explanation: e.explanation }]));
  for (const e of l.exercises) {
    if (e.type === "choice" && !e.answers.every((a) => e.options.includes(a))) throw new Error(`grammar ${l.slug} ${e.id}: answer not in options`);
  }
  insert("grammar_lessons", {
    id: q(id),
    slug: q(l.slug),
    title: q(l.title),
    topic: q(l.topic),
    level: q(l.level),
    summary: q(l.summary),
    explanation_en: q(l.explanation_en),
    explanation_uz: q(l.explanation_uz ?? null),
    examples: json(l.examples),
    common_mistakes: json(l.common_mistakes),
    exercises: json(exercises),
    sort_order: i + 1,
  });
  insert("grammar_answer_keys", { lesson_id: q(id), answers: json(keys) }, "(lesson_id) do nothing");
  stats.lessons++;
});

emit("\n-- Speaking topics");
for (const t of speaking.PART1) {
  insert("speaking_topics", { id: q(uuid(`speaking:${t.key}`)), part: 1, topic: q(t.topic), questions: arr(t.questions), cue_card: "null", related_topic_id: "null" });
  stats.topics++;
}
for (const t of speaking.PART3) {
  insert("speaking_topics", { id: q(uuid(`speaking:${t.key}`)), part: 3, topic: q(t.topic), questions: arr(t.questions), cue_card: "null", related_topic_id: "null" });
  stats.topics++;
}
for (const t of speaking.PART2) {
  if (!speaking.PART3.some((p) => p.key === t.part3)) throw new Error(`speaking ${t.key}: unknown part3 ${t.part3}`);
  insert("speaking_topics", { id: q(uuid(`speaking:${t.key}`)), part: 2, topic: q(t.topic), questions: arr([]), cue_card: json(t.cue_card), related_topic_id: q(uuid(`speaking:${t.part3}`)) });
  stats.topics++;
}

emit("\n-- Writing prompts");
emitWritingPrompts();

emit("\n-- Practice tests");
emitTest({ ...listening1, test_type: "listening", exam_track: "both" });
emitListeningSections(listening1.slug, listening1, 1);

emitTest({ ...academic1, test_type: "reading" });
emitReadingSections(academic1.slug, academic1, 1);

emitTest({ ...general1, test_type: "reading" });
emitReadingSections(general1.slug, general1, 1);

emit("\n-- Full mock exams");
{
  const slug = "academic-full-mock-1";
  emitTest({ slug, title: "Academic Full Mock Exam 1", description: "A complete timed Academic exam: Listening (4 parts), Reading (3 passages), Writing (2 tasks) and an AI-examiner Speaking test.", test_type: "full", exam_track: "academic", difficulty: "medium", min_plan: "free" });
  let order = emitListeningSections(slug, listening2, 1);
  order = emitReadingSections(slug, academic2, order);
  emitWritingSections(slug, "academic", "ac-t1-bar-energy", "t2-discussion-university", order);
}
{
  const slug = "general-full-mock-1";
  emitTest({ slug, title: "General Training Full Mock Exam 1", description: "A complete timed General Training exam: Listening (4 parts), Reading (3 sections), Writing (letter + essay) and an AI-examiner Speaking test.", test_type: "full", exam_track: "general", difficulty: "medium", min_plan: "free" });
  let order = emitListeningSections(slug, listening2, 1);
  order = emitReadingSections(slug, general1, order);
  emitWritingSections(slug, "general", "gt-t1-formal-course", "t2-problem-traffic", order);
}

emit("\ncommit;");

const target = join(ROOT, "supabase", "seed.sql");
writeFileSync(target, out.join("\n") + "\n");
console.log(`seed.sql written: ${JSON.stringify(stats)}`);
