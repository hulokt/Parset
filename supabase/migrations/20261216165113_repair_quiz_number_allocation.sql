lock table public.quizzes in share row exclusive mode;
lock table public.user_quiz_counters in share row exclusive mode;

insert into public.user_quiz_counters as counters (user_id, last_quiz_number)
select user_id, greatest(coalesce(max(quiz_number), 0), 0)
from public.quizzes
group by user_id
on conflict (user_id) do update
set last_quiz_number = excluded.last_quiz_number, updated_at = now()
where counters.last_quiz_number < excluded.last_quiz_number;

with unnumbered as (
  select id, user_id, row_number() over (partition by user_id order by created_at, id) as position
  from public.quizzes
  where quiz_number is null or quiz_number <= 0
)
update public.quizzes as quiz
set quiz_number = counters.last_quiz_number + unnumbered.position
from unnumbered
join public.user_quiz_counters as counters using (user_id)
where quiz.id = unnumbered.id;

update public.user_quiz_counters as counters
set last_quiz_number = maximum.quiz_number, updated_at = now()
from (
  select user_id, max(quiz_number) as quiz_number
  from public.quizzes
  group by user_id
) as maximum
where counters.user_id = maximum.user_id
  and counters.last_quiz_number < maximum.quiz_number;

create or replace function public.get_next_quiz_number(p_user_id uuid default auth.uid())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := coalesce(p_user_id, auth.uid());
  next_number integer;
begin
  if owner_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if auth.uid() is not null and owner_id is distinct from auth.uid() then
    raise exception 'Cannot allocate quiz number for another user' using errcode = '42501';
  end if;

  insert into public.user_quiz_counters (user_id, last_quiz_number)
  values (owner_id, 0)
  on conflict (user_id) do nothing;

  update public.user_quiz_counters as counters
  set last_quiz_number = greatest(
    counters.last_quiz_number,
    coalesce((select max(quiz_number) from public.quizzes where user_id = owner_id), 0)
  ) + 1,
  updated_at = now()
  where counters.user_id = owner_id
  returning last_quiz_number into next_number;
  return next_number;
end;
$$;

revoke execute on function public.get_next_quiz_number(uuid) from public, anon;
grant execute on function public.get_next_quiz_number(uuid) to authenticated, service_role;

create function public.ensure_positive_quiz_number()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.quiz_number is null or new.quiz_number <= 0 then
    if tg_op = 'UPDATE' and old.quiz_number > 0 then
      new.quiz_number := old.quiz_number;
    else
      new.quiz_number := public.get_next_quiz_number(new.user_id);
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.ensure_positive_quiz_number() from public, anon, authenticated;

create trigger ensure_positive_quiz_number
before insert or update of quiz_number on public.quizzes
for each row execute function public.ensure_positive_quiz_number();
