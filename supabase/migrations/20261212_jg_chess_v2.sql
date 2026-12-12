-- Johnny Chess: site accounts, time controls, friend challenges, Johnny Bucks and player counts.
alter table public.chess_players
  add column account_id uuid unique references public.jg_accounts(id) on delete set null;
-- Site usernames can be up to 20 characters.
alter table public.chess_players drop constraint chess_players_name_check;
alter table public.chess_players add constraint chess_players_name_check check (char_length(name) between 3 and 24);

alter table public.chess_games
  add column white_account uuid references public.jg_accounts(id) on delete set null,
  add column invited_id uuid references public.jg_accounts(id) on delete cascade;
create index chess_games_invited on public.chess_games (invited_id) where status = 'waiting';

alter table public.chess_queue
  add column base_ms integer not null default 600000,
  add column inc_ms integer not null default 0;

create table public.chess_rewards (
  game_id uuid primary key references public.chess_games(id) on delete cascade,
  player_id uuid not null references public.chess_players(id) on delete cascade,
  opponent_id uuid not null,
  amount integer not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index chess_rewards_player on public.chess_rewards (player_id, created_at);

create table public.chess_visitors (
  visitor text primary key check (char_length(visitor) between 8 and 64),
  games integer not null default 0,
  first_seen timestamptz not null default now()
);
alter table public.chess_rewards enable row level security;
alter table public.chess_visitors enable row level security;

-- 25 Johnny Bucks for a ranked win of at least 10 moves each.
-- At most 4 paid wins a day, and 2 a day against the same opponent. Days are Irish time.
create function public.chess_reward() returns trigger
language plpgsql set search_path = public as $$
declare winner uuid; loser uuid; since timestamptz; plies integer;
begin
  if not new.rated or new.status <> 'finished' or old.status = 'finished'
     or new.result is null or new.result not in ('1-0','0-1') then return new; end if;
  -- the move count is the full-move number in the final position
  plies := (split_part(new.fen, ' ', 6)::integer - 1) * 2 + case when split_part(new.fen, ' ', 2) = 'b' then 1 else 0 end;
  if plies < 20 then return new; end if;
  winner := case when new.result = '1-0' then new.white_id else new.black_id end;
  loser := case when new.result = '1-0' then new.black_id else new.white_id end;
  since := date_trunc('day', now() at time zone 'Europe/Dublin') at time zone 'Europe/Dublin';
  if (select count(*) from chess_rewards where player_id = winner and created_at >= since) >= 4 then return new; end if;
  if (select count(*) from chess_rewards where player_id = winner and opponent_id = loser and created_at >= since) >= 2 then return new; end if;
  insert into chess_rewards (game_id, player_id, opponent_id, amount) values (new.id, winner, loser, 25)
    on conflict do nothing;
  return new;
end $$;
create trigger chess_reward after update of status on public.chess_games
  for each row execute function public.chess_reward();

-- Counts people who have started a game (one row per browser).
create function public.chess_visit(p_visitor text, p_started boolean) returns json
language plpgsql set search_path = public as $$
begin
  if p_started and char_length(p_visitor) between 8 and 64 then
    insert into chess_visitors (visitor, games) values (p_visitor, 1)
      on conflict (visitor) do update set games = chess_visitors.games + 1;
  end if;
  return (select json_build_object('people', count(*), 'games', coalesce(sum(games), 0)) from chess_visitors);
end $$;

-- Matchmaking per time control. The one-argument version stays for the old server code.
create function public.chess_match(p_player uuid, p_base integer, p_inc integer) returns uuid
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
  insert into chess_queue (player_id, base_ms, inc_ms) values (p_player, p_base, p_inc)
    on conflict (player_id) do update set seen_at = now(), base_ms = p_base, inc_ms = p_inc
    returning * into mine;
  select p.* into opp from chess_queue q join chess_players p on p.id = q.player_id
    where q.player_id <> p_player and q.game_id is null and q.base_ms = p_base and q.inc_ms = p_inc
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
      white_token, black_token, status, base_ms, inc_ms, white_ms, black_ms)
    values (true, w.id, b.id, w.name, b.name, w.rating, b.rating,
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'playing', p_base, p_inc, p_base, p_base)
    returning id into g;
  update chess_queue set game_id = g where player_id = opp.id;
  delete from chess_queue where player_id = p_player;
  return g;
end $$;

revoke all on function public.chess_match(uuid,integer,integer) from public, anon, authenticated;
revoke all on function public.chess_visit(text,boolean) from public, anon, authenticated;
revoke all on function public.chess_reward() from public, anon, authenticated;
grant execute on function public.chess_match(uuid,integer,integer) to service_role;
grant execute on function public.chess_visit(text,boolean) to service_role;
