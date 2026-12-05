-- =====================================================================
-- IELTS Academy — 0008 admin: audit log and atomic section editing.
-- =====================================================================

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) between 3 and 80),
  target_type text not null check (char_length(target_type) between 2 and 40),
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_log_time_idx on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;
create policy "audit: admin read" on public.admin_audit_log
  for select to authenticated using (public.is_admin());
-- Written only by the server (service role) after authorisation checks.
revoke insert, update, delete on public.admin_audit_log from anon, authenticated;

-- Replaces a section's passages, question groups, questions, options and
-- answer keys in one transaction. Content shape (validated in the app first):
-- {
--   "title": text, "instructions": text, "duration_minutes": int|null,
--   "passages": [{"title","subtitle","body"}],
--   "groups": [{"type","instructions","context":{},"passage":int,
--               "options":[[key,text]],
--               "questions":[{"n":int,"prompt":text,"options":[[key,text]],
--                             "answer":[text],"explanation":text}]}]
-- }
-- Refuses when the test already has attempts, so student history is never
-- deleted by a structural edit.
create or replace function public.admin_replace_section_content(p_section uuid, p_content jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_test uuid;
  v_group jsonb;
  v_question jsonb;
  v_option jsonb;
  v_passage jsonb;
  v_group_id uuid;
  v_question_id uuid;
  v_passage_ids uuid[] := '{}';
  v_gi integer := 0;
  v_pi integer := 0;
  v_oi integer;
  v_count integer := 0;
  v_passage_idx integer;
begin
  if not public.is_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  select test_id into v_test from public.test_sections where id = p_section;
  if v_test is null then raise exception 'section not found'; end if;
  if exists (select 1 from public.test_attempts where test_id = v_test) then
    raise exception 'test has attempts';
  end if;

  update public.test_sections
     set title = coalesce(p_content->>'title', title),
         instructions = p_content->>'instructions',
         duration_minutes = nullif(p_content->>'duration_minutes', '')::integer
   where id = p_section;

  delete from public.question_groups where section_id = p_section;
  delete from public.reading_passages where section_id = p_section;

  for v_passage in select * from jsonb_array_elements(coalesce(p_content->'passages', '[]'::jsonb)) loop
    v_pi := v_pi + 1;
    insert into public.reading_passages (section_id, passage_order, title, subtitle, body, word_count)
    values (p_section, v_pi, v_passage->>'title', nullif(v_passage->>'subtitle', ''), v_passage->>'body',
            coalesce(array_length(regexp_split_to_array(trim(v_passage->>'body'), '\s+'), 1), 0))
    returning id into v_question_id;
    v_passage_ids := v_passage_ids || v_question_id;
  end loop;

  for v_group in select * from jsonb_array_elements(coalesce(p_content->'groups', '[]'::jsonb)) loop
    v_gi := v_gi + 1;
    v_passage_idx := coalesce((v_group->>'passage')::integer, 0) + 1;
    insert into public.question_groups (section_id, passage_id, group_order, question_type, instructions, context)
    values (p_section,
            case when array_length(v_passage_ids, 1) is null then null else v_passage_ids[v_passage_idx] end,
            v_gi, v_group->>'type', v_group->>'instructions', coalesce(v_group->'context', '{}'::jsonb))
    returning id into v_group_id;

    v_oi := 0;
    for v_option in select * from jsonb_array_elements(coalesce(v_group->'options', '[]'::jsonb)) loop
      insert into public.question_options (group_id, option_key, content, option_order)
      values (v_group_id, v_option->>0, v_option->>1, v_oi);
      v_oi := v_oi + 1;
    end loop;

    for v_question in select * from jsonb_array_elements(coalesce(v_group->'questions', '[]'::jsonb)) loop
      insert into public.questions (group_id, section_id, question_number, prompt)
      values (v_group_id, p_section, (v_question->>'n')::integer, coalesce(v_question->>'prompt', ''))
      returning id into v_question_id;
      v_oi := 0;
      for v_option in select * from jsonb_array_elements(coalesce(v_question->'options', '[]'::jsonb)) loop
        insert into public.question_options (question_id, option_key, content, option_order)
        values (v_question_id, v_option->>0, v_option->>1, v_oi);
        v_oi := v_oi + 1;
      end loop;
      insert into public.question_answers (question_id, answers, explanation)
      values (v_question_id,
              array(select jsonb_array_elements_text(v_question->'answer')),
              nullif(v_question->>'explanation', ''));
      v_count := v_count + 1;
    end loop;
  end loop;

  update public.mock_tests set updated_at = now() where id = v_test;
  return v_count;
end;
$$;

revoke execute on function public.admin_replace_section_content(uuid, jsonb) from public, anon;
grant execute on function public.admin_replace_section_content(uuid, jsonb) to authenticated, service_role;
