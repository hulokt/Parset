-- Study preferences, confirmed score reports, plans and dated tasks. Every row belongs to one account.

create table public.study_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sat_date date,
  goal_total smallint check (goal_total between 400 and 1600 and goal_total % 10 = 0),
  goal_reading smallint check (goal_reading between 200 and 800 and goal_reading % 10 = 0),
  goal_math smallint check (goal_math between 200 and 800 and goal_math % 10 = 0),
  -- Monday first. Zero is a rest day.
  day_minutes smallint[] not null default '{30,30,30,30,30,0,0}'
    check (cardinality(day_minutes) = 7 and array_position(day_minutes, null) is null and 0 <= all (day_minutes) and 240 >= all (day_minutes)),
  start_time time,
  time_zone text not null default 'UTC' check (length(time_zone) between 1 and 64),
  focus text not null default 'balanced' check (focus in ('balanced', 'reading', 'math')),
  starting_point text check (starting_point in ('report', 'scores', 'diagnostic', 'history', 'explore')),
  setup_state text not null default 'new' check (setup_state in ('new', 'started', 'done', 'skipped')),
  setup_step smallint not null default 0 check (setup_step between 0 and 9),
  tour jsonb not null default '{}' check (jsonb_typeof(tour) = 'object' and pg_column_size(tour) < 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger study_preferences_updated before update on public.study_preferences for each row execute function public.satlog_set_updated_at();

-- Only values the student confirmed. The PDF is read in the browser and never uploaded.
create table public.score_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('official', 'practice')),
  assessment text not null default 'SAT' check (assessment in ('SAT', 'PSAT/NMSQT', 'PSAT 10', 'PSAT 8/9')),
  test_date date,
  total smallint, reading smallint, math smallint,
  -- { "Algebra": { "band": 5, "source": "parsed" | "manual" } }. A band is an ordinal position from 1 to 7, not a percentage.
  domains jsonb not null default '{}' check (jsonb_typeof(domains) = 'object' and pg_column_size(domains) < 4000),
  entry text not null default 'manual' check (entry in ('manual', 'parsed', 'corrected')),
  parser_version smallint,
  fingerprint text not null check (length(fingerprint) between 8 and 128),
  is_baseline boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, fingerprint),
  check (reading is null or (reading % 10 = 0 and reading between 120 and 800)),
  check (math is null or (math % 10 = 0 and math between 120 and 800)),
  check (total is null or (total % 10 = 0 and total between 240 and 1600)),
  check (assessment <> 'SAT' or ((reading is null or reading >= 200) and (math is null or math >= 200) and (total is null or total >= 400))),
  check (total is null or reading is null or math is null or total = reading + math),
  check (total is not null or reading is not null or math is not null or domains <> '{}')
);
create unique index score_reports_one_baseline on public.score_reports (user_id) where is_baseline;
create index score_reports_owner on public.score_reports (user_id, test_date desc nulls last);

create function private.check_report_domains() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from jsonb_each(new.domains) d where d.key <> all (array['Information and Ideas', 'Craft and Structure', 'Expression of Ideas',
      'Standard English Conventions', 'Algebra', 'Advanced Math', 'Problem Solving and Data Analysis', 'Geometry and Trigonometry'])
    or coalesce(d.value->>'band', '') !~ '^[1-7]$') then
    raise exception 'Invalid domain band' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger score_reports_domains before insert or update on public.score_reports for each row execute function private.check_report_domains();

