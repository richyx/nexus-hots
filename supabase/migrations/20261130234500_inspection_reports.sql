-- Replay inspection is private reviewer triage, not a public reputation system.
-- Parser signals remain distinct from human decisions and never create a
-- player-level guilt score or publication record.

create table public.inspection_reports (
  id uuid primary key default gen_random_uuid(),
  evidence_file_id uuid unique references public.evidence_files(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  source_checksum text not null check (source_checksum ~ '^[a-f0-9]{64}$'),
  parser_name text not null,
  parser_version text not null,
  replay_build text not null,
  exact_protocol boolean not null default false,
  status text not null default 'complete'
    check (status in ('queued', 'processing', 'complete', 'failed', 'unsupported')),
  coverage jsonb not null default '{}'::jsonb,
  limitations text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.inspection_players (
  report_id uuid not null references public.inspection_reports(id) on delete cascade,
  replay_identifier text not null,
  observed_player_id uuid references public.observed_players(id) on delete set null,
  display_identifier text not null,
  hero text,
  team text,
  result text check (result in ('win', 'loss', 'unknown')),
  review_priority smallint not null default 0
    check (review_priority between 0 and 100),
  factual_stats jsonb not null default '{}'::jsonb,
  primary key (report_id, replay_identifier)
);

create table public.inspection_signals (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.inspection_reports(id) on delete cascade,
  replay_identifier text not null,
  signal_type text not null
    check (signal_type in ('disconnect', 'typed_toxicity', 'high_death_count')),
  severity text not null check (severity in ('low', 'medium', 'high')),
  confidence text not null check (confidence in ('direct', 'heuristic')),
  event_timestamp_seconds numeric,
  observed_fact text not null,
  interpretation text not null,
  caveat text not null,
  source text not null,
  created_at timestamptz not null default now(),
  foreign key (report_id, replay_identifier)
    references public.inspection_players(report_id, replay_identifier)
    on delete cascade
);

create table public.review_decisions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.inspection_reports(id) on delete cascade,
  replay_identifier text not null,
  reviewer_id uuid not null default auth.uid()
    references public.reviewer_profiles(user_id) on delete restrict,
  outcome text not null
    check (outcome in ('benign', 'concerning', 'inconclusive', 'needs_more_evidence')),
  rationale text not null check (char_length(rationale) between 20 and 2000),
  created_at timestamptz not null default now(),
  unique (report_id, replay_identifier, reviewer_id),
  foreign key (report_id, replay_identifier)
    references public.inspection_players(report_id, replay_identifier)
    on delete cascade
);

create index inspection_reports_match_idx
  on public.inspection_reports(match_id, created_at desc);
create index inspection_signals_report_player_idx
  on public.inspection_signals(report_id, replay_identifier, event_timestamp_seconds);
create index review_decisions_report_player_idx
  on public.review_decisions(report_id, replay_identifier, created_at);

alter table public.inspection_reports enable row level security;
alter table public.inspection_players enable row level security;
alter table public.inspection_signals enable row level security;
alter table public.review_decisions enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.reviewer_profiles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create policy "reviewers read inspection reports"
  on public.inspection_reports for select
  to authenticated using (public.is_reviewer());

create policy "reviewers read inspection players"
  on public.inspection_players for select
  to authenticated using (public.is_reviewer());

create policy "reviewers read inspection signals"
  on public.inspection_signals for select
  to authenticated using (public.is_reviewer());

-- Blind review: reviewers can read their own decision; admins can read all
-- decisions for adjudication after independent reviews are submitted.
create policy "reviewers read own decisions"
  on public.review_decisions for select
  to authenticated
  using (reviewer_id = auth.uid() or public.is_admin());

create policy "reviewers submit own decisions"
  on public.review_decisions for insert
  to authenticated
  with check (
    reviewer_id = auth.uid()
    and public.is_reviewer()
  );

