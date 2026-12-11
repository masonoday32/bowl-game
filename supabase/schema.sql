-- The Bowl Game: database setup.
-- Paste this whole file into Supabase → SQL Editor → New query, then click Run.
-- Safe to run again whenever this file changes: it only adds what's missing.

create table if not exists games (
  code text primary key,                 -- 4-letter room code, e.g. "KQWZ"
  host_id text not null,                 -- device id of the host
  settings jsonb not null,               -- names per player, timers, round order
  status text not null default 'lobby',  -- lobby | writing | playing | finished
  created_at timestamptz not null default now()
);
alter table games add column if not exists state jsonb;                         -- live play: round, turn, bowl, scores
alter table games add column if not exists version int not null default 0;      -- bumps on every play update

create table if not exists players (
  id text primary key,                   -- device id
  game_code text not null references games(code) on delete cascade,
  name text not null,
  team int,                              -- 1, 2, or null (not assigned yet)
  joined_at timestamptz not null default now()
);
alter table players add column if not exists category text;                          -- assigned when writing starts
alter table players add column if not exists submitted boolean not null default false; -- finished writing names

create index if not exists players_game_code_idx on players(game_code);

-- The names in the bowl.
create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  game_code text not null references games(code) on delete cascade,
  player_id text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists entries_game_code_idx on entries(game_code);

-- No accounts in this app: anyone with the app can read and write games.
-- Fine for a prototype; tighten before publishing.
alter table games enable row level security;
alter table players enable row level security;
alter table entries enable row level security;
drop policy if exists "open games" on games;
drop policy if exists "open players" on players;
drop policy if exists "open entries" on entries;
create policy "open games" on games for all using (true) with check (true);
create policy "open players" on players for all using (true) with check (true);
create policy "open entries" on entries for all using (true) with check (true);

-- Send live updates to the phones.
do $$
declare t text;
begin
  foreach t in array array['games', 'players', 'entries'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
