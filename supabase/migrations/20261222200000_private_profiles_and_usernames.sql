-- Private by default: nobody can list accounts, and people connect through an exact username or email plus consent.
-- Additive except for three over-broad policies. Existing chats, members and requests are kept.

-- Any signed-in account could read every profile row.
drop policy if exists profiles_select_chat on public.profiles;
-- These let a member rewrite their own role, status or conversation, and an owner rewrite a chat outside the server checks.
-- Every membership write already goes through the chat-api function.
drop policy if exists chat_members_update_own_last_read on public.chat_conversation_members;
drop policy if exists chat_conversations_update_owner on public.chat_conversations;
-- A sender could see that a request was declined. Only the person who receives a request reads it directly now.
drop policy if exists chat_direct_requests_select_participant on public.chat_direct_requests;
create policy chat_direct_requests_select_recipient on public.chat_direct_requests for select to authenticated
  using (recipient_id = (select auth.uid()));

-- Muted chats stay in the list without adding to the unread count.
alter table public.chat_conversation_members add column muted boolean not null default false;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

/* ---------- Usernames ---------- */
create table public.user_handles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z][a-z0-9_]{2,19}$' and handle !~ '__' and handle !~ '_$'),
  changed_at timestamptz not null default now()
);
alter table public.user_handles enable row level security;
revoke all on public.user_handles from public, anon, authenticated;
grant select on public.user_handles to authenticated;
create policy user_handles_read_own on public.user_handles for select to authenticated using (user_id = (select auth.uid()));

-- A dropped username stays unavailable to other people for 90 days, so nobody can pose as its old owner.
create table private.released_handles (
  handle text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  released_at timestamptz not null default now()
);

create function private.reserved_handle(p_handle text) returns boolean
language sql immutable set search_path = '' as $$
  select p_handle = any (array['admin','administrator','support','help','parset','official','staff','team','moderator','mod','system',
    'root','security','billing','teacher','college_board','collegeboard','sat','bluebook','me','you','everyone','here','null','undefined','anonymous','deleted','user','student'])
    or p_handle ~ '^(parset|admin|support|collegeboard|college_board)';
$$;

