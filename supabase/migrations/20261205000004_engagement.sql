-- =====================================================================
-- IELTS Academy — 0004 engagement: study plans, progress, gamification,
-- notifications, announcements, AI logs/settings, rate limiting, contact.
-- =====================================================================

-- ---------- Study plans ----------
create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'archived')),
  start_date date not null,
  end_date date not null,
  -- Snapshot of inputs used to generate the plan (bands, weaknesses, hours).
  inputs jsonb not null,
  -- [{"week":1,"focus":"...","goals":["..."],"target_minutes":300}]
  weekly_goals jsonb not null default '[]'::jsonb,
  summary text,
  coach_note text,
  generated_by text not null default 'rules' check (generated_by in ('rules', 'ai')),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index study_plans_user_idx on public.study_plans (user_id, created_at desc);
create unique index study_plans_one_active_uidx on public.study_plans (user_id) where status = 'active';

create table public.study_plan_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.study_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_date date not null,
  skill text not null check (skill in ('listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mock')),
  activity_type text not null,
  title text not null,
  description text,
  duration_minutes integer not null check (duration_minutes between 5 and 240),
  href text check (href is null or href like '/dashboard%'),
  status text not null default 'pending' check (status in ('pending', 'completed', 'skipped')),
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index study_plan_tasks_user_date_idx on public.study_plan_tasks (user_id, scheduled_date);
create index study_plan_tasks_plan_idx on public.study_plan_tasks (plan_id);

-- ---------- Progress records (source of truth for analytics) ----------
create table public.progress_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill text not null check (skill in ('listening', 'reading', 'writing', 'speaking', 'overall', 'vocabulary', 'grammar')),
  band numeric(2, 1) check (public.is_valid_band(band)),
  accuracy numeric(5, 2) check (accuracy between 0 and 100),
  source_type text not null check (source_type in ('test_attempt', 'writing', 'speaking', 'diagnostic', 'grammar', 'vocabulary', 'study_task', 'lesson')),
  source_id uuid,
  minutes_spent integer not null default 0 check (minutes_spent between 0 and 600),
  xp_awarded integer not null default 0 check (xp_awarded >= 0),
  recorded_at timestamptz not null default now()
);
create index progress_records_user_time_idx on public.progress_records (user_id, recorded_at desc);
create index progress_records_user_skill_idx on public.progress_records (user_id, skill, recorded_at desc);
create unique index progress_records_source_uidx on public.progress_records (user_id, source_type, source_id, skill)
  where source_id is not null;

-- ---------- Achievements ----------
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_]{3,60}$'),
  title text not null,
  description text not null,
  icon text not null default 'award',
  category text not null default 'milestone' check (category in ('milestone', 'streak', 'skill', 'vocabulary', 'exam')),
  xp_reward integer not null default 0 check (xp_reward between 0 and 5000),
  threshold integer not null default 1 check (threshold >= 1),
  sort_order integer not null default 0
);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

-- ---------- Notifications ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('daily_reminder', 'evaluation_completed', 'study_plan', 'new_test', 'achievement', 'streak', 'announcement', 'system')),
  title text not null check (char_length(title) <= 160),
  body text check (char_length(body) <= 1000),
  href text check (href is null or href like '/%'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 160),
  body text not null check (char_length(body) <= 4000),
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- AI ----------
create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  feature text not null check (feature in ('writing_evaluation', 'speaking_examiner', 'speaking_evaluation', 'speaking_transcription', 'study_plan', 'vocabulary_assistant', 'grammar_tutor', 'personal_tutor')),
  provider text not null default 'gemini',
  model text not null,
  status text not null check (status in ('success', 'error')),
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  latency_ms integer not null default 0,
  attempts smallint not null default 1,
  error_message text,
  created_at timestamptz not null default now()
);
create index ai_usage_logs_time_idx on public.ai_usage_logs (created_at desc);
create index ai_usage_logs_user_feature_idx on public.ai_usage_logs (user_id, feature, created_at desc);

-- Key/value AI configuration managed in the admin panel.
create table public.ai_settings (
  key text primary key check (key in ('model', 'temperature', 'enabled', 'max_output_tokens')),
  value jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Admin-editable system prompt overrides per AI service.
create table public.ai_prompts (
  key text primary key check (key in ('writing_evaluator', 'speaking_examiner', 'speaking_evaluator', 'study_plan_generator', 'vocabulary_assistant', 'grammar_tutor', 'personal_tutor')),
  system_prompt text not null check (char_length(system_prompt) between 20 and 12000),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------- Rate limiting (fixed window, works on serverless) ----------
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);

create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
    set count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into v_count;
  return v_count <= p_limit;
end;
$$;

-- ---------- Contact form ----------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254),
  subject text not null check (char_length(subject) between 1 and 160),
  message text not null check (char_length(message) between 10 and 5000),
  user_id uuid references public.profiles (id) on delete set null,
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Server-side gamification functions ----------
-- XP → level: level n starts at 75 * n * (n - 1) cumulative XP (0, 150, 450, 900, ...).
create or replace function public.level_for_xp(p_xp integer)
returns integer
language sql
immutable
as $$
  select greatest(1, floor((1 + sqrt(1 + 4 * (p_xp::numeric / 75))) / 2)::integer);
