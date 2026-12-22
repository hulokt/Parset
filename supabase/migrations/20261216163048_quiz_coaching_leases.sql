create table public.quiz_coaching_attempts (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  started_at timestamptz not null default now(),
  released_at timestamptz
);
create index quiz_coaching_attempts_user_started on public.quiz_coaching_attempts(user_id, started_at);
alter table public.quiz_coaching_attempts enable row level security;
revoke all on public.quiz_coaching_attempts from public, anon, authenticated;

create function public.begin_quiz_coaching(owner_id uuid, session_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare lease uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 27));
  if not exists(select 1 from public.quizzes q where q.id=session_id and q.user_id=owner_id and q.status='completed') then
    return jsonb_build_object('status',404);
  end if;
  delete from public.quiz_coaching_attempts where user_id=owner_id and started_at < now()-interval '1 hour';
  if exists(select 1 from public.quiz_coaching_attempts where user_id=owner_id and quiz_id=session_id and released_at is null and started_at > now()-interval '60 seconds') then
    return jsonb_build_object('status',409);
  end if;
  if (select count(*) from public.quiz_coaching_attempts where user_id=owner_id) >= 8 then return jsonb_build_object('status',429); end if;
  insert into public.quiz_coaching_attempts(user_id,quiz_id) values(owner_id,session_id) returning token into lease;
  return jsonb_build_object('status',200,'token',lease);
end;
$$;

create function public.release_quiz_coaching(lease uuid)
returns void language sql security definer set search_path='' as $$
  update public.quiz_coaching_attempts set released_at=now() where token=lease;
$$;

revoke all on function public.begin_quiz_coaching(uuid,uuid),public.release_quiz_coaching(uuid) from public, anon, authenticated;
grant execute on function public.begin_quiz_coaching(uuid,uuid),public.release_quiz_coaching(uuid) to service_role;

create function public.invalidate_changed_quiz_coaching()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.ai_analysis_json is not null and (old.score is distinct from new.score or old.total_questions is distinct from new.total_questions
    or old.metadata->'userAnswers' is distinct from new.metadata->'userAnswers'
    or old.metadata->'flaggedQuestions' is distinct from new.metadata->'flaggedQuestions'
    or old.metadata->'question_ids' is distinct from new.metadata->'question_ids') then
    new.ai_analysis_json := null;
  end if;
  return new;
end;
$$;
create trigger invalidate_quiz_coaching_on_change before update on public.quizzes
  for each row execute function public.invalidate_changed_quiz_coaching();
