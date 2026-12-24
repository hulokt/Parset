-- A private live channel for each study room: who is here, where they are pointing, what they are typing.
-- Additive: no existing table or row changes. Nothing sent on it is stored, and no answer or score travels on it.

-- Joined members only, and never while people are answering alone, so the channel cannot be used to pass answers.
create function public.study_room_channel_open(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.study_room_members m join public.study_rooms r on r.id = m.room_id
    where p_topic = 'room:' || r.id::text and m.user_id = auth.uid() and m.status = 'joined'
      and r.status <> 'closed' and not (r.mode = 'independent' and r.status = 'active'));
$$;
revoke all on function public.study_room_channel_open(text) from public, anon;
grant execute on function public.study_room_channel_open(text) to authenticated;

-- Supabase checks these when a browser joins the channel.
create policy study_room_channel_listen on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and public.study_room_channel_open((select realtime.topic())));
create policy study_room_channel_send on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and public.study_room_channel_open((select realtime.topic())));