create function public.claim_handle(p_handle text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  wanted text := lower(regexp_replace(btrim(coalesce(p_handle, '')), '^@', ''));
  mine public.user_handles;
begin
  if me is null then raise insufficient_privilege; end if;
  if wanted !~ '^[a-z][a-z0-9_]{2,19}$' or wanted ~ '__' or wanted ~ '_$' then return jsonb_build_object('error', 'invalid'); end if;
  if private.reserved_handle(wanted) then return jsonb_build_object('error', 'taken'); end if;
  perform pg_advisory_xact_lock(hashtextextended('handle:' || wanted, 0));
  select * into mine from public.user_handles where user_id = me for update;
  if mine.handle = wanted then return jsonb_build_object('handle', wanted); end if;
  if mine.handle is not null and mine.changed_at > now() - interval '14 days' then
    return jsonb_build_object('error', 'cooldown', 'available_at', mine.changed_at + interval '14 days');
  end if;
  if exists (select 1 from public.user_handles where handle = wanted)
    or exists (select 1 from private.released_handles r where r.handle = wanted and r.user_id <> me and r.released_at > now() - interval '90 days') then
    return jsonb_build_object('error', 'taken');
  end if;
  if mine.handle is not null then
    insert into private.released_handles (handle, user_id) values (mine.handle, me)
      on conflict (handle) do update set user_id = excluded.user_id, released_at = now();
  end if;
  insert into public.user_handles (user_id, handle) values (me, wanted)
    on conflict (user_id) do update set handle = excluded.handle, changed_at = now();
  return jsonb_build_object('handle', wanted);
exception when unique_violation then
  return jsonb_build_object('error', 'taken');
end;
$$;

/* ---------- Connections ---------- */
create function private.blocked(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.chat_blocked_users where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

-- Two people are connected while both are active in the same direct chat.
create function private.connected(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select a <> b and not private.blocked(a, b) and exists (
    select 1 from public.chat_conversations c
    join public.chat_conversation_members x on x.conversation_id = c.id and x.user_id = a and x.status = 'active'
    join public.chat_conversation_members y on y.conversation_id = c.id and y.user_id = b and y.status = 'active'
    where c.type = 'direct');
$$;
create function public.chat_connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select private.connected(a, b); $$;

-- What the sender typed, kept apart from whether it reached anyone. The sender's list never shows more than this.
create table public.contact_attempts (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  request_id uuid references public.chat_direct_requests(id) on delete set null,
  network text,
  created_at timestamptz not null default now(),
  canceled_at timestamptz
);
create index contact_attempts_sender on public.contact_attempts (sender_id, created_at desc);
create index contact_attempts_network on public.contact_attempts (network, created_at desc) where network is not null;
create index contact_attempts_request on public.contact_attempts (request_id) where request_id is not null;
alter table public.contact_attempts enable row level security;
revoke all on public.contact_attempts from public, anon, authenticated;

-- Older builds could leave two pending requests between the same people.
update public.chat_direct_requests d set status = 'canceled', responded_at = now()
where status = 'pending' and exists (select 1 from public.chat_direct_requests e
  where e.status = 'pending' and e.sender_id = d.sender_id and e.recipient_id = d.recipient_id and (e.created_at, e.id) > (d.created_at, d.id));
create unique index chat_direct_requests_one_pending on public.chat_direct_requests (sender_id, recipient_id) where status = 'pending';

-- Requests sent before this change keep showing in the sender's list.
insert into public.contact_attempts (sender_id, label, request_id, created_at)
select sender_id, 'Earlier request', id, created_at from public.chat_direct_requests where status = 'pending';

-- Called only by chat-api. "recipient" is for its notification and must never reach the sender.
create function public.request_contact(p_sender uuid, p_target text, p_message text default null, p_network text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target text := lower(btrim(coalesce(p_target, '')));
  by_email boolean;
  shown text;
  found_id uuid;
  request public.chat_direct_requests;
  allowed boolean;
begin
  if not exists (select 1 from public.user_handles where user_id = p_sender) then return jsonb_build_object('error', 'username_required'); end if;
  if length(coalesce(p_message, '')) > 300 then return jsonb_build_object('error', 'message_too_long'); end if;
  by_email := target ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$';
  if not by_email then
    target := regexp_replace(target, '^@', '');
    if target !~ '^[a-z][a-z0-9_]{2,19}$' then return jsonb_build_object('error', 'invalid'); end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('contact:' || p_sender::text, 0));
  if (select count(*) from public.contact_attempts where sender_id = p_sender and created_at > now() - interval '1 hour') >= 10
    or (select count(*) from public.contact_attempts where sender_id = p_sender and created_at > now() - interval '1 day') >= 30
    or (p_network is not null and (select count(*) from public.contact_attempts where network = p_network and created_at > now() - interval '1 hour') >= 40) then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  if by_email then
    shown := left(target, 1) || '•••@' || left(split_part(target, '@', 2), 1) || '•••';
    select u.id into found_id from auth.users u where lower(u.email) = target and u.email_confirmed_at is not null limit 1;
  else
    shown := '@' || target;
    select h.user_id into found_id from public.user_handles h where h.handle = target;
  end if;

  if found_id is not null and found_id <> p_sender then
    select coalesce((select s.allow_direct_requests and case when by_email then s.allow_email_search else s.allow_name_search end
      from public.chat_user_settings s where s.user_id = found_id), true) into allowed;
    if allowed and not private.blocked(p_sender, found_id) and not private.connected(p_sender, found_id)
      and not exists (select 1 from public.chat_direct_requests r where r.sender_id = p_sender and r.recipient_id = found_id
        and (r.status = 'pending' or (r.status = 'declined' and r.responded_at > now() - interval '30 days'))) then
      insert into public.chat_direct_requests (sender_id, recipient_id, message, status)
      values (p_sender, found_id, nullif(btrim(coalesce(p_message, '')), ''), 'pending')
      on conflict do nothing returning * into request;
    end if;
  end if;
  insert into public.contact_attempts (sender_id, label, request_id, network) values (p_sender, shown, request.id, p_network);
  return jsonb_build_object('status', 'sent', 'recipient', request.recipient_id, 'request_id', request.id);
end;
$$;

/* ---------- Reports of abuse ---------- */
create table public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references auth.users(id) on delete set null,
  context text not null check (context in ('chat', 'room')),
  context_id uuid not null,
  reason text not null check (reason in ('harassment', 'unsafe', 'spam', 'impersonation', 'cheating', 'other')),
  details text check (length(details) <= 1000),
  evidence text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution text check (length(resolution) <= 500)
);
create index abuse_reports_open on public.abuse_reports (created_at desc) where resolved_at is null;
alter table public.abuse_reports enable row level security;
revoke all on public.abuse_reports from public, anon, authenticated;
grant select on public.abuse_reports to authenticated;
create policy abuse_reports_admin_read on public.abuse_reports for select to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

create function public.open_abuse_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins where user_id = auth.uid()) then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]') from (
    select r.id, r.context, r.reason, r.details, r.evidence, r.created_at, r.reporter_id, r.subject_id, a.handle as reporter, b.handle as subject
    from public.abuse_reports r left join public.user_handles a on a.user_id = r.reporter_id left join public.user_handles b on b.user_id = r.subject_id
    where r.resolved_at is null order by r.created_at limit 100) x);
end;
$$;

create function public.resolve_abuse_report(p_report uuid, p_resolution text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admins where user_id = auth.uid()) then raise insufficient_privilege; end if;
  update public.abuse_reports set resolved_at = now(), resolved_by = auth.uid(), resolution = left(btrim(p_resolution), 500)
  where id = p_report and resolved_at is null;
end;
$$;

revoke all on function public.claim_handle(text), public.chat_connected(uuid, uuid), public.request_contact(uuid, text, text, text),
  public.open_abuse_reports(), public.resolve_abuse_report(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_handle(text), public.open_abuse_reports(), public.resolve_abuse_report(uuid, text) to authenticated;
grant execute on function public.chat_connected(uuid, uuid), public.request_contact(uuid, text, text, text) to service_role;
grant select, insert, update, delete on public.user_handles, public.contact_attempts, public.abuse_reports to service_role;
