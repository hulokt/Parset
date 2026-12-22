create table public.google_calendar_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  account_label text,
  credentials text not null,
  preferences jsonb not null default '{"selected":[],"destination":null,"busyOnly":false}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.google_calendar_oauth_states (
  digest text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  verifier text not null,
  expires_at timestamptz not null,
  return_origin text not null
);
create index google_calendar_oauth_expiry on public.google_calendar_oauth_states(expires_at);

create table public.google_calendar_event_links (
  event_id uuid primary key references public.calendar_events(id) on delete cascade,
  user_id uuid not null references public.google_calendar_connections(user_id) on delete cascade,
  calendar_id text not null,
  google_event_id text not null,
  etag text,
  synced_at timestamptz not null default now(),
  unique(user_id,calendar_id,google_event_id)
);

alter table public.google_calendar_connections enable row level security;
alter table public.google_calendar_oauth_states enable row level security;
alter table public.google_calendar_event_links enable row level security;
revoke all on public.google_calendar_connections,public.google_calendar_oauth_states,public.google_calendar_event_links from public, anon, authenticated;
grant select,insert,update,delete on public.google_calendar_connections,public.google_calendar_oauth_states,public.google_calendar_event_links to service_role;
