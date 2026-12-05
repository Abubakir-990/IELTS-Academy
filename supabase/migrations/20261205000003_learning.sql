-- =====================================================================
-- IELTS Academy — 0003 learning: writing, speaking, vocabulary, grammar,
-- diagnostic, AI tutor conversations.
-- =====================================================================

-- ---------- Writing ----------
create table public.writing_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  prompt_id uuid not null references public.writing_prompts (id) on delete restrict,
  attempt_id uuid references public.test_attempts (id) on delete set null,
  content text not null default '' check (char_length(content) <= 20000),
  word_count integer not null default 0 check (word_count >= 0),
  time_spent_seconds integer not null default 0 check (time_spent_seconds >= 0),
  status text not null default 'draft' check (status in ('draft', 'submitted', 'evaluating', 'evaluated', 'failed')),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index writing_submissions_user_idx on public.writing_submissions (user_id, created_at desc);
create index writing_submissions_attempt_idx on public.writing_submissions (attempt_id);
create trigger writing_submissions_updated_at before update on public.writing_submissions
  for each row execute function public.set_updated_at();

-- Draft history snapshots (saved periodically while writing).
create table public.writing_drafts (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.writing_submissions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) <= 20000),
  word_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index writing_drafts_submission_idx on public.writing_drafts (submission_id, created_at desc);

create table public.writing_evaluations (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.writing_submissions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  overall_band numeric(2, 1) not null check (public.is_valid_band(overall_band)),
  task_response numeric(2, 1) not null check (public.is_valid_band(task_response)),
  coherence_cohesion numeric(2, 1) not null check (public.is_valid_band(coherence_cohesion)),
  lexical_resource numeric(2, 1) not null check (public.is_valid_band(lexical_resource)),
  grammatical_range numeric(2, 1) not null check (public.is_valid_band(grammatical_range)),
  -- Structured feedback validated by Zod on the server before insert.
  feedback jsonb not null,
  improved_version text,
  model text,
  created_at timestamptz not null default now()
);
create index writing_evaluations_user_idx on public.writing_evaluations (user_id, created_at desc);

-- ---------- Speaking ----------
create table public.speaking_topics (
  id uuid primary key default gen_random_uuid(),
  part smallint not null check (part in (1, 2, 3)),
  topic text not null,
  -- Part 1/3: list of questions. Part 2: cue card prompt + bullet points.
  questions text[] not null default '{}',
  cue_card jsonb,
  related_topic_id uuid references public.speaking_topics (id) on delete set null,
  status public.content_status not null default 'published',
  created_at timestamptz not null default now()
);
create index speaking_topics_part_idx on public.speaking_topics (part, status);

create table public.speaking_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempt_id uuid references public.test_attempts (id) on delete set null,
  mode text not null default 'full' check (mode in ('full', 'part1', 'part2', 'part3')),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'evaluating', 'evaluated', 'failed', 'abandoned')),
  current_part smallint not null default 1 check (current_part in (1, 2, 3)),
  part1_topic_id uuid references public.speaking_topics (id) on delete set null,
  part2_topic_id uuid references public.speaking_topics (id) on delete set null,
  -- Ordered examiner/candidate turns: [{"part":1,"role":"examiner","text":"..."}]
  turns jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index speaking_sessions_user_idx on public.speaking_sessions (user_id, created_at desc);
create trigger speaking_sessions_updated_at before update on public.speaking_sessions
  for each row execute function public.set_updated_at();

create table public.speaking_recordings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.speaking_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  part smallint not null check (part in (1, 2, 3)),
  turn_index integer not null check (turn_index >= 0),
  question text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 15728640),
  duration_seconds numeric(6, 1) check (duration_seconds >= 0),
  transcript text,
  transcription_status text not null default 'pending' check (transcription_status in ('pending', 'done', 'failed', 'unavailable')),
  created_at timestamptz not null default now()
);
create index speaking_recordings_session_idx on public.speaking_recordings (session_id, turn_index);

create table public.speaking_evaluations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.speaking_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  overall_band numeric(2, 1) not null check (public.is_valid_band(overall_band)),
  fluency_coherence numeric(2, 1) not null check (public.is_valid_band(fluency_coherence)),
  lexical_resource numeric(2, 1) not null check (public.is_valid_band(lexical_resource)),
  grammatical_range numeric(2, 1) not null check (public.is_valid_band(grammatical_range)),
  pronunciation numeric(2, 1) not null check (public.is_valid_band(pronunciation)),
  feedback jsonb not null,
  limitations text,
  model text,
  created_at timestamptz not null default now()
);

-- ---------- Vocabulary ----------
create table public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  word text not null check (char_length(word) between 1 and 80),
  part_of_speech text,
  definition text not null,
  example text,
  synonyms text[] not null default '{}',
  topic text not null check (topic in ('education', 'environment', 'technology', 'business', 'health', 'science', 'society', 'culture', 'travel', 'academic')),
  level public.cefr_level not null default 'B2',
  is_academic boolean not null default false,
  ipa text,
  translation_uz text,
  translation_ru text,
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  unique (word, part_of_speech)
);
create index vocabulary_topic_idx on public.vocabulary (topic, level);

create table public.user_vocabulary (
  user_id uuid not null references public.profiles (id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary (id) on delete cascade,
  status text not null default 'new' check (status in ('new', 'learning', 'mastered', 'difficult')),
  is_favorite boolean not null default false,
  -- SM-2 spaced repetition state
  ease_factor numeric(4, 2) not null default 2.5 check (ease_factor between 1.3 and 3.5),
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, vocabulary_id)
);
create index user_vocabulary_due_idx on public.user_vocabulary (user_id, due_at);
create index user_vocabulary_status_idx on public.user_vocabulary (user_id, status);

