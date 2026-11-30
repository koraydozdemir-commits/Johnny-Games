create table public.chess_players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 18),
  name_key text not null unique,
  secret_hash text not null unique,
  rating integer not null default 1200,
  games integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  created_at timestamptz not null default now()
);
create table public.chess_games (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  rated boolean not null default false,
  white_id uuid references public.chess_players(id),
  black_id uuid references public.chess_players(id),
  white_name text not null,
  black_name text,
  white_rating integer,
  black_rating integer,
  white_token text not null,
  black_token text,
  fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  pgn text not null default '',
  status text not null default 'waiting' check (status in ('waiting','playing','finished','aborted')),
  result text check (result in ('1-0','0-1','1/2-1/2')),
  reason text,
  base_ms integer,
  inc_ms integer not null default 0,
  white_ms integer,
  black_ms integer,
  turn_started_at timestamptz not null default now(),
  draw_offer text check (draw_offer in ('white','black')),
  white_delta integer,
  black_delta integer,
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index chess_games_white_active on public.chess_games (white_id) where status = 'playing';
create index chess_games_black_active on public.chess_games (black_id) where status = 'playing';
create index chess_players_rating on public.chess_players (rating desc);
create table public.chess_queue (
  player_id uuid primary key references public.chess_players(id) on delete cascade,
  joined_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  game_id uuid references public.chess_games(id) on delete cascade
);
alter table public.chess_players enable row level security;
alter table public.chess_games enable row level security;
alter table public.chess_queue enable row level security;

-- Pairs the caller with the closest-rated waiting player. The allowed rating
-- gap starts at 100 and widens by 25 for every second the longer wait has lasted.
create function public.chess_match(p_player uuid) returns uuid
language plpgsql set search_path = public as $$
declare me chess_players; mine chess_queue; opp record; w chess_players; b chess_players; g uuid;
begin
  perform pg_advisory_xact_lock(727274);
  select * into me from chess_players where id = p_player;
  if not found then return null; end if;
  delete from chess_queue where seen_at < now() - interval '10 seconds';
  select * into mine from chess_queue where player_id = p_player;
  if mine.game_id is not null then
    delete from chess_queue where player_id = p_player;
    return mine.game_id;
  end if;
  insert into chess_queue (player_id) values (p_player)
    on conflict (player_id) do update set seen_at = now()
    returning * into mine;
  select p.* into opp from chess_queue q join chess_players p on p.id = q.player_id
    where q.player_id <> p_player and q.game_id is null
      and abs(p.rating - me.rating) <= 100 + 25 * extract(epoch from now() - least(q.joined_at, mine.joined_at))
    order by abs(p.rating - me.rating), q.joined_at
    limit 1;
  if not found then return null; end if;
  if random() < 0.5 then
    w := me; select * into b from chess_players where id = opp.id;
  else
    b := me; select * into w from chess_players where id = opp.id;
  end if;
  insert into chess_games (rated, white_id, black_id, white_name, black_name, white_rating, black_rating,
      white_token, black_token, status, base_ms, white_ms, black_ms)
    values (true, w.id, b.id, w.name, b.name, w.rating, b.rating,
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'playing', 600000, 600000, 600000)
    returning id into g;
  update chess_queue set game_id = g where player_id = opp.id;
  delete from chess_queue where player_id = p_player;
  return g;
end $$;

-- Ends a game and applies Elo in one transaction, at most once.
create function public.chess_finish(p_game uuid, p_version integer, p_status text, p_result text, p_reason text,
  p_fen text, p_pgn text, p_white_ms integer, p_black_ms integer) returns boolean
language plpgsql set search_path = public as $$
declare g chess_games; w chess_players; b chess_players; score numeric; expected numeric; dw integer; db integer;
begin
  update chess_games set status = p_status, result = p_result, reason = p_reason, fen = p_fen, pgn = p_pgn,
      white_ms = p_white_ms, black_ms = p_black_ms, draw_offer = null, version = version + 1, updated_at = now()
    where id = p_game and version = p_version and status in ('waiting','playing')
    returning * into g;
  if not found then return false; end if;
  if g.rated and p_status = 'finished' and p_result is not null then
    perform 1 from chess_players where id in (g.white_id, g.black_id) order by id for update;
    select * into w from chess_players where id = g.white_id;
    select * into b from chess_players where id = g.black_id;
    score := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    expected := 1 / (1 + power(10::numeric, (b.rating - w.rating) / 400.0));
    dw := round((case when w.games < 20 then 40 else 20 end) * (score - expected));
    db := round((case when b.games < 20 then 40 else 20 end) * (expected - score));
    dw := greatest(dw, 100 - w.rating); db := greatest(db, 100 - b.rating);
    update chess_players set rating = rating + dw, games = games + 1,
      wins = wins + (score = 1)::int, losses = losses + (score = 0)::int, draws = draws + (score = 0.5)::int
      where id = w.id;
    update chess_players set rating = rating + db, games = games + 1,
      wins = wins + (score = 0)::int, losses = losses + (score = 1)::int, draws = draws + (score = 0.5)::int
      where id = b.id;
    update chess_games set white_delta = dw, black_delta = db where id = p_game;
  end if;
  return true;
end $$;

revoke all on function public.chess_match(uuid) from public, anon, authenticated;
revoke all on function public.chess_finish(uuid,integer,text,text,text,text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.chess_match(uuid) to service_role;
grant execute on function public.chess_finish(uuid,integer,text,text,text,text,text,integer,integer) to service_role;