$$;

create or replace function public.award_xp(p_user uuid, p_amount integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_xp integer;
begin
  if p_amount < 0 or p_amount > 5000 then
    raise exception 'invalid xp amount';
  end if;
  update public.profiles
     set xp = xp + p_amount,
         level = public.level_for_xp(xp + p_amount)
   where id = p_user
  returning xp into v_xp;
  return v_xp;
end;
$$;

-- Updates the daily streak. p_today is the learner's local date (from the server).
create or replace function public.touch_streak(p_user uuid, p_today date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last date;
  v_streak integer;
begin
  select last_active_date, current_streak into v_last, v_streak from public.profiles where id = p_user for update;
  if v_last = p_today then
    return v_streak;
  elsif v_last = p_today - 1 then
    v_streak := v_streak + 1;
  else
    v_streak := 1;
  end if;
  update public.profiles
     set current_streak = v_streak,
         longest_streak = greatest(longest_streak, v_streak),
         last_active_date = p_today
   where id = p_user;
  return v_streak;
end;
$$;

-- Admin dashboard aggregate (security definer, guarded by is_admin()).
create or replace function public.admin_platform_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'active_users_7d', (select count(distinct user_id) from public.progress_records where recorded_at > now() - interval '7 days'),
    'registrations_30d', (select count(*) from public.profiles where created_at > now() - interval '30 days'),
    'test_attempts', (select count(*) from public.test_attempts where status = 'submitted'),
    'avg_overall_band', (select round(avg(overall_band), 2) from public.test_attempts where overall_band is not null),
    'writing_submissions', (select count(*) from public.writing_submissions where status <> 'draft'),
    'speaking_sessions', (select count(*) from public.speaking_sessions where status <> 'in_progress'),
    'ai_requests_30d', (select count(*) from public.ai_usage_logs where created_at > now() - interval '30 days'),
    'ai_errors_30d', (select count(*) from public.ai_usage_logs where status = 'error' and created_at > now() - interval '30 days'),
    'ai_tokens_30d', (select coalesce(sum(total_tokens), 0) from public.ai_usage_logs where created_at > now() - interval '30 days'),
    'suspended_users', (select count(*) from public.profiles where is_suspended)
  ) into result;
  return result;
end;
$$;

-- ---------- RLS ----------
alter table public.study_plans enable row level security;
alter table public.study_plan_tasks enable row level security;
alter table public.progress_records enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.notifications enable row level security;
alter table public.announcements enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.ai_settings enable row level security;
alter table public.ai_prompts enable row level security;
alter table public.rate_limits enable row level security;
alter table public.contact_messages enable row level security;

create policy "study plans: read own" on public.study_plans
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "study tasks: read own" on public.study_plan_tasks
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "progress: read own" on public.progress_records
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "achievements: read all" on public.achievements
  for select to authenticated using (true);
create policy "achievements: admin write" on public.achievements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "user achievements: read own" on public.user_achievements
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "notifications: read own" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "notifications: mark read own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: delete own" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

create policy "announcements: read published" on public.announcements
  for select to authenticated using (status = 'published' or public.is_admin());
create policy "announcements: admin write" on public.announcements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "ai logs: admin read" on public.ai_usage_logs
  for select to authenticated using (public.is_admin());
create policy "ai settings: admin" on public.ai_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "ai prompts: admin" on public.ai_prompts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "contact: admin read" on public.contact_messages
  for select to authenticated using (public.is_admin());
create policy "contact: admin update" on public.contact_messages
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

revoke insert, update, delete on public.study_plans, public.study_plan_tasks, public.progress_records,
  public.user_achievements, public.ai_usage_logs, public.rate_limits
  from anon, authenticated;
revoke insert, delete on public.notifications from anon, authenticated;
revoke update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke all on public.rate_limits from anon, authenticated;

-- Server-only functions.
revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.award_xp(uuid, integer) from public, anon, authenticated;
revoke execute on function public.touch_streak(uuid, date) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.award_xp(uuid, integer) to service_role;
grant execute on function public.touch_streak(uuid, date) to service_role;
