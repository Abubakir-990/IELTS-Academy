-- =====================================================================
-- IELTS Academy — 0006 analytics functions. Each function only ever reads
-- the calling user's own data (auth.uid()), so they are safe to expose.
-- =====================================================================

create or replace function public.my_learning_summary(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text;
  result jsonb;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_days < 1 or p_days > 366 then raise exception 'invalid range'; end if;
  select coalesce(timezone, 'UTC') into v_tz from public.user_preferences where user_id = v_uid;
  v_tz := coalesce(v_tz, 'UTC');

  select jsonb_build_object(
    'total_minutes', (select coalesce(sum(minutes_spent), 0) from public.progress_records where user_id = v_uid),
    'completed_tests', (select count(*) from public.test_attempts where user_id = v_uid and status = 'submitted'),
    'writing_count', (select count(*) from public.writing_submissions where user_id = v_uid and status <> 'draft'),
    'speaking_count', (select count(*) from public.speaking_sessions where user_id = v_uid and status in ('completed', 'evaluating', 'evaluated')),
    'words_mastered', (select count(*) from public.user_vocabulary where user_id = v_uid and status = 'mastered'),
    'words_learning', (select count(*) from public.user_vocabulary where user_id = v_uid and status in ('learning', 'difficult')),
    'activity', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'minutes', coalesce(m.minutes, 0), 'activities', coalesce(m.activities, 0)) order by d.day), '[]'::jsonb)
      from (
        select (generate_series((now() at time zone v_tz)::date - (p_days - 1), (now() at time zone v_tz)::date, interval '1 day'))::date as day
      ) d
      left join (
        select (recorded_at at time zone v_tz)::date as day, sum(minutes_spent) as minutes, count(*) as activities
        from public.progress_records
        where user_id = v_uid and recorded_at >= now() - make_interval(days => p_days + 1)
        group by 1
      ) m on m.day = d.day
    )
  ) into result;
  return result;
end;
$$;

-- Accuracy by objective question type across the user's submitted attempts.
create or replace function public.my_question_type_accuracy(p_skill public.skill default null)
returns table (skill public.skill, question_type text, total bigint, correct bigint)
language sql
stable
security definer
set search_path = public
as $$
  select s.skill, g.question_type, count(*) as total, count(*) filter (where ua.is_correct) as correct
  from public.user_answers ua
  join public.test_attempts a on a.id = ua.attempt_id
  join public.questions q on q.id = ua.question_id
  join public.question_groups g on g.id = q.group_id
  join public.test_sections s on s.id = q.section_id
  where ua.user_id = auth.uid()
    and a.status = 'submitted'
    and ua.is_correct is not null
    and (p_skill is null or s.skill = p_skill)
  group by s.skill, g.question_type
  order by s.skill, g.question_type;
$$;

-- Monthly activity (minutes and activities) for the past N months.
create or replace function public.my_monthly_activity(p_months integer default 6)
returns table (month date, minutes bigint, activities bigint)
language sql
stable
security definer
set search_path = public
as $$
  with m as (
    select date_trunc('month', generate_series(date_trunc('month', now()) - make_interval(months => greatest(p_months, 1) - 1), date_trunc('month', now()), interval '1 month'))::date as month
  )
  select m.month,
         coalesce(sum(p.minutes_spent), 0)::bigint,
         count(p.id)::bigint
  from m
  left join public.progress_records p
    on p.user_id = auth.uid() and date_trunc('month', p.recorded_at)::date = m.month
  group by m.month
  order by m.month;
$$;

revoke execute on function public.my_learning_summary(integer) from public, anon;
revoke execute on function public.my_question_type_accuracy(public.skill) from public, anon;
revoke execute on function public.my_monthly_activity(integer) from public, anon;
grant execute on function public.my_learning_summary(integer) to authenticated;
grant execute on function public.my_question_type_accuracy(public.skill) to authenticated;
grant execute on function public.my_monthly_activity(integer) to authenticated;
