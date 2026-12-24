-- Private study rooms. Postgres holds the state: roles, phases, deadlines and grades are decided here, never in a browser.
-- Realtime only says "something changed" on each member's own private channel, so a removed member stops hearing at once.

create table private.answer_keys (
  question_id text primary key,
  section text not null, domain text not null, skill text not null, difficulty text not null,
  accepted text[] not null, is_choice boolean not null
);

create table public.study_rooms (
  id uuid primary key,
  host_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  topic text not null default '' check (length(topic) <= 120),
  mode text not null check (mode in ('independent', 'together')),
  status text not null default 'lobby' check (status in ('lobby', 'active', 'ended', 'closed')),
  question_ids text[] not null check (cardinality(question_ids) between 1 and 30),
  seconds integer check (seconds between 60 and 10800),
  scheduled_for timestamptz,
  position smallint not null default 0,
  revealed boolean not null default false,
  started_at timestamptz, deadline timestamptz, paused_at timestamptz, ended_at timestamptz,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_rooms_host on public.study_rooms (host_id, created_at desc);

create table public.study_room_members (
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('host', 'member')),
  status text not null check (status in ('invited', 'joined', 'declined', 'left', 'removed')),
  ready boolean not null default false,
  share_result boolean not null default false,
  joined_at timestamptz, finished_at timestamptz, last_seen_at timestamptz, result_saved_at timestamptz,
  invited_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index study_room_members_user on public.study_room_members (user_id, status);
create unique index study_room_members_one_host on public.study_room_members (room_id) where role = 'host';

create table public.study_room_answers (
  room_id uuid not null,
  user_id uuid not null,
  position smallint not null,
  answer text not null check (length(answer) between 1 and 24),
  is_correct boolean not null,
  submitted_at timestamptz not null default now(),
  primary key (room_id, user_id, position),
  foreign key (room_id, user_id) references public.study_room_members(room_id, user_id) on delete cascade
);

create table public.study_room_notes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.study_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index study_room_notes_room on public.study_room_notes (room_id, created_at desc);

-- No direct access at all. The functions below are the only way in.
alter table public.study_rooms enable row level security;
alter table public.study_room_members enable row level security;
alter table public.study_room_answers enable row level security;
alter table public.study_room_notes enable row level security;
revoke all on public.study_rooms, public.study_room_members, public.study_room_answers, public.study_room_notes from public, anon, authenticated;

-- Each account may listen to its own channel. There is no insert policy, so browsers cannot send on it.
create policy own_private_channel on realtime.messages for select to authenticated
  using ((select realtime.topic()) = 'user:' || (select auth.uid())::text);

create function private.ping_room(p_room uuid, p_version integer) returns void
language plpgsql security definer set search_path = '' as $$
declare member record;
begin
  for member in select user_id from public.study_room_members where room_id = p_room and status in ('invited', 'joined') loop
    begin
      perform realtime.send(jsonb_build_object('room_id', p_room, 'version', p_version), 'room', 'user:' || member.user_id::text, true);
    exception when others then null; -- The room still works by polling when Realtime is unavailable.
    end;
  end loop;
end;
$$;

create function private.ping_user(p_user uuid, p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('room_id', p_room, 'version', 0), 'room', 'user:' || p_user::text, true);
exception when others then null;
end;
$$;

create function private.number_of(p_text text) returns numeric
language plpgsql immutable set search_path = '' as $$
declare t text := regexp_replace(coalesce(p_text, ''), '[\s,]', '', 'g');
begin
  if t ~ '^-?\d+/\d+$' then
    if split_part(t, '/', 2)::numeric = 0 then return null; end if;
    return split_part(t, '/', 1)::numeric / split_part(t, '/', 2)::numeric;
  elsif t ~ '^-?(\d+\.?\d*|\.\d+)$' then return t::numeric;
  end if;
  return null;
end;
$$;

create function private.grade(p_question text, p_answer text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.answer_keys k, unnest(k.accepted) a
    where k.question_id = p_question and (upper(btrim(p_answer)) = upper(a)
      or (not k.is_choice and abs(private.number_of(p_answer) - private.number_of(a)) < 0.000000001)));
$$;

-- Writes one member's own answers into their own history, once.
create function private.save_room_result(p_room public.study_rooms, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  quiz uuid;
  answered integer; correct integer; finished timestamptz; number integer;
  total integer := cardinality(p_room.question_ids);
begin
  update public.study_room_members set result_saved_at = now()
    where room_id = p_room.id and user_id = p_user and result_saved_at is null returning coalesce(finished_at, p_room.ended_at, now()) into finished;
  if not found then return; end if;
  select count(*), count(*) filter (where is_correct) into answered, correct from public.study_room_answers where room_id = p_room.id and user_id = p_user;
  if answered = 0 then return; end if;
  -- get_next_quiz_number serves only the signed-in account, and a host may be the one ending the room.
  insert into public.user_quiz_counters as c (user_id, last_quiz_number)
  values (p_user, coalesce((select max(quiz_number) from public.quizzes where user_id = p_user), 0) + 1)
  on conflict (user_id) do update set last_quiz_number = greatest(c.last_quiz_number + 1, excluded.last_quiz_number), updated_at = now()
  returning c.last_quiz_number into number;
  insert into public.quizzes (user_id, quiz_number, legacy_quiz_id, status, started_at, completed_at, last_saved_at, score, total_questions, correct_count, answered_count, time_spent_seconds, metadata)
  values (p_user, number, 'room-' || p_room.id, 'completed', p_room.started_at, finished, now(), round(100.0 * correct / total), total, correct, answered,
    greatest(1, extract(epoch from finished - p_room.started_at))::integer,
    jsonb_build_object('quiz_type', 'room_' || p_room.mode, 'quiz_title', p_room.name, 'started_from', 'study_room', 'app_source', 'relational', 'quiz_mode', 'practice',
      'timer_type', case when p_room.seconds is null then 'stopwatch' else 'countdown' end, 'time_limit_seconds', p_room.seconds, 'answered_count', answered,
      'question_ids', to_jsonb(p_room.question_ids), 'checkedQuestions', to_jsonb(p_room.question_ids),
      'userAnswers', (select jsonb_object_agg(p_room.question_ids[a.position + 1], a.answer) from public.study_room_answers a where a.room_id = p_room.id and a.user_id = p_user)))
  returning id into quiz;
  insert into public.quiz_questions (quiz_id, user_id, question_id, question_source, position, question_snapshot)
  select quiz, p_user, q.id, 'catalog', q.n - 1, jsonb_build_object('id', q.id, 'origin', 'catalog', 'section', k.section, 'domain', k.domain, 'questionType', k.skill,
    'difficulty', k.difficulty, 'userAnswer', a.answer, 'isCorrect', a.is_correct, 'hasCheckedAnswer', a.answer is not null)
  from unnest(p_room.question_ids) with ordinality q(id, n) join private.answer_keys k on k.question_id = q.id
  left join public.study_room_answers a on a.room_id = p_room.id and a.user_id = p_user and a.position = q.n - 1;
  insert into public.quiz_responses (user_id, quiz_id, quiz_question_id, question_id, question_source, user_answer, correct_answer, is_correct, answered_at, metadata)
  select p_user, quiz, qq.id, qq.question_id, 'catalog', a.answer, k.accepted[1], a.is_correct, a.submitted_at, jsonb_build_object('app_source', 'relational', 'draft', false, 'room_mode', p_room.mode)
  from public.quiz_questions qq join private.answer_keys k on k.question_id = qq.question_id
  join public.study_room_answers a on a.room_id = p_room.id and a.user_id = p_user and a.position = qq.position where qq.quiz_id = quiz;
end;
$$;

create function private.end_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare room public.study_rooms; member record;
begin
  update public.study_rooms set status = 'ended', ended_at = least(now(), coalesce(deadline, now())), paused_at = null, version = version + 1, updated_at = now()
    where id = p_room and status = 'active' returning * into room;
  if room.id is null then return; end if;
  for member in select user_id from public.study_room_members where room_id = p_room and joined_at is not null loop
    perform private.save_room_result(room, member.user_id);
  end loop;
  perform private.ping_room(p_room, room.version);
end;
$$;

-- Ends a timed room whose deadline has passed, whoever looks at it first.
create function private.settle_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.study_rooms where id = p_room and status = 'active' and paused_at is null and deadline < now()) then
    perform 1 from public.study_rooms where id = p_room for update;
    if exists (select 1 from public.study_rooms where id = p_room and status = 'active' and paused_at is null and deadline < now()) then perform private.end_room(p_room); end if;
  end if;
end;
$$;

create function private.finish_if_done(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.study_room_members where room_id = p_room and status = 'joined' and finished_at is null)
    and exists (select 1 from public.study_room_members where room_id = p_room and joined_at is not null and finished_at is not null) then
    perform private.end_room(p_room);
  end if;
end;
$$;

-- The room as this caller may see it. Answers and correctness appear only when the phase allows.
create function public.study_room_state(p_room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  room public.study_rooms; mine public.study_room_members;
  finished integer; done boolean;
begin
  perform private.settle_room(p_room);
  select * into mine from public.study_room_members where room_id = p_room and user_id = me and status in ('invited', 'joined');
  if me is null or mine.user_id is null then raise insufficient_privilege; end if;
  select * into room from public.study_rooms where id = p_room;
  if mine.status = 'invited' then
    return jsonb_build_object('id', room.id, 'version', room.version, 'my_status', 'invited', 'name', room.name, 'topic', room.topic, 'mode', room.mode, 'status', room.status,
      'questions', cardinality(room.question_ids), 'seconds', room.seconds, 'scheduled_for', room.scheduled_for,
      'host', (select handle from public.user_handles where user_id = room.host_id),
      'people', (select count(*) from public.study_room_members where room_id = p_room and status = 'joined'));
  end if;
  done := room.status = 'ended' or (room.mode = 'independent' and mine.finished_at is not null);
  select count(*) into finished from public.study_room_members where room_id = p_room and joined_at is not null and exists
    (select 1 from public.study_room_answers a where a.room_id = p_room and a.user_id = study_room_members.user_id);
  return jsonb_build_object(
    'id', room.id, 'version', room.version, 'my_status', 'joined', 'name', room.name, 'topic', room.topic, 'mode', room.mode, 'status', room.status,
    'seconds', room.seconds, 'scheduled_for', room.scheduled_for, 'position', room.position, 'revealed', room.revealed,
    'started_at', room.started_at, 'deadline', room.deadline, 'paused_at', room.paused_at, 'ended_at', room.ended_at, 'now', clock_timestamp(),
    'is_host', room.host_id = me, 'me', me, 'questions', cardinality(room.question_ids),
    'question_ids', case when room.status in ('active', 'ended') then case when room.mode = 'together' and room.status = 'active'
      then to_jsonb(room.question_ids[1:room.position + 1]) else to_jsonb(room.question_ids) end else '[]'::jsonb end,
    'host_away', coalesce((select h.last_seen_at < now() - interval '2 minutes' from public.study_room_members h where h.room_id = p_room and h.role = 'host'), true),
    'finished', mine.finished_at is not null, 'share_result', mine.share_result, 'ready', mine.ready,
    'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'handle', h.handle, 'status', m.status, 'role', m.role, 'ready', m.ready,
        'online', m.last_seen_at > now() - interval '70 seconds',
        'answered', case when room.mode = 'independent' then (select count(*) from public.study_room_answers a where a.room_id = p_room and a.user_id = m.user_id)
          else (select count(*) from public.study_room_answers a where a.room_id = p_room and a.user_id = m.user_id and a.position = room.position) end,
        'finished', m.finished_at is not null,
        'correct', case when room.status = 'ended' and (m.share_result or m.user_id = me) then (select count(*) from public.study_room_answers a where a.room_id = p_room and a.user_id = m.user_id and a.is_correct) end)
        order by m.role, m.invited_at, m.user_id), '[]')
      from public.study_room_members m left join public.user_handles h on h.user_id = m.user_id
      where m.room_id = p_room and (m.status = 'joined' or (m.status = 'invited' and room.host_id = me and room.status in ('lobby', 'active')))),
    'answers', (select coalesce(jsonb_object_agg(a.position, jsonb_build_object('answer', a.answer,
        'correct', case when done or (room.mode = 'together' and (a.position < room.position or room.revealed)) then a.is_correct end)), '{}')
      from public.study_room_answers a where a.room_id = p_room and a.user_id = me),
    -- Shown for the question everyone has just revealed. No names.
    'picks', case when room.mode = 'together' and room.status = 'active' and room.revealed then
      (select jsonb_object_agg(x.answer, x.n) from (select a.answer, count(*) n from public.study_room_answers a where a.room_id = p_room and a.position = room.position group by a.answer) x) end,
    -- With two people a total would give away the other person's result.
    'group_correct', case when room.status = 'ended' and finished >= 3 then
      (select jsonb_agg(coalesce(c.n, 0) order by q.i) from generate_series(0, cardinality(room.question_ids) - 1) q(i)
        left join (select a.position, count(*) filter (where a.is_correct) n from public.study_room_answers a where a.room_id = p_room group by a.position) c on c.position = q.i) end,
    'took_part', finished,
    'notes', (select coalesce(jsonb_agg(n.item order by n.created_at), '[]') from (select r.created_at, jsonb_build_object('id', r.id, 'user_id', r.user_id, 'handle', h.handle, 'body', r.body, 'created_at', r.created_at) item
      from public.study_room_notes r left join public.user_handles h on h.user_id = r.user_id
      where r.room_id = p_room and not private.blocked(me, r.user_id) order by r.created_at desc limit 100) n));
