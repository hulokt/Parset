-- Plans that run all the way to the test, full practice tests as dated work, and a username for everyone who signs in.
-- Additive: no existing row is changed or removed.

-- Monday is 0. Null means the student does not want full practice tests.
alter table public.study_preferences add column practice_day smallint default 5 check (practice_day between 0 and 6);

alter table public.study_tasks drop constraint study_tasks_kind_check;
alter table public.study_tasks add constraint study_tasks_kind_check
  check (kind in ('diagnostic', 'targeted', 'breadth', 'review', 'checkpoint', 'light', 'practice_test'));
alter table public.study_tasks drop constraint study_tasks_questions_check;
alter table public.study_tasks add constraint study_tasks_questions_check check (questions between 1 and case when kind = 'practice_test' then 120 else 60 end);

-- As before, with room for a year and a half of days instead of three weeks.
create or replace function public.save_study_plan(p_expected integer, p_today date, p_plan jsonb, p_tasks jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  plan public.study_plans;
begin
  if me is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_tasks) <> 'array' or jsonb_array_length(p_tasks) > 2500 or pg_column_size(p_tasks) > 3000000 then raise exception 'Invalid plan' using errcode = '22023'; end if;
  if p_today is null or p_today not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then
    raise exception 'Invalid day' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('plan:' || me::text, 0));
  select * into plan from public.study_plans where user_id = me and status in ('active', 'paused') for update;
  if coalesce(plan.revision, 0) <> coalesce(p_expected, 0) then return jsonb_build_object('error', 'stale', 'revision', coalesce(plan.revision, 0)); end if;
  if plan.id is null then
    insert into public.study_plans (user_id, engine_version, evidence_key, summary)
    values (me, (p_plan->>'engine_version')::smallint, coalesce(p_plan->>'evidence_key', ''), coalesce(p_plan->'summary', '{}')) returning * into plan;
  else
    update public.study_plans set revision = revision + 1, status = 'active', engine_version = (p_plan->>'engine_version')::smallint,
      evidence_key = coalesce(p_plan->>'evidence_key', ''), summary = coalesce(p_plan->'summary', '{}')
    where id = plan.id returning * into plan;
  end if;
  update public.study_tasks set status = 'missed' where user_id = me and status = 'planned' and day < p_today;
  delete from public.study_tasks where user_id = me and status = 'planned' and not pinned and day >= p_today;
  insert into public.study_tasks (user_id, plan_id, plan_revision, task_key, day, position, kind, title, reason, objective, questions, minutes)
  select me, plan.id, plan.revision, t.task_key, t.day, t.position, t.kind, t.title, t.reason, coalesce(t.objective, '{}'), t.questions, t.minutes
  from jsonb_to_recordset(p_tasks) t(task_key text, day date, position smallint, kind text, title text, reason text, objective jsonb, questions smallint, minutes smallint)
  where t.day between p_today and p_today + 600
  on conflict (user_id, task_key) do nothing;
  return jsonb_build_object('plan_id', plan.id, 'revision', plan.revision);
end;
$$;

-- As before, plus "complete" for a practice test taken in Bluebook, which has no session of its own here.
create or replace function public.update_study_task(p_task uuid, p_action text, p_day date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare task public.study_tasks;
begin
  select * into task from public.study_tasks where id = p_task and user_id = auth.uid() for update;
  if task.id is null then raise insufficient_privilege; end if;
  case p_action
    when 'skip' then if task.status in ('planned', 'missed') then task.status := 'skipped'; end if;
    when 'restore' then if task.status in ('skipped', 'missed') then task.status := 'planned'; end if;
    when 'pin' then task.pinned := true;
    when 'unpin' then task.pinned := false;
    when 'complete' then
      if task.kind <> 'practice_test' then raise exception 'Invalid action' using errcode = '22023'; end if;
      if task.status <> 'done' then task.status := 'done'; task.completed_at := now(); end if;
    when 'move' then
      if p_day is null or p_day not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 600 then raise exception 'Invalid day' using errcode = '22023'; end if;
      if exists (select 1 from public.study_preferences s where s.user_id = auth.uid() and s.sat_date is not null and s.sat_date > (now() at time zone 'utc')::date - 2 and p_day >= s.sat_date) then
        return jsonb_build_object('error', 'after_test');
      end if;
      if task.status in ('planned', 'missed', 'skipped') then task.day := p_day; task.status := 'planned'; task.pinned := true; end if;
    else raise exception 'Invalid action' using errcode = '22023';
  end case;
  update public.study_tasks set status = task.status, pinned = task.pinned, day = task.day, completed_at = task.completed_at where id = task.id;
  return jsonb_build_object('status', task.status, 'day', task.day, 'pinned', task.pinned);
end;
$$;

-- The caller's username, made from their own name plus four digits the first time it is needed. Never built from an email.
create function public.ensure_handle() returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  mine text;
  full_name text;
  base text;
  wanted text;
begin
  if me is null then raise insufficient_privilege; end if;
  select handle into mine from public.user_handles where user_id = me;
  if mine is not null then return mine; end if;
  select coalesce(
      nullif(btrim(concat_ws(' ', u.raw_user_meta_data->>'first_name', u.raw_user_meta_data->>'last_name')), ''),
      nullif(btrim(concat_ws(' ', u.raw_user_meta_data->>'given_name', u.raw_user_meta_data->>'family_name')), ''),
      nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), nullif(btrim(u.raw_user_meta_data->>'name'), ''),
      (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = me limit 1), '')
    into full_name from auth.users u where u.id = me;
  -- Some older profiles were named after the email address, which has to stay private.
  if full_name ~ '@' or lower(full_name) = 'new user' or exists (select 1 from auth.users u where u.id = me and lower(split_part(u.email, '@', 1)) = lower(replace(full_name, ' ', ''))) then full_name := ''; end if;
  -- Accents come apart into a letter and a mark, and the mark is dropped with everything else that is not a letter.
  base := left(regexp_replace(lower(normalize(coalesce(full_name, ''), NFD)), '[^a-z]', '', 'g'), 15);
  if length(base) < 2 or private.reserved_handle(base) then base := 'learner'; end if;
  for attempt in 1..30 loop
    wanted := base || (case when attempt <= 20 then 1000 + floor(random() * 9000)::int else 10000 + floor(random() * 90000)::int end)::text;
    if exists (select 1 from private.released_handles r where r.handle = wanted and r.user_id <> me) then continue; end if;
    begin
      -- Dated back, so the first change of a username nobody chose does not have to wait.
      insert into public.user_handles (user_id, handle, changed_at) values (me, wanted, now() - interval '15 days');
      return wanted;
    exception when unique_violation then
      select handle into mine from public.user_handles where user_id = me;
      if mine is not null then return mine; end if;
    end;
  end loop;
  return null;
end;
$$;
revoke all on function public.ensure_handle() from public, anon;
grant execute on function public.ensure_handle() to authenticated;