create function public.set_baseline_report(p_report uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (p_report is not null and not exists (select 1 from public.score_reports where id = p_report and user_id = auth.uid())) then
    raise insufficient_privilege;
  end if;
  update public.score_reports set is_baseline = false where user_id = auth.uid() and is_baseline and id is distinct from p_report;
  update public.score_reports set is_baseline = true where user_id = auth.uid() and id = p_report;
end;
$$;

create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  revision integer not null default 1,
  engine_version smallint not null,
  evidence_key text not null default '',
  -- Rolled-up reasons and counts shown beside the plan, never raw answers.
  summary jsonb not null default '{}' check (jsonb_typeof(summary) = 'object' and pg_column_size(summary) < 16000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index study_plans_one_open on public.study_plans (user_id) where status in ('active', 'paused');
create index study_plans_owner on public.study_plans (user_id, created_at desc);

create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid not null references public.study_plans(id) on delete cascade,
  plan_revision integer not null,
  task_key text not null check (length(task_key) between 1 and 160),
  day date not null,
  position smallint not null default 0,
  kind text not null check (kind in ('diagnostic', 'targeted', 'breadth', 'review', 'checkpoint', 'light')),
  title text not null check (length(title) between 1 and 160),
  reason text not null check (length(reason) between 1 and 400),
  objective jsonb not null default '{}' check (jsonb_typeof(objective) = 'object' and pg_column_size(objective) < 8000),
  questions smallint not null check (questions between 1 and 60),
  minutes smallint not null check (minutes between 1 and 240),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'done', 'skipped', 'missed')),
  pinned boolean not null default false,
  session_key text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, task_key)
);
create unique index study_tasks_session on public.study_tasks (user_id, session_key) where session_key is not null;
create index study_tasks_day on public.study_tasks (user_id, day, position);
create index study_tasks_plan on public.study_tasks (plan_id);
create trigger study_plans_updated before update on public.study_plans for each row execute function public.satlog_set_updated_at();
create trigger study_tasks_updated before update on public.study_tasks for each row execute function public.satlog_set_updated_at();

alter table public.study_preferences enable row level security;
alter table public.score_reports enable row level security;
alter table public.study_plans enable row level security;
alter table public.study_tasks enable row level security;
revoke all on public.study_preferences, public.score_reports, public.study_plans, public.study_tasks from public, anon, authenticated;
grant select, insert, update, delete on public.study_preferences, public.score_reports to authenticated;
grant select on public.study_plans, public.study_tasks to authenticated;
create policy study_preferences_own on public.study_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy score_reports_own on public.score_reports for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy study_plans_own on public.study_plans for select to authenticated using (user_id = (select auth.uid()));
create policy study_tasks_own on public.study_tasks for select to authenticated using (user_id = (select auth.uid()));

-- Saves a new revision in one step. Finished, started, skipped and pinned tasks are never touched.
create function public.save_study_plan(p_expected integer, p_today date, p_plan jsonb, p_tasks jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  plan public.study_plans;
begin
  if me is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_tasks) <> 'array' or jsonb_array_length(p_tasks) > 90 then raise exception 'Invalid plan' using errcode = '22023'; end if;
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
  where t.day between p_today and p_today + 21
  on conflict (user_id, task_key) do nothing;
  return jsonb_build_object('plan_id', plan.id, 'revision', plan.revision);
end;
$$;

