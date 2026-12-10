-- Group chats for Johnny Games (applied to project wnxauvllhjklhpjksvuz on 2026-12-10).
-- Only the jg-accounts edge function (service key) touches these tables; RLS is on with no policies.
create table public.jg_groups (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 40),
  owner uuid not null references public.jg_accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_msg_at timestamptz not null default now()
);
create table public.jg_group_members (
  group_id bigint not null references public.jg_groups(id) on delete cascade,
  account_id uuid not null references public.jg_accounts(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read bigint not null default 0,
  primary key (group_id, account_id)
);
create index jg_group_members_account_idx on public.jg_group_members(account_id);
create table public.jg_group_messages (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.jg_groups(id) on delete cascade,
  sender uuid references public.jg_accounts(id) on delete set null,
  body text not null check (char_length(body) between 1 and 500),
  system boolean not null default false,
  created_at timestamptz not null default now()
);
create index jg_group_messages_group_idx on public.jg_group_messages(group_id, id desc);
alter table public.jg_groups enable row level security;
alter table public.jg_group_members enable row level security;
alter table public.jg_group_messages enable row level security;

alter table public.jg_reports add column group_message_id bigint references public.jg_group_messages(id) on delete set null;

create or replace function public.jg_group_unread(me uuid)
returns table(group_id bigint, n bigint)
language sql stable security invoker set search_path = public as $$
  select m.group_id, count(g.id)
  from jg_group_members m
  join jg_group_messages g on g.group_id = m.group_id and g.id > m.last_read
    and g.sender is distinct from me and not g.system
  where m.account_id = me
  group by m.group_id
$$;
revoke all on function public.jg_group_unread(uuid) from public, anon, authenticated;
grant execute on function public.jg_group_unread(uuid) to service_role;
