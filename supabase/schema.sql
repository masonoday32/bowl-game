-- The Bowl Game: database setup.
-- Paste this whole file into Supabase → SQL Editor → New query, then click Run.

create table if not exists games (
  code text primary key,                 -- 4-letter room code, e.g. "KQWZ"
  host_id text not null,                 -- device id of the host
  settings jsonb not null,               -- names per player, timers, round order
  status text not null default 'lobby',  -- lobby | writing | playing | finished
  created_at timestamptz not null default now()
);

create table if not exists players (
  id text primary key,                   -- device id
  game_code text not null references games(code) on delete cascade,
  name text not null,
  team int,                              -- 1, 2, or null (not assigned yet)
  joined_at timestamptz not null default now()
);

create index if not exists players_game_code_idx on players(game_code);

-- No accounts in this app: anyone with the app can read and write games.
-- Fine for a prototype; tighten before publishing.
alter table games enable row level security;
alter table players enable row level security;
drop policy if exists "open games" on games;
drop policy if exists "open players" on players;
create policy "open games" on games for all using (true) with check (true);
create policy "open players" on players for all using (true) with check (true);

-- Send live updates to the phones.
alter publication supabase_realtime add table games;
alter publication supabase_realtime add table players;
