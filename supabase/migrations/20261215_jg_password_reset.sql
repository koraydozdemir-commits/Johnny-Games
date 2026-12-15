-- Admin password resets for Johnny Games accounts.
-- An admin resets a player's password to a temporary one; this flag makes the player
-- choose a new password the next time they log in. Only the jg-accounts edge function
-- (service key) touches it.

alter table public.jg_accounts
  add column if not exists must_change_password boolean not null default false;
