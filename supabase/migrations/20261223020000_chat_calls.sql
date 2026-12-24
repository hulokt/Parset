-- Calls between people who can already message each other. Additive: no existing table or row changes.
-- Sound and screens go straight between browsers. The database only says who may join, and rings the others.

create table private.call_rings (user_id uuid not null references auth.users(id) on delete cascade, rung_at timestamptz not null default now());
create index call_rings_user on private.call_rings (user_id, rung_at);

create function private.may_call(p_conversation uuid, p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.chat_conversation_members m join public.chat_conversations c on c.id = m.conversation_id
    where c.id = p_conversation and m.user_id = p_user and m.status = 'active' and not c.is_archived
      and not (c.type = 'direct' and exists (select 1 from public.chat_conversation_members o
        where o.conversation_id = c.id and o.user_id <> p_user and (o.status <> 'active' or private.blocked(p_user, o.user_id)))));
$$;

create function public.chat_call_channel_open(p_topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_topic is null or p_topic !~ '^call:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return private.may_call(substr(p_topic, 6)::uuid, auth.uid());
end;
$$;
revoke all on function public.chat_call_channel_open(text) from public, anon;
grant execute on function public.chat_call_channel_open(text) to authenticated;

-- Supabase checks these when a browser joins the channel.
create policy chat_call_channel_listen on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and public.chat_call_channel_open((select realtime.topic())));
create policy chat_call_channel_send on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and public.chat_call_channel_open((select realtime.topic())));

/** Rings the others (ring), stops ringing (cancel), says no (decline), or quiets my other tabs (handled). Returns who is in the chat. */
create function public.signal_chat_call(p_conversation uuid, p_kind text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); chat public.chat_conversations; member record; people jsonb; mine text;
begin
  if me is null or not exists (select 1 from public.chat_conversation_members where conversation_id = p_conversation and user_id = me and status = 'active') then raise insufficient_privilege; end if;
  if p_kind is null or p_kind not in ('ring', 'cancel', 'decline', 'handled') then raise exception 'Unknown call signal' using errcode = '22023'; end if;
  select * into chat from public.chat_conversations where id = p_conversation;
  if not private.may_call(p_conversation, me) then raise exception 'You can''t call this person' using errcode = '22023'; end if;
  if p_kind = 'ring' then
    perform pg_advisory_xact_lock(hashtextextended('call:' || me::text, 0));
    delete from private.call_rings where user_id = me and rung_at < now() - interval '10 minutes';
    if (select count(*) from private.call_rings where user_id = me) >= 12 then raise exception 'That is a lot of calls. Wait a few minutes, then try again' using errcode = '22023'; end if;
    insert into private.call_rings (user_id) values (me);
  end if;
  select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', coalesce('@' || h.handle, nullif(btrim(p.display_name), ''), 'Someone')) order by m.user_id),
         max(coalesce('@' || h.handle, nullif(btrim(p.display_name), ''), 'Someone')) filter (where m.user_id = me)
    into people, mine
    from public.chat_conversation_members m left join public.user_handles h on h.user_id = m.user_id left join public.profiles p on p.user_id = m.user_id
    where m.conversation_id = p_conversation and m.status = 'active' and (m.user_id = me or not private.blocked(me, m.user_id));
  for member in select m.user_id, m.muted from public.chat_conversation_members m
    where m.conversation_id = p_conversation and m.status = 'active' and (m.user_id = me or not private.blocked(me, m.user_id)) loop
    continue when p_kind = 'handled' and member.user_id <> me;
    continue when p_kind in ('ring', 'cancel') and member.user_id = me;
    continue when p_kind = 'ring' and member.muted; -- A muted chat does not ring. Its call can still be joined.
    begin
      perform realtime.send(jsonb_build_object('conversation_id', p_conversation, 'kind', p_kind, 'from', me, 'name', mine, 'group', case when chat.type = 'group' then coalesce(chat.name, 'your group') end), 'call', 'user:' || member.user_id::text, true);
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('type', chat.type, 'title', chat.name, 'people', people);
end;
$$;
revoke all on function public.signal_chat_call(uuid, text) from public, anon;
grant execute on function public.signal_chat_call(uuid, text) to authenticated;
