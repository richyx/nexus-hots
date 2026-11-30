-- Allow a failed or expired upload attempt to be retried while still
-- preventing two active authorizations for the same checksum.

alter table public.upload_sessions
  drop constraint if exists upload_sessions_checksum_key;

create unique index if not exists upload_sessions_active_checksum_idx
  on public.upload_sessions(checksum)
  where finalized = false;

