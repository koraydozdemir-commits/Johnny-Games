-- Admin Reports section: lets an admin mark a report as dealt with (and reopen it).
-- Only the jg-accounts edge function (service key) touches jg_reports.
alter table public.jg_reports
  add column if not exists resolved_at timestamptz,
  add column if not exists resolved_by text check (resolved_by is null or char_length(resolved_by) <= 40);

create index if not exists jg_reports_open_idx on public.jg_reports (id desc) where resolved_at is null;
