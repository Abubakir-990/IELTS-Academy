-- =====================================================================
-- IELTS Academy — 0002 test engine: tests, sections, passages, audio,
-- question groups, questions, options, answer keys, attempts, answers.
-- =====================================================================

create table public.listening_audio (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  -- 'storage': object in the private `listening-audio` bucket.
  -- 'public':  file shipped in /public (seed content only).
  source text not null default 'storage' check (source in ('storage', 'public')),
  storage_path text not null,
  mime_type text not null default 'audio/mpeg' check (mime_type in ('audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/aac')),
  size_bytes bigint check (size_bytes >= 0),
  duration_seconds integer check (duration_seconds >= 0),
  transcript text,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.mock_tests (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null check (char_length(title) between 3 and 200),
  description text,
  test_type text not null check (test_type in ('full', 'listening', 'reading', 'writing', 'speaking')),
  exam_track text not null default 'both' check (exam_track in ('academic', 'general', 'both')),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  status public.content_status not null default 'draft',
  min_plan public.plan_tier not null default 'free',
  -- Optional per-test raw-score → band table: [{"min":39,"band":9}, ...]
  conversion_table jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index mock_tests_status_type_idx on public.mock_tests (status, test_type);
create trigger mock_tests_updated_at before update on public.mock_tests
  for each row execute function public.set_updated_at();

create table public.writing_prompts (
  id uuid primary key default gen_random_uuid(),
  exam_track public.exam_track not null,
  task_number smallint not null check (task_number in (1, 2)),
  task_type text not null check (task_type in (
    'line_graph', 'bar_chart', 'pie_chart', 'table', 'map', 'process', 'mixed_chart',
    'opinion', 'discussion', 'advantages_disadvantages', 'problem_solution', 'two_part',
    'formal_letter', 'semi_formal_letter', 'informal_letter')),
  title text not null,
  prompt text not null,
  -- Original structured data rendered as a chart/diagram for Task 1.
  visual jsonb,
  image_url text,
  min_words integer not null check (min_words in (150, 250)),
  time_minutes integer not null check (time_minutes between 10 and 60),
  sample_answer text,
  sample_band numeric(2, 1) check (public.is_valid_band(sample_band)),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index writing_prompts_lookup_idx on public.writing_prompts (status, exam_track, task_number);
create trigger writing_prompts_updated_at before update on public.writing_prompts
  for each row execute function public.set_updated_at();

create table public.test_sections (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.mock_tests (id) on delete cascade,
  skill public.skill not null,
  section_order smallint not null check (section_order between 1 and 20),
  title text not null,
  instructions text,
  duration_minutes integer check (duration_minutes between 1 and 120),
  audio_id uuid references public.listening_audio (id) on delete set null,
  writing_prompt_id uuid references public.writing_prompts (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (test_id, section_order)
);
create index test_sections_test_idx on public.test_sections (test_id, section_order);

create table public.reading_passages (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.test_sections (id) on delete cascade,
  passage_order smallint not null default 1,
  title text not null,
  subtitle text,
  -- Paragraphs separated by blank lines. Optional "[A] " paragraph labels.
  body text not null,
  word_count integer,
  created_at timestamptz not null default now(),
  unique (section_id, passage_order)
);

create table public.question_groups (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.test_sections (id) on delete cascade,
  passage_id uuid references public.reading_passages (id) on delete cascade,
  group_order smallint not null,
  question_type text not null check (question_type in (
    'multiple_choice', 'multiple_choice_multi', 'matching', 'map_labelling', 'plan_labelling',
    'form_completion', 'note_completion', 'table_completion', 'sentence_completion',
    'summary_completion', 'flow_chart_completion', 'diagram_labelling', 'short_answer',
    'true_false_not_given', 'yes_no_not_given', 'matching_headings', 'matching_information',
    'matching_features', 'matching_sentence_endings')),
  instructions text not null,
  -- Shared rendering data: {"title": "...", "template": "...{{1}}...", "table": {...},
  -- "image_url": "...", "word_limit": "NO MORE THAN TWO WORDS"}
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (section_id, group_order)
);
create index question_groups_section_idx on public.question_groups (section_id, group_order);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.question_groups (id) on delete cascade,
  section_id uuid not null references public.test_sections (id) on delete cascade,
  question_number smallint not null check (question_number between 1 and 200),
  prompt text not null default '',
  points smallint not null default 1 check (points between 0 and 5),
  image_url text,
  created_at timestamptz not null default now()
);
create unique index questions_section_number_uidx on public.questions (section_id, question_number);
create index questions_group_idx on public.questions (group_id);

-- Options can belong to one question (MCQ) or to a whole group (matching lists).
create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid references public.questions (id) on delete cascade,
  group_id uuid references public.question_groups (id) on delete cascade,
  option_key text not null check (char_length(option_key) between 1 and 8),
  content text not null,
  option_order smallint not null default 0,
  check ((question_id is null) <> (group_id is null))
);
create index question_options_question_idx on public.question_options (question_id);
create index question_options_group_idx on public.question_options (group_id);

-- Answer keys live in their own table so student-facing RLS can never expose
-- them. Only admins (and the server's service role) can read them.
create table public.question_answers (
  question_id uuid primary key references public.questions (id) on delete cascade,
  answers text[] not null check (cardinality(answers) >= 1),
  explanation text,
  updated_at timestamptz not null default now()
);

create table public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  test_id uuid not null references public.mock_tests (id) on delete cascade,
  mode text not null default 'exam' check (mode in ('exam', 'practice')),
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'expired', 'abandoned')),
  -- {"order":["listening","reading","writing"],"current":"reading",
  --  "started":{"listening":"..."},"closed":{"listening":"..."}}
  progress jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  submitted_at timestamptz,
  raw_scores jsonb not null default '{}'::jsonb,
  band_scores jsonb not null default '{}'::jsonb,
  overall_band numeric(2, 1) check (public.is_valid_band(overall_band)),
  time_spent_seconds integer not null default 0 check (time_spent_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index test_attempts_user_idx on public.test_attempts (user_id, created_at desc);
create index test_attempts_test_idx on public.test_attempts (test_id);
create index test_attempts_status_idx on public.test_attempts (status, submitted_at desc);
create trigger test_attempts_updated_at before update on public.test_attempts
  for each row execute function public.set_updated_at();

create table public.user_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.test_attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  answer text check (char_length(answer) <= 300),
  is_flagged boolean not null default false,
  is_correct boolean,
  updated_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);
create index user_answers_attempt_idx on public.user_answers (attempt_id);
create index user_answers_user_idx on public.user_answers (user_id);

-- ---------- RLS ----------
alter table public.listening_audio enable row level security;
alter table public.mock_tests enable row level security;
alter table public.writing_prompts enable row level security;
alter table public.test_sections enable row level security;
alter table public.reading_passages enable row level security;
alter table public.question_groups enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.question_answers enable row level security;
alter table public.test_attempts enable row level security;
alter table public.user_answers enable row level security;

create or replace function public.is_published_test(_test_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.mock_tests where id = _test_id and status = 'published');
$$;

create or replace function public.section_is_published(_section_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.test_sections s
    join public.mock_tests t on t.id = s.test_id
    where s.id = _section_id and t.status = 'published'
  );
$$;

-- Content: students read published content; admins manage everything.
create policy "tests: read published" on public.mock_tests
  for select to authenticated using (status = 'published' or public.is_admin());
create policy "tests: admin write" on public.mock_tests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "sections: read published" on public.test_sections
  for select to authenticated using (public.is_published_test(test_id) or public.is_admin());
create policy "sections: admin write" on public.test_sections
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "passages: read published" on public.reading_passages
  for select to authenticated using (public.section_is_published(section_id) or public.is_admin());
create policy "passages: admin write" on public.reading_passages
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "groups: read published" on public.question_groups
  for select to authenticated using (public.section_is_published(section_id) or public.is_admin());
create policy "groups: admin write" on public.question_groups
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "questions: read published" on public.questions
  for select to authenticated using (public.section_is_published(section_id) or public.is_admin());
create policy "questions: admin write" on public.questions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "options: read published" on public.question_options
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.questions q where q.id = question_id and public.section_is_published(q.section_id))
    or exists (select 1 from public.question_groups g where g.id = group_id and public.section_is_published(g.section_id))
  );
create policy "options: admin write" on public.question_options
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "answers key: admin only" on public.question_answers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "audio: read authenticated" on public.listening_audio
  for select to authenticated using (true);
create policy "audio: admin write" on public.listening_audio
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "writing prompts: read published" on public.writing_prompts
  for select to authenticated using (status = 'published' or public.is_admin());
create policy "writing prompts: admin write" on public.writing_prompts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Attempts & answers: students read their own; all writes go through the
-- server (service role) so scores can never be set by the client.
create policy "attempts: read own or admin" on public.test_attempts
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.test_attempts from anon, authenticated;

create policy "user answers: read own or admin" on public.user_answers
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.user_answers from anon, authenticated;

revoke all on public.question_answers from anon;