create table public.word_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.word_list_items (
  list_id uuid not null references public.word_lists (id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (list_id, vocabulary_id)
);

-- ---------- Grammar ----------
create table public.grammar_lessons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null,
  topic text not null,
  level public.cefr_level not null,
  summary text not null,
  explanation_en text not null,
  explanation_uz text,
  -- [{"sentence":"...","note":"..."}]
  examples jsonb not null default '[]'::jsonb,
  -- [{"wrong":"...","right":"...","why":"..."}]
  common_mistakes jsonb not null default '[]'::jsonb,
  -- Exercises WITHOUT answers: [{"id":"q1","type":"choice|gap","prompt":"...","options":[...]}]
  exercises jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index grammar_lessons_level_idx on public.grammar_lessons (level, sort_order);
create trigger grammar_lessons_updated_at before update on public.grammar_lessons
  for each row execute function public.set_updated_at();

create table public.grammar_answer_keys (
  lesson_id uuid primary key references public.grammar_lessons (id) on delete cascade,
  -- {"q1":{"answers":["went"],"explanation":"..."}}
  answers jsonb not null
);

create table public.grammar_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.grammar_lessons (id) on delete cascade,
  answers jsonb not null,
  results jsonb not null,
  score integer not null check (score >= 0),
  total integer not null check (total > 0 and score <= total),
  created_at timestamptz not null default now()
);
create index grammar_attempts_user_idx on public.grammar_attempts (user_id, created_at desc);

-- ---------- Diagnostic ----------
create table public.diagnostic_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  answers jsonb not null,
  score integer not null check (score >= 0),
  total integer not null check (total > 0 and score <= total),
  skill_breakdown jsonb not null,
  estimated_band numeric(2, 1) not null check (public.is_valid_band(estimated_band)),
  estimated_level public.cefr_level not null,
  created_at timestamptz not null default now()
);
create index diagnostic_attempts_user_idx on public.diagnostic_attempts (user_id, created_at desc);

-- ---------- AI tutor (Atlas) ----------
create table public.tutor_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'New conversation' check (char_length(title) <= 120),
  language text not null default 'en' check (language in ('en', 'uz', 'ru')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tutor_conversations_user_idx on public.tutor_conversations (user_id, updated_at desc);
create trigger tutor_conversations_updated_at before update on public.tutor_conversations
  for each row execute function public.set_updated_at();

create table public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.tutor_conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 20000),
  created_at timestamptz not null default now()
);
create index tutor_messages_conversation_idx on public.tutor_messages (conversation_id, created_at);

-- ---------- RLS ----------
alter table public.writing_submissions enable row level security;
alter table public.writing_drafts enable row level security;
alter table public.writing_evaluations enable row level security;
alter table public.speaking_topics enable row level security;
alter table public.speaking_sessions enable row level security;
alter table public.speaking_recordings enable row level security;
alter table public.speaking_evaluations enable row level security;
alter table public.vocabulary enable row level security;
alter table public.user_vocabulary enable row level security;
alter table public.word_lists enable row level security;
alter table public.word_list_items enable row level security;
alter table public.grammar_lessons enable row level security;
alter table public.grammar_answer_keys enable row level security;
alter table public.grammar_attempts enable row level security;
alter table public.diagnostic_attempts enable row level security;
alter table public.tutor_conversations enable row level security;
alter table public.tutor_messages enable row level security;

-- Own-row read access; writes go through the server.
create policy "writing submissions: read own" on public.writing_submissions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "writing drafts: read own" on public.writing_drafts
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "writing evaluations: read own" on public.writing_evaluations
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "speaking sessions: read own" on public.speaking_sessions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "speaking recordings: read own" on public.speaking_recordings
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "speaking evaluations: read own" on public.speaking_evaluations
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "user vocabulary: read own" on public.user_vocabulary
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "grammar attempts: read own" on public.grammar_attempts
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "diagnostic: read own" on public.diagnostic_attempts
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

revoke insert, update, delete on public.writing_submissions, public.writing_drafts, public.writing_evaluations,
  public.speaking_sessions, public.speaking_recordings, public.speaking_evaluations, public.user_vocabulary,
  public.grammar_attempts, public.diagnostic_attempts, public.tutor_messages
  from anon, authenticated;

-- Personal word lists are fully user-managed (no XP impact).
create policy "word lists: own" on public.word_lists
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "word list items: own" on public.word_list_items
  for all to authenticated
  using (exists (select 1 from public.word_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.word_lists l where l.id = list_id and l.user_id = auth.uid()));

-- Tutor: users read their conversations and may rename/delete them.
create policy "tutor conversations: read own" on public.tutor_conversations
  for select to authenticated using (user_id = auth.uid());
create policy "tutor conversations: update own" on public.tutor_conversations
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "tutor conversations: delete own" on public.tutor_conversations
  for delete to authenticated using (user_id = auth.uid());
revoke insert on public.tutor_conversations from anon, authenticated;
revoke update on public.tutor_conversations from anon, authenticated;
grant update (title) on public.tutor_conversations to authenticated;
create policy "tutor messages: read own" on public.tutor_messages
  for select to authenticated using (user_id = auth.uid());

-- Content tables.
create policy "speaking topics: read published" on public.speaking_topics
  for select to authenticated using (status = 'published' or public.is_admin());
create policy "speaking topics: admin write" on public.speaking_topics
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "vocabulary: read published" on public.vocabulary
  for select to authenticated using (status = 'published' or public.is_admin());
create policy "vocabulary: admin write" on public.vocabulary
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "grammar lessons: read published" on public.grammar_lessons
  for select to authenticated using (status = 'published' or public.is_admin());
create policy "grammar lessons: admin write" on public.grammar_lessons
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "grammar keys: admin only" on public.grammar_answer_keys
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