end;
$$;

create function public.my_study_rooms() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); late record;
begin
  if me is null then raise insufficient_privilege; end if;
  for late in select r.id from public.study_rooms r join public.study_room_members m on m.room_id = r.id and m.user_id = me
    where r.status = 'active' and r.paused_at is null and r.deadline < now() loop perform private.settle_room(late.id); end loop;
  return (select coalesce(jsonb_agg(x.item order by x.created_at desc), '[]') from (
    select r.created_at, jsonb_build_object('id', r.id, 'name', r.name, 'topic', r.topic, 'mode', r.mode, 'status', r.status, 'my_status', m.status, 'is_host', r.host_id = me,
      'host', (select handle from public.user_handles where user_id = r.host_id), 'questions', cardinality(r.question_ids), 'seconds', r.seconds, 'scheduled_for', r.scheduled_for,
      'created_at', r.created_at, 'ended_at', r.ended_at,
      'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', o.user_id, 'handle', h.handle) order by o.invited_at), '[]') from public.study_room_members o
        left join public.user_handles h on h.user_id = o.user_id where o.room_id = r.id and o.status = 'joined' and m.status = 'joined')) item
    from public.study_rooms r join public.study_room_members m on m.room_id = r.id and m.user_id = me
    where (m.status = 'joined' and r.status <> 'closed') or (m.status = 'invited' and r.status in ('lobby', 'active') and r.created_at > now() - interval '14 days')
    order by r.created_at desc limit 60) x);
