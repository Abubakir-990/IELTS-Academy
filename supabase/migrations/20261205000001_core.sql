-- =====================================================================
-- IELTS Academy — 0001 core: enums, helpers, profiles, roles, preferences,
-- subscriptions, new-user bootstrap.
-- =====================================================================


-- ---------- Enums ----------
create type public.app_role as enum ('student', 'admin', 'super_admin');
create type public.exam_track as enum ('academic', 'general');
create type public.skill as enum ('listening', 'reading', 'writing', 'speaking');
create type public.cefr_level as enum ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
create type public.plan_tier as enum ('free', 'pro', 'premium');
create type public.content_status as enum ('draft', 'published', 'archived');

-- ---------- Generic helpers ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Valid IELTS band: 0.0 – 9.0 in half-band steps.
create or replace function public.is_valid_band(b numeric)
returns boolean
language sql
immutable
as $$
  select b is null or (b >= 0 and b <= 9 and (b * 2) = floor(b * 2));
$$;

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  avatar_url text,
  native_language text check (char_length(native_language) <= 60),
  english_level public.cefr_level,
  target_band numeric(2, 1) check (public.is_valid_band(target_band) and (target_band is null or target_band >= 4)),
  exam_track public.exam_track not null default 'academic',
  exam_date date,
  daily_study_minutes integer check (daily_study_minutes between 10 and 480),
  weakest_skill public.skill,
  onboarding_completed boolean not null default false,
  onboarding_step integer not null default 0 check (onboarding_step between 0 and 10),
  -- Gamification: written by the server only (see column grants below).
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_active_date date,
  is_suspended boolean not null default false,
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_created_at_idx on public.profiles (created_at desc);
create index profiles_email_idx on public.profiles (lower(email));
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- Roles ----------
create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create index user_roles_role_idx on public.user_roles (role);

-- Security-definer role checks (avoid recursive RLS on user_roles).
create or replace function public.has_role(_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = auth.uid() and role = _role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role in ('admin', 'super_admin')
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('super_admin');
$$;

-- ---------- Preferences ----------
create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  tutor_language text not null default 'en' check (tutor_language in ('en', 'uz', 'ru')),
  explanation_language text not null default 'en' check (explanation_language in ('en', 'uz')),
  daily_reminder boolean not null default true,
  reminder_time time not null default '19:00',
  notify_achievements boolean not null default true,
  notify_evaluations boolean not null default true,
  notify_study_plan boolean not null default true,
  notify_new_tests boolean not null default true,
  notify_streak boolean not null default true,
  weekly_goal_minutes integer not null default 300 check (weekly_goal_minutes between 30 and 3000),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  updated_at timestamptz not null default now()
);
create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- ---------- Subscriptions (payment provider integration pending) ----------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  plan public.plan_tier not null default 'free',
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'canceled')),
  provider text check (provider in ('manual', 'stripe', 'paddle', 'payme', 'click')),
  provider_customer_id text,
  provider_subscription_id text,
  current_period_end timestamptz,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ---------- New-user bootstrap ----------
-- Metadata comes from the client at sign-up, so every value is validated and
-- coerced here. Roles are NEVER read from metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_band numeric;
  v_track public.exam_track := 'academic';
  v_level public.cefr_level;
  v_date date;
begin
  begin
    v_band := (meta ->> 'target_band')::numeric;
    if not public.is_valid_band(v_band) or v_band < 4 then v_band := null; end if;
  exception when others then v_band := null;
  end;

  if meta ->> 'exam_track' in ('academic', 'general') then
    v_track := (meta ->> 'exam_track')::public.exam_track;
  end if;

  if meta ->> 'english_level' in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2') then
    v_level := (meta ->> 'english_level')::public.cefr_level;
  end if;

  begin
    v_date := (meta ->> 'exam_date')::date;
  exception when others then v_date := null;
  end;

  insert into public.profiles (id, email, full_name, native_language, english_level, target_band, exam_track, exam_date, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(meta ->> 'full_name', meta ->> 'name', ''), 120),
    left(meta ->> 'native_language', 60),
    v_level,
    v_band,
    v_track,
    v_date,
    left(meta ->> 'avatar_url', 500)
  );

  insert into public.user_roles (user_id, role) values (new.id, 'student');
  insert into public.user_preferences (user_id) values (new.id);
  insert into public.subscriptions (user_id, plan) values (new.id, 'free');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profile email in sync when a user changes it.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.subscriptions enable row level security;

create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Column-level protection: students may only edit descriptive fields.
-- XP, streaks, level, suspension and email are server-managed.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, avatar_url, native_language, english_level, target_band, exam_track,
              exam_date, daily_study_minutes, weakest_skill, onboarding_completed, onboarding_step)
  on public.profiles to authenticated;

create policy "roles: read own or admin" on public.user_roles
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
-- No insert/update/delete policies: role changes happen only through the
-- server (service role) after a super-admin check.
revoke insert, update, delete on public.user_roles from anon, authenticated;

create policy "preferences: read own" on public.user_preferences
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "preferences: update own" on public.user_preferences
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, delete on public.user_preferences from anon, authenticated;

create policy "subscriptions: read own or admin" on public.subscriptions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.subscriptions from anon, authenticated;
