-- The parts of the live schema that the new migrations build on. For tests only.
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema realtime;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz default now(), raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table realtime.messages (id bigserial primary key, topic text, event text, payload jsonb, private boolean, extension text default 'broadcast');
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql security definer as
  $$ insert into realtime.messages (topic, event, payload, private) values (topic, event, payload, private) $$;
grant usage on schema auth, realtime, public to anon, authenticated, service_role;
grant select, insert on realtime.messages to authenticated; grant usage on sequence realtime.messages_id_seq to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create table public.admins (
  "user_id" uuid not null,
  "created_at" timestamptz default now()
);
create table public.calendar_events (
  "id" uuid not null default gen_random_uuid(),
  "user_id" uuid not null,
  "legacy_event_id" text,
  "title" text not null,
  "event_type" text not null default 'study'::text,
  "start_at" timestamptz not null,
  "end_at" timestamptz,
  "linked_quiz_id" uuid,
  "metadata" jsonb not null default '{}'::jsonb,
  "created_at" timestamptz not null default now(),
  "updated_at" timestamptz not null default now()
);
create table public.chat_blocked_users (
  "id" uuid not null default gen_random_uuid(),
  "blocker_id" uuid not null,
  "blocked_id" uuid not null,
  "created_at" timestamptz not null default now()
);
create table public.chat_conversation_members (
  "id" uuid not null default gen_random_uuid(),
  "conversation_id" uuid not null,
  "user_id" uuid not null,
  "role" text not null,
  "status" text not null,
  "last_read_at" timestamptz,
  "joined_at" timestamptz,
  "created_at" timestamptz not null default now(),
  "updated_at" timestamptz not null default now()
);
create table public.chat_conversations (
  "id" uuid not null default gen_random_uuid(),
  "type" text not null,
  "name" text,
  "description" text,
  "created_by" uuid not null,
  "owner_id" uuid,
  "max_members" integer not null default 50,
  "allow_member_invites" boolean not null default false,
  "is_archived" boolean not null default false,
  "created_at" timestamptz not null default now(),
  "updated_at" timestamptz not null default now(),
  "avatar_url" text
);
create table public.chat_direct_requests (
  "id" uuid not null default gen_random_uuid(),
  "sender_id" uuid not null,
  "recipient_id" uuid not null,
  "message" text,
  "status" text not null default 'pending'::text,
  "created_at" timestamptz not null default now(),
  "responded_at" timestamptz
);
create table public.chat_group_invites (
  "id" uuid not null default gen_random_uuid(),
  "conversation_id" uuid not null,
  "invited_by" uuid not null,
  "invited_user_id" uuid not null,
  "message" text,
  "status" text not null default 'pending'::text,
  "created_at" timestamptz not null default now(),
  "responded_at" timestamptz,
  "expires_at" timestamptz
);
create table public.chat_message_receipts (
  "message_id" uuid not null,
  "user_id" uuid not null,
  "delivered_at" timestamptz
);
create table public.chat_messages (
  "id" uuid not null default gen_random_uuid(),
  "conversation_id" uuid not null,
  "sender_id" uuid not null,
  "body" text,
  "message_type" text not null default 'text'::text,
  "created_at" timestamptz not null default now(),
  "edited_at" timestamptz,
  "deleted_at" timestamptz,
  "attachments" jsonb not null default '[]'::jsonb
);
create table public.chat_user_settings (
  "user_id" uuid not null,
  "allow_name_search" boolean not null default true,
  "allow_email_search" boolean not null default true,
  "allow_direct_requests" boolean not null default true,
  "mute_notifications" boolean not null default false,
  "show_online_status" boolean not null default true,
  "created_at" timestamptz not null default now(),
  "updated_at" timestamptz not null default now()
);
create table public.profiles (
  "user_id" uuid not null,
  "display_name" text,
  "avatar_url" text,
  "settings" jsonb not null default '{}'::jsonb,
  "created_at" timestamptz not null default now(),
  "updated_at" timestamptz not null default now(),
  "bio" text,
  "last_quiz_delete_at" timestamptz
);
create table public.quiz_questions (
  "id" uuid not null default gen_random_uuid(),
  "quiz_id" uuid not null,
  "user_id" uuid not null,
  "question_id" text not null,
  "question_source" text not null,
  "position" integer not null,
  "question_snapshot" jsonb,
  "created_at" timestamptz not null default now(),
  "catalog_version" integer
);
create table public.quiz_responses (
  "id" bigserial not null,
  "user_id" uuid not null,
  "quiz_id" uuid,
  "quiz_question_id" uuid,
  "question_id" text not null,
  "question_source" text not null,
  "user_answer" text,
  "correct_answer" text,
  "is_correct" boolean,
  "answered_at" timestamptz not null default now(),
  "time_spent_seconds" integer,
  "metadata" jsonb not null default '{}'::jsonb
);
create table public.quizzes (
  "id" uuid not null default gen_random_uuid(),
  "user_id" uuid not null,
  "legacy_quiz_id" text,
  "quiz_number" integer,
  "status" text not null,
  "planned_for" timestamptz,
  "started_at" timestamptz,
  "completed_at" timestamptz,
  "last_saved_at" timestamptz not null default now(),
  "score" integer,
  "total_questions" integer,
  "correct_count" integer,
  "time_spent_seconds" integer,
  "metadata" jsonb not null default '{}'::jsonb,
  "created_at" timestamptz not null default now(),
  "updated_at" timestamptz not null default now(),
  "ai_analysis_json" jsonb,
  "answered_count" integer
);
create table public.user_quiz_counters (
  "user_id" uuid not null,
  "last_quiz_number" integer not null default 0,
  "updated_at" timestamptz not null default now()
);
alter table public.admins add PRIMARY KEY (user_id);
alter table public.profiles add PRIMARY KEY (user_id);
alter table public.quizzes add CHECK ((status = ANY (ARRAY['planned'::text, 'in_progress'::text, 'completed'::text, 'abandoned'::text])));
alter table public.quizzes add PRIMARY KEY (id);
alter table public.chat_blocked_users add CHECK ((blocker_id <> blocked_id));
alter table public.chat_blocked_users add PRIMARY KEY (id);
alter table public.quiz_questions add CHECK ((question_source = ANY (ARRAY['user'::text, 'catalog'::text, 'snapshot'::text, 'unknown'::text])));
alter table public.quiz_questions add PRIMARY KEY (id);
alter table public.quiz_questions add UNIQUE (quiz_id, "position");
alter table public.quiz_responses add CHECK ((question_source = ANY (ARRAY['user'::text, 'catalog'::text, 'snapshot'::text, 'unknown'::text])));
alter table public.quiz_responses add PRIMARY KEY (id);
alter table public.calendar_events add CHECK ((event_type = ANY (ARRAY['study'::text, 'quiz'::text, 'reminder'::text, 'custom'::text])));
alter table public.calendar_events add PRIMARY KEY (id);
alter table public.chat_conversations add CHECK ((type = ANY (ARRAY['direct'::text, 'group'::text])));
alter table public.chat_conversations add PRIMARY KEY (id);
alter table public.chat_conversation_members add CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'member'::text])));
alter table public.chat_conversation_members add CHECK ((status = ANY (ARRAY['active'::text, 'invited'::text, 'left'::text, 'removed'::text])));
alter table public.chat_conversation_members add PRIMARY KEY (id);
alter table public.chat_conversation_members add UNIQUE (conversation_id, user_id);
alter table public.chat_direct_requests add CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'canceled'::text])));
alter table public.chat_direct_requests add CHECK ((sender_id <> recipient_id));
alter table public.chat_direct_requests add PRIMARY KEY (id);
alter table public.chat_group_invites add CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text, 'canceled'::text])));
alter table public.chat_group_invites add PRIMARY KEY (id);
alter table public.chat_messages add PRIMARY KEY (id);
alter table public.chat_blocked_users add UNIQUE (blocker_id, blocked_id);
alter table public.chat_user_settings add PRIMARY KEY (user_id);
alter table public.chat_message_receipts add PRIMARY KEY (message_id, user_id);
alter table public.user_quiz_counters add PRIMARY KEY (user_id);
alter table public.quiz_questions add foreign key (quiz_id) references public.quizzes(id) on delete cascade;
alter table public.quiz_responses add foreign key (quiz_question_id) references public.quiz_questions(id) on delete set null, add foreign key (quiz_id) references public.quizzes(id) on delete cascade;
alter table public.chat_conversation_members add foreign key (conversation_id) references public.chat_conversations(id) on delete cascade;
create function public.chat_is_active_member(p_conversation_id uuid, p_user_id uuid default auth.uid()) returns boolean language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.chat_conversation_members where conversation_id = p_conversation_id and user_id = p_user_id and status = 'active') $$;
create function public.satlog_set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create function public.satlog_try_timestamptz(input text) returns timestamptz language plpgsql as $$ begin return input::timestamptz; exception when others then return null; end $$;