end;
$$;

create function private.invite_to_room(p_room uuid, p_host uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or not private.connected(p_host, p_user) then raise exception 'Only your connections can be invited' using errcode = '42501'; end if;
  if (select count(*) from public.study_room_members where room_id = p_room and status in ('invited', 'joined') and user_id <> p_user) >= 6 then
    raise exception 'This room is full' using errcode = '22023';
  end if;
  insert into public.study_room_members (room_id, user_id, status) values (p_room, p_user, 'invited')
    on conflict (room_id, user_id) do update set status = 'invited', invited_at = now(), ready = false where study_room_members.status in ('declined', 'left', 'removed');
end;
$$;

-- p_id comes from the browser, so pressing the button twice makes one room.
create function public.create_study_room(p_id uuid, p_name text, p_topic text, p_mode text, p_questions text[], p_seconds integer, p_invite uuid[], p_scheduled_for timestamptz default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); person uuid;
begin
  if me is null then raise insufficient_privilege; end if;
  if exists (select 1 from public.study_rooms where id = p_id) then return public.study_room_state(p_id); end if;
  if not exists (select 1 from public.user_handles where user_id = me) then raise exception 'Choose a username first' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('rooms:' || me::text, 0));
  if (select count(*) from public.study_rooms where host_id = me and status in ('lobby', 'active') and created_at > now() - interval '7 days') >= 10
    or (select count(*) from public.study_rooms where host_id = me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'You have too many open rooms. Close one first.' using errcode = '22023';
  end if;
  if cardinality(p_questions) not between 1 and 30 or cardinality(p_questions) <> (select count(distinct k.question_id) from private.answer_keys k where k.question_id = any (p_questions)) then
    raise exception 'Some of these questions are not available for study rooms' using errcode = '22023';
  end if;
  if cardinality(coalesce(p_invite, '{}')) > 5 then raise exception 'This room is full' using errcode = '22023'; end if;
  if p_scheduled_for is not null and p_scheduled_for not between now() - interval '5 minutes' and now() + interval '60 days' then raise exception 'Choose a time in the next 60 days' using errcode = '22023'; end if;
  insert into public.study_rooms (id, host_id, name, topic, mode, question_ids, seconds, scheduled_for)
  values (p_id, me, btrim(p_name), btrim(coalesce(p_topic, '')), p_mode, p_questions, case when p_mode = 'independent' then p_seconds end, p_scheduled_for);
  insert into public.study_room_members (room_id, user_id, role, status, joined_at, last_seen_at) values (p_id, me, 'host', 'joined', now(), now());
  foreach person in array coalesce(p_invite, '{}') loop perform private.invite_to_room(p_id, me, person); end loop;
  perform private.ping_room(p_id, 1);
  return public.study_room_state(p_id);
end;
$$;

-- Every change to a room. The row lock puts simultaneous commands in order, and repeated ones have no further effect.
create function public.study_room_command(p_room uuid, p_command text, p_args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  room public.study_rooms; mine public.study_room_members;
  target uuid := nullif(p_args->>'user_id', '')::uuid;
  at integer := nullif(p_args->>'position', '')::integer;
  given text := btrim(coalesce(p_args->>'answer', ''));
  host_only constant text[] := array['start', 'reveal', 'next', 'pause', 'resume', 'end', 'close', 'invite', 'remove', 'transfer'];
begin
  if me is null then raise insufficient_privilege; end if;
  if p_command = 'seen' then
    update public.study_room_members set last_seen_at = now() where room_id = p_room and user_id = me and status = 'joined';
    if not found then raise insufficient_privilege; end if;
    return null;
  end if;
  perform private.settle_room(p_room);
  select * into room from public.study_rooms where id = p_room for update;
  select * into mine from public.study_room_members where room_id = p_room and user_id = me for update;
  if room.id is null or mine.user_id is null or mine.status not in ('invited', 'joined') or (mine.status = 'invited' and p_command not in ('accept', 'decline')) then raise insufficient_privilege; end if;
  if p_command = any (host_only) and room.host_id <> me then raise insufficient_privilege; end if;
  -- A second tap, or a tap on an old screen, must not move the room twice.
  if p_command in ('reveal', 'next') and (at is null or at <> room.position) then return public.study_room_state(p_room); end if;

  if p_command = 'accept' then
    if mine.status = 'invited' then
      if room.status not in ('lobby', 'active') then raise exception 'This room has closed' using errcode = '22023'; end if;
      if mine.invited_at < now() - interval '14 days' then raise exception 'This invitation has expired' using errcode = '22023'; end if;
      if private.blocked(me, room.host_id) then raise insufficient_privilege; end if;
      if not exists (select 1 from public.user_handles where user_id = me) then raise exception 'Choose a username first' using errcode = '22023'; end if;
      update public.study_room_members set status = 'joined', joined_at = now(), last_seen_at = now() where room_id = p_room and user_id = me;
    end if;
  elsif p_command = 'decline' then
    if mine.status = 'invited' then update public.study_room_members set status = 'declined' where room_id = p_room and user_id = me; end if;
    update public.study_rooms set version = version + 1, updated_at = now() where id = p_room returning version into room.version;
    perform private.ping_room(p_room, room.version);
    return null;
  elsif p_command = 'ready' then
    if room.status = 'lobby' then update public.study_room_members set ready = coalesce((p_args->>'on')::boolean, true) where room_id = p_room and user_id = me; end if;
  elsif p_command = 'start' then
    if room.status = 'lobby' then
      if exists (select 1 from public.study_room_members where room_id = p_room and status = 'joined' and user_id <> me and not ready) and not coalesce((p_args->>'anyway')::boolean, false) then
        raise exception 'Not everyone is ready' using errcode = '22023';
      end if;
      update public.study_rooms set status = 'active', started_at = now(), deadline = now() + make_interval(secs => seconds) where id = p_room;
    end if;
  elsif p_command = 'submit' then
    if room.status <> 'active' or room.paused_at is not null then raise exception 'This question is closed' using errcode = '22023'; end if;
    if at is null or at < 0 or at >= cardinality(room.question_ids) or given = '' or length(given) > 24 then raise exception 'Invalid answer' using errcode = '22023'; end if;
    if room.mode = 'together' and (at <> room.position or room.revealed) then raise exception 'This question is closed' using errcode = '22023'; end if;
    if room.mode = 'independent' and mine.finished_at is not null then raise exception 'You have already finished' using errcode = '22023'; end if;
    insert into public.study_room_answers (room_id, user_id, position, answer, is_correct) values (p_room, me, at, given, private.grade(room.question_ids[at + 1], given))
      on conflict (room_id, user_id, position) do update set answer = excluded.answer, is_correct = excluded.is_correct, submitted_at = now() where study_room_answers.answer <> excluded.answer;
  elsif p_command = 'finish' then
    if room.status = 'active' and room.mode = 'independent' and mine.finished_at is null then
      update public.study_room_members set finished_at = now() where room_id = p_room and user_id = me;
      perform private.finish_if_done(p_room);
    end if;
  elsif p_command = 'reveal' then
    if room.status = 'active' and room.mode = 'together' and not room.revealed then
      if exists (select 1 from public.study_room_members m where m.room_id = p_room and m.status = 'joined' and m.last_seen_at > now() - interval '70 seconds'
        and not exists (select 1 from public.study_room_answers a where a.room_id = p_room and a.user_id = m.user_id and a.position = room.position)) and not coalesce((p_args->>'anyway')::boolean, false) then
        raise exception 'Someone is still answering' using errcode = '22023';
      end if;
      update public.study_rooms set revealed = true where id = p_room;
    end if;
  elsif p_command = 'next' then
    if room.status = 'active' and room.mode = 'together' and room.revealed then
      if room.position + 1 >= cardinality(room.question_ids) then perform private.end_room(p_room);
      else update public.study_rooms set position = position + 1, revealed = false where id = p_room; end if;
    end if;
  elsif p_command = 'pause' then
    update public.study_rooms set paused_at = now() where id = p_room and status = 'active' and paused_at is null;
  elsif p_command = 'resume' then
    update public.study_rooms set deadline = deadline + (now() - paused_at), paused_at = null where id = p_room and status = 'active' and paused_at is not null;
  elsif p_command = 'end' then perform private.end_room(p_room);
  elsif p_command = 'close' then
    if room.status = 'lobby' then update public.study_rooms set status = 'closed', ended_at = now() where id = p_room; end if;
  elsif p_command = 'invite' then
    if room.status not in ('lobby', 'active') then raise exception 'This room has closed' using errcode = '22023'; end if;
    perform private.invite_to_room(p_room, me, target);
  elsif p_command = 'remove' then
    if target is null or target = me then raise exception 'Invalid member' using errcode = '22023'; end if;
    update public.study_room_members set status = 'removed', ready = false where room_id = p_room and user_id = target and status in ('invited', 'joined');
    perform private.ping_user(target, p_room);
    if room.status = 'active' then perform private.finish_if_done(p_room); end if;
  elsif p_command in ('transfer', 'claim_host') then
    if p_command = 'claim_host' then
      -- Only once the host has been gone for two minutes.
      if exists (select 1 from public.study_room_members where room_id = p_room and role = 'host' and status = 'joined' and last_seen_at > now() - interval '2 minutes') then
        raise exception 'The host is still here' using errcode = '22023';
      end if;
      target := me;
    end if;
    if not exists (select 1 from public.study_room_members where room_id = p_room and user_id = target and status = 'joined') then raise exception 'Invalid member' using errcode = '22023'; end if;
    update public.study_room_members set role = 'member' where room_id = p_room and role = 'host';
    update public.study_room_members set role = 'host' where room_id = p_room and user_id = target;
    update public.study_rooms set host_id = target where id = p_room;
  elsif p_command = 'leave' then
    if room.status = 'ended' then return null; end if;
    if room.status = 'active' then perform private.save_room_result(room, me); end if;
    update public.study_room_members set status = 'left', ready = false, role = 'member' where room_id = p_room and user_id = me;
    if room.host_id = me then
      select user_id into target from public.study_room_members where room_id = p_room and status = 'joined' order by joined_at, user_id limit 1;
      if target is null then
        if room.status = 'active' then perform private.end_room(p_room); else update public.study_rooms set status = 'closed', ended_at = now() where id = p_room; end if;
      else
        update public.study_room_members set role = 'host' where room_id = p_room and user_id = target;
        update public.study_rooms set host_id = target where id = p_room;
      end if;
    end if;
    if room.status = 'active' then perform private.finish_if_done(p_room); end if;
  elsif p_command = 'share' then
    update public.study_room_members set share_result = coalesce((p_args->>'on')::boolean, false) where room_id = p_room and user_id = me;
  elsif p_command = 'note' then
    -- During private practice a note could give an answer away, so discussion opens in the lobby, together mode, or afterwards.
    if room.mode = 'independent' and room.status = 'active' then raise exception 'Notes open when everyone has finished' using errcode = '22023'; end if;
    if btrim(coalesce(p_args->>'body', '')) = '' or length(p_args->>'body') > 500 then raise exception 'Invalid note' using errcode = '22023'; end if;
    if (select count(*) from public.study_room_notes where room_id = p_room and user_id = me and created_at > now() - interval '1 minute') >= 20 then raise exception 'Wait a moment before sending more' using errcode = '22023'; end if;
    insert into public.study_room_notes (id, room_id, user_id, body) values (coalesce(nullif(p_args->>'id', '')::uuid, gen_random_uuid()), p_room, me, btrim(p_args->>'body')) on conflict (id) do nothing;
  else raise exception 'Unknown command' using errcode = '22023';
  end if;

  update public.study_room_members set last_seen_at = now() where room_id = p_room and user_id = me and status = 'joined';
  update public.study_rooms set version = version + 1, updated_at = now() where id = p_room returning version into room.version;
  perform private.ping_room(p_room, room.version);
  if p_command = 'leave' then return null; end if;
  return public.study_room_state(p_room);
end;
$$;

-- Blocking someone also separates the two people in rooms that either of them hosts, and cancels invitations.
create function private.separate_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
declare hit record;
begin
  for hit in update public.study_room_members m set status = 'removed', ready = false from public.study_rooms r
    where r.id = m.room_id and r.status in ('lobby', 'active') and m.status in ('invited', 'joined')
      and ((r.host_id = new.blocker_id and m.user_id = new.blocked_id) or (r.host_id = new.blocked_id and m.user_id = new.blocker_id))
    returning m.room_id, m.user_id loop
    perform private.ping_user(hit.user_id, hit.room_id);
    update public.study_rooms set version = version + 1 where id = hit.room_id;
  end loop;
  return new;
end;
$$;
create trigger chat_block_separates_rooms after insert on public.chat_blocked_users for each row execute function private.separate_blocked();

create function public.report_abuse(p_context text, p_context_id uuid, p_subject uuid, p_reason text, p_details text default null, p_item uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); proof text;
begin
  if me is null or p_subject = me then raise insufficient_privilege; end if;
  if (select count(*) from public.abuse_reports where reporter_id = me and created_at > now() - interval '1 day') >= 10 then raise exception 'You have sent several reports today. We will read them.' using errcode = '22023'; end if;
  if p_context = 'chat' then
    if (select count(*) from public.chat_conversation_members where conversation_id = p_context_id and user_id in (me, p_subject)) <> 2 then raise insufficient_privilege; end if;
    select left(body, 2000) into proof from public.chat_messages where id = p_item and conversation_id = p_context_id and sender_id = p_subject;
  elsif p_context = 'room' then
    if (select count(*) from public.study_room_members where room_id = p_context_id and user_id in (me, p_subject)) <> 2 then raise insufficient_privilege; end if;
    select body into proof from public.study_room_notes where id = p_item and room_id = p_context_id and user_id = p_subject;
  else raise exception 'Invalid report' using errcode = '22023';
  end if;
  insert into public.abuse_reports (reporter_id, subject_id, context, context_id, reason, details, evidence) values (me, p_subject, p_context, p_context_id, p_reason, left(btrim(p_details), 1000), proof);
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.study_room_state(uuid), public.my_study_rooms(), public.create_study_room(uuid, text, text, text, text[], integer, uuid[], timestamptz),
  public.study_room_command(uuid, text, jsonb), public.report_abuse(text, uuid, uuid, text, text, uuid) from public, anon;
grant execute on function public.study_room_state(uuid), public.my_study_rooms(), public.create_study_room(uuid, text, text, text, text[], integer, uuid[], timestamptz),
  public.study_room_command(uuid, text, jsonb), public.report_abuse(text, uuid, uuid, text, text, uuid) to authenticated;
