-- Catalog version metadata for client-side preview cache invalidation.
create table if not exists public.catalog_meta (
  id smallint primary key default 1 check (id = 1),
  version bigint not null default 1,
  updated_at timestamptz not null default now(),
  question_count integer not null default 0,
  content_hash text
);

insert into public.catalog_meta (id, version, question_count)
select 1, 1, (select count(*)::integer from public.catalog_questions)
where not exists (select 1 from public.catalog_meta where id = 1);

create or replace function public.bump_catalog_meta()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.catalog_meta
  set
    version = version + 1,
    updated_at = now(),
    question_count = (select count(*)::integer from public.catalog_questions)
  where id = 1;
  return coalesce(new, old);
end;
$$;

drop trigger if exists catalog_questions_bump_meta on public.catalog_questions;
create trigger catalog_questions_bump_meta
  after insert or update or delete on public.catalog_questions
  for each statement
  execute function public.bump_catalog_meta();

alter table public.catalog_meta enable row level security;

drop policy if exists catalog_meta_select_all on public.catalog_meta;
create policy catalog_meta_select_all on public.catalog_meta
  for select using (true);
