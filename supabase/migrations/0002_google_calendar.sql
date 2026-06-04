-- AI Co-pilot — Google Calendar OAuth credentials
-- Stores per-user Google OAuth tokens so sync-calendar can create events.
-- Tokens are written by the google-oauth-callback function via the service
-- role and read by sync-calendar (also service role). RLS keeps the rows
-- private to their owner for any direct client access.

-- ---------------------------------------------------------------------------
-- google_credentials: one row per user holding their Google OAuth tokens.
-- ---------------------------------------------------------------------------
create table if not exists public.google_credentials (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  access_token   text,
  refresh_token  text,
  expiry         timestamptz,
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security: a user can only ever see/touch their own credentials.
-- (The service role bypasses RLS, which is how the edge functions write here.)
-- ---------------------------------------------------------------------------
alter table public.google_credentials enable row level security;

create policy "own google creds" on public.google_credentials
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
