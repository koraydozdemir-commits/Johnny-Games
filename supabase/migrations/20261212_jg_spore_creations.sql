-- Spore creations shared with friends (the online Sporepedia).
-- Only the jg-spore edge function (service key) touches this table; RLS is on with no policies.
create table public.jg_spore_creations (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.jg_accounts(id) on delete cascade,
  entry_key text not null check (char_length(entry_key) between 1 and 120),
  kind text not null check (kind in ('cell','creature','plant','building','vehicle','ship')),
  name text not null check (char_length(name) between 1 and 40),
  diet text,
  data jsonb not null,
  thumb text,
  src_updated bigint not null default 0,
  updated_at timestamptz not null default now(),
  unique (account_id, entry_key)
);
create index jg_spore_creations_recent_idx on public.jg_spore_creations(account_id, updated_at desc);
alter table public.jg_spore_creations enable row level security;