create function public.set_study_plan_status(p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if p_status not in ('active', 'paused', 'archived') then raise exception 'Invalid status' using errcode = '22023'; end if;
  update public.study_plans set status = p_status, revision = revision + 1 where user_id = auth.uid() and status in ('active', 'paused');
  if p_status = 'archived' then
    delete from public.study_tasks t using public.study_plans p where t.plan_id = p.id and p.user_id = auth.uid() and p.status = 'archived' and t.status = 'planned';
  end if;
end;
$$;

create function public.update_study_task(p_task uuid, p_action text, p_day date default null) returns jsonb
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
    when 'move' then
      if p_day is null or p_day not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 60 then raise exception 'Invalid day' using errcode = '22023'; end if;
      if exists (select 1 from public.study_preferences s where s.user_id = auth.uid() and s.sat_date is not null and s.sat_date > (now() at time zone 'utc')::date - 2 and p_day >= s.sat_date) then
        return jsonb_build_object('error', 'after_test');
      end if;
      if task.status in ('planned', 'missed', 'skipped') then task.day := p_day; task.status := 'planned'; task.pinned := true; end if;
    else raise exception 'Invalid action' using errcode = '22023';
  end case;
  update public.study_tasks set status = task.status, pinned = task.pinned, day = task.day where id = task.id;
  return jsonb_build_object('status', task.status, 'day', task.day, 'pinned', task.pinned);
end;
$$;

-- The first session to start wins. A second device gets that session back instead of a duplicate.
create function public.start_study_task(p_task uuid, p_session text) returns text
language plpgsql security definer set search_path = '' as $$
declare task public.study_tasks;
begin
  select * into task from public.study_tasks where id = p_task and user_id = auth.uid() for update;
  if task.id is null then raise insufficient_privilege; end if;
  if task.session_key is not null and exists (select 1 from public.quizzes q where q.user_id = auth.uid() and q.legacy_quiz_id = task.session_key) then return task.session_key; end if;
  if not exists (select 1 from public.quizzes q where q.user_id = auth.uid() and q.legacy_quiz_id = p_session) then raise exception 'Session not found' using errcode = '22023'; end if;
  update public.study_tasks set session_key = p_session, status = 'in_progress' where id = task.id;
  return p_session;
end;
$$;

-- A task is done when its own session is completed in the student's records, however often this runs.
create function public.sync_study_tasks() returns integer
language plpgsql security definer set search_path = '' as $$
declare changed integer;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  update public.study_tasks t set status = 'planned', session_key = null
  where t.user_id = auth.uid() and t.status = 'in_progress'
    and not exists (select 1 from public.quizzes q where q.user_id = t.user_id and q.legacy_quiz_id = t.session_key);
  update public.study_tasks t set status = 'done', completed_at = coalesce(q.completed_at, now())
  from public.quizzes q where t.user_id = auth.uid() and t.status = 'in_progress' and q.user_id = t.user_id and q.legacy_quiz_id = t.session_key and q.status = 'completed';
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- Counts practice the student chose themselves toward a matching task. One session can satisfy one task.
create function public.credit_study_task(p_task uuid, p_session text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  task public.study_tasks;
  quiz public.quizzes;
  matching integer;
begin
  select * into task from public.study_tasks where id = p_task and user_id = auth.uid() for update;
  if task.id is null then raise insufficient_privilege; end if;
  select * into quiz from public.quizzes q where q.user_id = auth.uid() and q.legacy_quiz_id = p_session and q.status = 'completed' limit 1;
  if task.status <> 'planned' or quiz.id is null or coalesce(quiz.metadata->>'quiz_type', '') = 'room_together'
    or nullif(task.objective->>'skill', '') is null or exists (select 1 from public.study_tasks where user_id = auth.uid() and session_key = p_session) then return false; end if;
  select count(*) into matching from public.quiz_questions qq join public.quiz_responses r on r.quiz_question_id = qq.id and r.user_answer is not null
    where qq.quiz_id = quiz.id and qq.question_snapshot->>'questionType' = task.objective->>'skill';
  if matching < task.questions then return false; end if;
  update public.study_tasks set status = 'done', session_key = p_session, completed_at = coalesce(quiz.completed_at, now()) where id = task.id;
  return true;
end;
$$;

revoke all on function public.set_baseline_report(uuid), public.save_study_plan(integer, date, jsonb, jsonb), public.set_study_plan_status(text),
  public.update_study_task(uuid, text, date), public.start_study_task(uuid, text), public.sync_study_tasks(), public.credit_study_task(uuid, text) from public, anon;
grant execute on function public.set_baseline_report(uuid), public.save_study_plan(integer, date, jsonb, jsonb), public.set_study_plan_status(text),
  public.update_study_task(uuid, text, date), public.start_study_task(uuid, text), public.sync_study_tasks(), public.credit_study_task(uuid, text) to authenticated;
