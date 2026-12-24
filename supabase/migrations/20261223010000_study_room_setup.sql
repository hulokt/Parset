-- Lets a host change what a room will study while everyone is still in the lobby.
-- People can now be invited, join and talk before the questions are settled. Additive: nothing existing changes.
create function public.configure_study_room(p_room uuid, p_mode text, p_topic text, p_questions text[], p_seconds integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); room public.study_rooms; next integer;
begin
  select * into room from public.study_rooms where id = p_room for update;
  if me is null or room.id is null or room.host_id <> me then raise insufficient_privilege; end if;
  if room.status <> 'lobby' then raise exception 'The session has already started' using errcode = '22023'; end if;
  if p_mode is null or p_mode not in ('independent', 'together') then raise exception 'Choose how to study' using errcode = '22023'; end if;
  if coalesce(cardinality(p_questions), 0) not between 1 and 30 or cardinality(p_questions) <> (select count(distinct k.question_id) from private.answer_keys k where k.question_id = any (p_questions)) then
    raise exception 'Some of these questions are not available for study rooms' using errcode = '22023';
  end if;
  update public.study_rooms set mode = p_mode, topic = left(btrim(coalesce(p_topic, '')), 120), question_ids = p_questions,
    seconds = case when p_mode = 'independent' then p_seconds end, version = version + 1, updated_at = now()
    where id = p_room returning version into next;
  perform private.ping_room(p_room, next);
  return public.study_room_state(p_room);
end;
$$;
revoke all on function public.configure_study_room(uuid, text, text, text[], integer) from public, anon;
grant execute on function public.configure_study_room(uuid, text, text, text[], integer) to authenticated;
