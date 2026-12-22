create table public.quiz_question_telemetry (
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  position integer not null check (position >= 0),
  user_id uuid not null references auth.users(id) on delete cascade,
  active_ms bigint not null check (active_ms between 0 and 604800000),
  visits integer not null check (visits between 1 and 10000),
  first_viewed_at timestamptz not null,
  last_viewed_at timestamptz not null,
  primary key (quiz_id, position)
);

alter table public.quiz_question_telemetry enable row level security;
revoke all on public.quiz_question_telemetry from public, anon, authenticated;
grant select on public.quiz_question_telemetry to authenticated;
create policy telemetry_read_owned on public.quiz_question_telemetry for select to authenticated
  using (user_id = (select auth.uid()));

create function public.save_quiz_question_telemetry(session_key text, entries jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  session_id uuid;
begin
  if owner_id is null then raise insufficient_privilege; end if;
  if jsonb_typeof(entries) <> 'array' or jsonb_array_length(entries) > 500 then
    raise exception 'Invalid telemetry batch' using errcode = '22023';
  end if;
  select q.id into session_id from public.quizzes q
    where q.user_id = owner_id and (q.id::text = session_key or q.legacy_quiz_id = session_key)
    order by (q.id::text = session_key) desc limit 1;
  if session_id is null then raise insufficient_privilege; end if;
  insert into public.quiz_question_telemetry (quiz_id, position, user_id, active_ms, visits, first_viewed_at, last_viewed_at)
  select session_id, e.position, owner_id, e.active_ms, e.visits,
    least(e.first_viewed_at, now()), least(e.last_viewed_at, now())
  from jsonb_to_recordset(entries) e("position" int, active_ms bigint, visits int, first_viewed_at timestamptz, last_viewed_at timestamptz)
  where exists (select 1 from public.quiz_questions qq where qq.quiz_id = session_id and qq.user_id = owner_id and qq.position = e.position)
  on conflict (quiz_id,position) do update set
    active_ms = greatest(quiz_question_telemetry.active_ms, excluded.active_ms),
    visits = greatest(quiz_question_telemetry.visits, excluded.visits),
    first_viewed_at = least(quiz_question_telemetry.first_viewed_at, excluded.first_viewed_at),
    last_viewed_at = greatest(quiz_question_telemetry.last_viewed_at, excluded.last_viewed_at);
end;
$$;
revoke all on function public.save_quiz_question_telemetry(text,jsonb) from public, anon;
grant execute on function public.save_quiz_question_telemetry(text,jsonb) to authenticated;

create function public.load_quiz_question_telemetry(session_key text)
returns table("position" integer, active_ms bigint, visits integer, first_viewed_at timestamptz, last_viewed_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select t.position,t.active_ms,t.visits,t.first_viewed_at,t.last_viewed_at
  from public.quiz_question_telemetry t join public.quizzes q on q.id=t.quiz_id and q.user_id=t.user_id
  where t.user_id=(select auth.uid()) and (q.id::text=session_key or q.legacy_quiz_id=session_key);
$$;
revoke all on function public.load_quiz_question_telemetry(text) from public, anon;
grant execute on function public.load_quiz_question_telemetry(text) to authenticated;

create function public.study_performance_rows()
returns table (quiz_id uuid, legacy_id text, "position" integer, question_key text, source text, section text, domain text,
  skill text, difficulty text, outcome text, activity_at timestamptz, completed_at timestamptz, active_seconds numeric,
  session_seconds integer, session_type text, quiz_number integer, session_title text)
language sql stable security invoker set search_path = '' as $$
  select q.id, q.legacy_quiz_id, qq.position,
    coalesce(nullif(qq.question_snapshot->>'questionBankItemId',''), nullif(qq.question_snapshot->>'question_bank_item_id',''), qq.question_id),
    qq.question_source, qq.question_snapshot->>'section', qq.question_snapshot->>'domain',
    coalesce(qq.question_snapshot->>'questionType',qq.question_snapshot->>'questiontype'), qq.question_snapshot->>'difficulty',
    case when a.answer is null then 'unanswered' when a.answer = r.user_answer and r.is_correct is not null then case when r.is_correct then 'correct' else 'incorrect' end
      when a.answer = qq.question_snapshot->>'userAnswer' and qq.question_snapshot->>'isCorrect' in ('true','false') then case when qq.question_snapshot->>'isCorrect' = 'true' then 'correct' else 'incorrect' end
      else 'ungraded' end,
    case when a.answer is not null then coalesce(r.answered_at,q.completed_at,q.updated_at) else coalesce(q.completed_at,q.updated_at) end,
    q.completed_at, coalesce(t.active_ms / 1000.0,r.time_spent_seconds), q.time_spent_seconds,
    coalesce(q.metadata->>'quiz_type','practice'), q.quiz_number, q.metadata->>'quiz_title'
  from public.quizzes q join public.quiz_questions qq on qq.quiz_id=q.id and qq.user_id=q.user_id
  left join lateral (
    select rr.user_answer, rr.is_correct, rr.answered_at, rr.time_spent_seconds
    from public.quiz_responses rr
    where rr.user_id=q.user_id and rr.question_id=qq.question_id and coalesce(rr.metadata->>'draft','false') <> 'true'
      and ((rr.quiz_id=q.id and (rr.quiz_question_id=qq.id or rr.quiz_question_id is null))
        or (rr.quiz_id is null and rr.metadata->>'legacy_quiz_id'=q.legacy_quiz_id
            and (select count(*) from public.quiz_questions x where x.quiz_id=q.id and x.user_id=q.user_id and x.question_id=qq.question_id)=1))
    order by (rr.quiz_id is not null) desc, rr.answered_at desc nulls last, rr.id desc limit 1
  ) r on true
  cross join lateral (select nullif(btrim(coalesce(r.user_answer, q.metadata->'userAnswers'->>qq.question_id, qq.question_snapshot->>'userAnswer')),'') answer) a
  left join public.quiz_question_telemetry t on t.quiz_id=q.id and t.position=qq.position and t.user_id=q.user_id
  where q.user_id=(select auth.uid()) and q.status='completed'
  order by q.id, qq.position;
$$;
revoke all on function public.study_performance_rows() from public, anon;
grant execute on function public.study_performance_rows() to authenticated;

with candidates as (
  select e.id, min(q.id::text)::uuid as quiz_id
  from public.calendar_events e join public.quizzes q on q.user_id=e.user_id and q.legacy_quiz_id=e.metadata->>'legacy_quiz_id'
  where e.event_type='quiz' and e.linked_quiz_id is null
  group by e.id having count(*)=1
)
update public.calendar_events e set linked_quiz_id=c.quiz_id from candidates c where e.id=c.id and e.linked_quiz_id is null;
