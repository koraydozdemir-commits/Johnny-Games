-- Playtime tracking + admin bans for Johnny Games accounts.
-- Only the jg-accounts edge function (service key) touches these.

alter table public.jg_accounts
  add column if not exists play_seconds bigint not null default 0,
  add column if not exists banned_at timestamptz,
  add column if not exists ban_until timestamptz,
  add column if not exists ban_reason text check (ban_reason is null or char_length(ban_reason) <= 300);

create table if not exists public.jg_playtime (
  account_id uuid not null references public.jg_accounts(id) on delete cascade,
  game text not null check (char_length(game) between 1 and 60),
  seconds bigint not null default 0,
  last_played timestamptz not null default now(),
  primary key (account_id, game)
);
alter table public.jg_playtime enable row level security;
create index if not exists jg_playtime_account_idx on public.jg_playtime (account_id, seconds desc);

-- Adds playtime atomically (per game + account total).
create or replace function public.jg_add_playtime(me uuid, g text, secs integer)
returns void language sql security invoker set search_path = public as $$
  insert into jg_playtime (account_id, game, seconds, last_played) values (me, g, secs, now())
  on conflict (account_id, game) do update set seconds = jg_playtime.seconds + excluded.seconds, last_played = now();
  update jg_accounts set play_seconds = play_seconds + secs where id = me;
$$;
revoke all on function public.jg_add_playtime(uuid, text, integer) from public, anon, authenticated;
