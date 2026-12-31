create schema if not exists orbit;
revoke all on schema orbit from public, anon, authenticated;
create table orbit.games (
  id text primary key,
  a text not null,
  b text check (a <> b),
  code text unique,
  state jsonb not null,
  v integer not null default 0,
  updated bigint not null,
  finished boolean not null default false
);
alter table orbit.games enable row level security;
revoke all on orbit.games from public, anon, authenticated;
create index by_creator on orbit.games(a, updated desc);
create index by_opponent on orbit.games(b, updated desc) where b is not null;
create index matchmaking on orbit.games(updated) where b is null and code is null;
