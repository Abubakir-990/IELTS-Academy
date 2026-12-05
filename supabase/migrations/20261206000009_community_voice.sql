-- =====================================================================
-- IELTS Academy — 0009: community (learners share experience) and
-- Atlas voice conversations with personas.
-- =====================================================================

-- ---------- Atlas voice ----------
alter table public.tutor_conversations
  add column mode text not null default 'chat' check (mode in ('chat', 'voice')),
  add column persona text check (persona is null or persona ~ '^[a-z_]{2,40}$');

alter table public.ai_usage_logs drop constraint ai_usage_logs_feature_check;
alter table public.ai_usage_logs add constraint ai_usage_logs_feature_check check (feature in (
  'writing_evaluation', 'speaking_examiner', 'speaking_evaluation', 'speaking_transcription', 'study_plan',
  'vocabulary_assistant', 'grammar_tutor', 'personal_tutor', 'atlas_voice', 'atlas_tts'));

alter table public.ai_prompts drop constraint ai_prompts_key_check;
alter table public.ai_prompts add constraint ai_prompts_key_check check (key in (
  'writing_evaluator', 'speaking_examiner', 'speaking_evaluator', 'study_plan_generator',
  'vocabulary_assistant', 'grammar_tutor', 'personal_tutor', 'atlas_voice'));

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'daily_reminder', 'evaluation_completed', 'study_plan', 'new_test', 'achievement', 'streak',
  'announcement', 'system', 'community'));

-- ---------- Community ----------
create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category text not null check (category in ('exam_story', 'tips', 'question', 'resources', 'study_buddy', 'motivation')),
  title text not null check (char_length(title) between 5 and 140),
  body text not null check (char_length(body) between 20 and 6000),
  -- Optional real result the author chooses to share (exam stories).
  result_band numeric(2, 1) check (result_band is null or public.is_valid_band(result_band)),
  result_track public.exam_track,
  result_month date,
  skill text check (skill is null or skill in ('listening', 'reading', 'writing', 'speaking')),
  status text not null default 'published' check (status in ('published', 'hidden')),
  is_pinned boolean not null default false,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index community_posts_feed_idx on public.community_posts (status, is_pinned desc, created_at desc);
create index community_posts_category_idx on public.community_posts (category, created_at desc);
create index community_posts_user_idx on public.community_posts (user_id, created_at desc);
create trigger community_posts_updated_at before update on public.community_posts
  for each row execute function public.set_updated_at();

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now()
);
create index community_comments_post_idx on public.community_comments (post_id, created_at);

create table public.community_reactions (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index community_reactions_user_idx on public.community_reactions (user_id);

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid references public.community_posts (id) on delete cascade,
  comment_id uuid references public.community_comments (id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 500),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((post_id is not null) <> (comment_id is not null))
);
create index community_reports_open_idx on public.community_reports (created_at desc) where resolved_at is null;
create unique index community_reports_once_idx on public.community_reports
  (reporter_id, coalesce(post_id, comment_id));

alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_reactions enable row level security;
alter table public.community_reports enable row level security;

-- Signed-in learners can read what is published; authors also see their own
-- hidden items; admins see everything. All writes go through the server,
-- which validates, rate limits and moderates.
create policy "community posts: read" on public.community_posts
  for select to authenticated using (status = 'published' or user_id = auth.uid() or public.is_admin());
create policy "community comments: read" on public.community_comments
  for select to authenticated using (
    (status = 'published' and exists (select 1 from public.community_posts p where p.id = post_id and p.status = 'published'))
    or user_id = auth.uid() or public.is_admin());
create policy "community reactions: read" on public.community_reactions
  for select to authenticated using (true);
create policy "community reports: admin read" on public.community_reports
  for select to authenticated using (public.is_admin());

revoke insert, update, delete on public.community_posts, public.community_comments,
  public.community_reactions, public.community_reports from anon, authenticated;
