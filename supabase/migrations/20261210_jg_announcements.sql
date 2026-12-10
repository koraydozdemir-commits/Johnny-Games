-- Admin announcements: a pop-up every signed-in player sees once, the next time they open
-- Johnny Games, until the announcement runs out. Only the jg-accounts edge function (service key)
-- touches these tables.

create table if not exists public.jg_announcements (
  id bigint generated always as identity primary key,
  title text not null default '' check (char_length(title) <= 80),
  message text not null check (char_length(message) between 1 and 1000),
  created_by text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz
);
alter table public.jg_announcements enable row level security;
create index if not exists jg_announcements_live_idx on public.jg_announcements (expires_at desc) where ended_at is null;

-- which account has already seen (closed) which announcement, so it never shows again on any device
create table if not exists public.jg_announcement_seen (
  announcement_id bigint not null references public.jg_announcements(id) on delete cascade,
  account_id uuid not null references public.jg_accounts(id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (announcement_id, account_id)
);
alter table public.jg_announcement_seen enable row level security;