create policy "admins_self_select" on public.admins for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "ce_delete_own" on public.calendar_events for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "ce_insert_own" on public.calendar_events for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "ce_select_own" on public.calendar_events for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "ce_update_own" on public.calendar_events for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "profiles_delete_own" on public.profiles for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "profiles_insert_own" on public.profiles for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "profiles_select_own" on public.profiles for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "chat_group_invites_select_participant" on public.chat_group_invites for SELECT to authenticated using (((invited_user_id = auth.uid()) OR (invited_by = auth.uid())));
create policy "chat_blocked_select_own" on public.chat_blocked_users for SELECT to authenticated using ((blocker_id = auth.uid()));
create policy "chat_blocked_insert_own" on public.chat_blocked_users for INSERT to authenticated with check ((blocker_id = auth.uid()));
create policy "profiles_update_own" on public.profiles for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qq_delete_own" on public.quiz_questions for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qq_insert_own" on public.quiz_questions for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qq_select_own" on public.quiz_questions for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qq_update_own" on public.quiz_questions for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qr_delete_own" on public.quiz_responses for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qr_insert_own" on public.quiz_responses for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qr_select_own" on public.quiz_responses for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "qr_update_own" on public.quiz_responses for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "quizzes_delete_own" on public.quizzes for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "quizzes_insert_own" on public.quizzes for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "quizzes_select_own" on public.quizzes for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "chat_blocked_delete_own" on public.chat_blocked_users for DELETE to authenticated using ((blocker_id = auth.uid()));
create policy "quizzes_update_own" on public.quizzes for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "chat_members_update_own_last_read" on public.chat_conversation_members for UPDATE to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "chat_messages_select_member" on public.chat_messages for SELECT to authenticated using (chat_is_active_member(conversation_id));
create policy "chat_direct_requests_select_participant" on public.chat_direct_requests for SELECT to authenticated using (((sender_id = auth.uid()) OR (recipient_id = auth.uid())));
create policy "chat_conversations_select_member" on public.chat_conversations for SELECT to authenticated using (chat_is_active_member(id));
create policy "chat_conversations_update_owner" on public.chat_conversations for UPDATE to authenticated using ((owner_id = auth.uid())) with check ((owner_id = auth.uid()));
create policy "chat_members_select_same_conversation" on public.chat_conversation_members for SELECT to authenticated using (chat_is_active_member(conversation_id));
create policy "chat_user_settings_select_own" on public.chat_user_settings for SELECT to authenticated using ((user_id = auth.uid()));
create policy "chat_user_settings_insert_own" on public.chat_user_settings for INSERT to authenticated with check ((user_id = auth.uid()));
create policy "chat_user_settings_update_own" on public.chat_user_settings for UPDATE to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "chat_message_receipts_select_member" on public.chat_message_receipts for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM (chat_messages m
     JOIN chat_conversation_members cm ON ((cm.conversation_id = m.conversation_id)))
  WHERE ((m.id = chat_message_receipts.message_id) AND (cm.user_id = auth.uid()) AND (cm.status = 'active'::text)))));
create policy "profiles_select_chat" on public.profiles for SELECT to authenticated using (true);
create policy "user_quiz_counters_select_own" on public.user_quiz_counters for SELECT to authenticated using ((user_id = auth.uid()));
alter table public.admins enable row level security;
alter table public.calendar_events enable row level security;
alter table public.chat_blocked_users enable row level security;
alter table public.chat_conversation_members enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_direct_requests enable row level security;
alter table public.chat_group_invites enable row level security;
alter table public.chat_message_receipts enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_user_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_responses enable row level security;
alter table public.quizzes enable row level security;
alter table public.user_quiz_counters enable row level security;
