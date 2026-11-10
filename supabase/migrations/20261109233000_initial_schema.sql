-- Nexus initial schema
-- Evidence is private by default. Public intake is mediated by server routes
-- using the service role; browsers never receive privileged credentials.

create extension if not exists pgcrypto;

create table public.reviewer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'reviewer' check (role in ('reviewer', 'admin')),
  created_at timestamptz not null default now()
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  public_reference text not null unique,
  created_at timestamptz not null default now(),
  submitter_id uuid references auth.users(id) on delete set null,
  submitter_alias text,
  region text not null check (region in ('NA', 'EU', 'KR', 'Other')),
  incident_categories text[] not null default '{}',
  description text not null,
  observed_facts text not null,
  evidence_basis text not null,
  hypothesis text,
  relevant_timestamps text,
  party_information text,
  status text not null default 'unverified'
    check (status in ('unverified', 'in_review', 'corroborated', 'closed')),
  review_notes text,
  source_ip_hash text,
  constraint submissions_category_values check (
    incident_categories <@ array[
      'afk_non_participation',
      'intentional_feeding',
      'griefing',
      'suspected_boosting',
      'suspected_account_market',
      'suspected_smurf_stacking',
      'suspected_matchmaking_manipulation',
      'suspected_map_hacking',
      'other'
    ]::text[]
  )
);

create table public.observed_players (
  id uuid primary key default gen_random_uuid(),
  normalized_identifier text not null,
  display_identifier text not null,
  region text not null check (region in ('NA', 'EU', 'KR', 'Other')),
  created_at timestamptz not null default now(),
  unique (region, normalized_identifier)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  external_match_id text,
  match_date timestamptz not null,
  date_is_approximate boolean not null default true,
  region text not null check (region in ('NA', 'EU', 'KR', 'Other')),
  map text not null,
  game_mode text not null,
  replay_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index matches_reliable_external_id
  on public.matches(region, external_match_id)
  where external_match_id is not null and external_match_id <> '';

create table public.match_players (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  observed_player_id uuid not null references public.observed_players(id) on delete restrict,
  hero text,
  team smallint check (team in (1, 2)),
  result text check (result in ('win', 'loss', 'unknown')),
  created_at timestamptz not null default now(),
  unique (match_id, observed_player_id)
);

create table public.submission_players (
  submission_id uuid not null references public.submissions(id) on delete cascade,
  observed_player_id uuid not null references public.observed_players(id) on delete restrict,
  relationship_description text,
  primary key (submission_id, observed_player_id)
);

create table public.submission_matches (
  submission_id uuid not null references public.submissions(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete restrict,
  relationship_type text not null default 'reported_incident',
  primary key (submission_id, match_id)
);

create table public.evidence_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  storage_path text,
  external_url text,
  original_filename text not null,
  file_type text not null,
  evidence_kind text not null
    check (evidence_kind in ('replay', 'screenshot', 'video', 'external_url')),
  file_size bigint not null default 0 check (file_size >= 0),
  checksum text,
  description text,
  validation_status text not null default 'pending'
    check (validation_status in ('pending', 'valid', 'invalid', 'duplicate')),
  parser_status text check (parser_status in ('queued', 'processing', 'complete', 'failed', 'unsupported')),
  parser_error text,
  created_at timestamptz not null default now(),
  constraint evidence_source_present check (storage_path is not null or external_url is not null),
  constraint evidence_checksum_shape check (
    checksum is null or checksum ~ '^[a-f0-9]{64}$'
  )
);

create unique index evidence_unique_checksum
  on public.evidence_files(checksum)
  where checksum is not null;

create table public.upload_sessions (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  original_filename text not null,
  detected_mime text not null,
  evidence_kind text not null check (evidence_kind in ('replay', 'screenshot', 'video')),
  file_size bigint not null check (file_size > 0 and file_size <= 52428800),
  checksum text not null unique check (checksum ~ '^[a-f0-9]{64}$'),
  ip_hash text not null,
  expires_at timestamptz not null,
  finalized boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.public_rate_limits (
  key_hash text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0)
);

create index submissions_created_at_idx on public.submissions(created_at desc);
create index submissions_status_idx on public.submissions(status);
create index submissions_region_idx on public.submissions(region);
create index submissions_categories_gin_idx on public.submissions using gin(incident_categories);
create index observed_players_search_idx on public.observed_players(normalized_identifier);
create index matches_date_idx on public.matches(match_date desc);
create index matches_region_idx on public.matches(region);
create index match_players_player_idx on public.match_players(observed_player_id);
create index submission_players_player_idx on public.submission_players(observed_player_id);
create index submission_matches_match_idx on public.submission_matches(match_id);
create index evidence_submission_idx on public.evidence_files(submission_id);
create index evidence_match_idx on public.evidence_files(match_id);
create index evidence_kind_idx on public.evidence_files(evidence_kind);
create index audit_target_idx on public.audit_events(target_type, target_id, created_at desc);
create index upload_sessions_expiry_idx on public.upload_sessions(expires_at)
  where finalized = false;

alter table public.reviewer_profiles enable row level security;
alter table public.submissions enable row level security;
alter table public.observed_players enable row level security;
alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.submission_players enable row level security;
alter table public.submission_matches enable row level security;
alter table public.evidence_files enable row level security;
alter table public.upload_sessions enable row level security;
alter table public.audit_events enable row level security;
alter table public.public_rate_limits enable row level security;

create or replace function public.is_reviewer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.reviewer_profiles
    where user_id = auth.uid()
      and role in ('reviewer', 'admin')
  );
$$;

revoke all on function public.is_reviewer() from public;
grant execute on function public.is_reviewer() to authenticated;

create policy "reviewers can read their profile"
  on public.reviewer_profiles for select
  to authenticated
  using (user_id = auth.uid() or public.is_reviewer());

create policy "reviewers read submissions"
  on public.submissions for select to authenticated using (public.is_reviewer());
create policy "submitters read own submissions"
  on public.submissions for select to authenticated using (submitter_id = auth.uid());
create policy "reviewers update submissions"
  on public.submissions for update to authenticated
  using (public.is_reviewer()) with check (public.is_reviewer());

create policy "reviewers read observed players"
  on public.observed_players for select to authenticated using (public.is_reviewer());
create policy "reviewers read matches"
  on public.matches for select to authenticated using (public.is_reviewer());
create policy "reviewers read match players"
  on public.match_players for select to authenticated using (public.is_reviewer());
create policy "reviewers read submission players"
  on public.submission_players for select to authenticated using (public.is_reviewer());
create policy "reviewers read submission matches"
  on public.submission_matches for select to authenticated using (public.is_reviewer());
create policy "reviewers read evidence metadata"
  on public.evidence_files for select to authenticated using (public.is_reviewer());
create policy "submitters read own evidence metadata"
  on public.evidence_files for select to authenticated using (
    exists (
      select 1 from public.submissions
      where submissions.id = evidence_files.submission_id
        and submissions.submitter_id = auth.uid()
    )
  );
create policy "reviewers read audit events"
  on public.audit_events for select to authenticated using (public.is_reviewer());

-- Storage is private. Server-issued signed upload URLs handle public intake;
-- only reviewers can read objects after upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidence-private',
  'evidence-private',
  false,
  52428800,
  array[
    'application/octet-stream',
    'application/x-stormreplay',
    'image/png',
    'image/jpeg',
    'video/mp4',
    'video/webm'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "reviewers read private evidence"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'evidence-private' and public.is_reviewer());

create or replace function public.consume_public_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.public_rate_limits%rowtype;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    return false;
  end if;

  select * into v_row
  from public.public_rate_limits
  where key_hash = p_key
  for update;

  if not found then
    insert into public.public_rate_limits(key_hash, window_started_at, request_count)
    values (p_key, v_now, 1);
    return true;
  end if;

  if v_row.window_started_at + make_interval(secs => p_window_seconds) <= v_now then
    update public.public_rate_limits
    set window_started_at = v_now, request_count = 1
    where key_hash = p_key;
    return true;
  end if;

  if v_row.request_count >= p_limit then
    return false;
  end if;

  update public.public_rate_limits
  set request_count = request_count + 1
  where key_hash = p_key;
  return true;
end;
$$;

revoke all on function public.consume_public_rate_limit(text, integer, integer) from public;
grant execute on function public.consume_public_rate_limit(text, integer, integer) to service_role;

create or replace function public.finalize_evidence_submission(
  p_payload jsonb,
  p_ip_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_submission_id uuid := gen_random_uuid();
  v_player_id uuid;
  v_match_id uuid;
  v_reference text;
  v_external_match_id text := nullif(trim(p_payload->>'externalMatchId'), '');
  v_region text := p_payload->>'region';
  v_identifier text := trim(p_payload->>'playerIdentifier');
  v_attachment jsonb;
  v_url jsonb;
  v_match_date timestamptz;
  v_categories text[];
begin
  if v_identifier is null or v_identifier = '' then
    raise exception 'Player identifier is required';
  end if;

  select coalesce(array_agg(value), '{}')
  into v_categories
  from jsonb_array_elements_text(p_payload->'categories');

  v_match_date := (
    (p_payload->>'matchDate')::date +
    coalesce(nullif(p_payload->>'approximateTime', '')::time, time '00:00')
  ) at time zone 'UTC';

  insert into public.observed_players(normalized_identifier, display_identifier, region)
  values (lower(v_identifier), v_identifier, v_region)
  on conflict (region, normalized_identifier)
  do update set display_identifier = excluded.display_identifier
  returning id into v_player_id;

  if v_external_match_id is not null then
    select id into v_match_id
    from public.matches
    where region = v_region and external_match_id = v_external_match_id;
  end if;

  if v_match_id is null then
    select ef.match_id into v_match_id
    from public.evidence_files ef
    where ef.match_id is not null
      and ef.checksum in (
        select item->>'checksum'
        from jsonb_array_elements(p_payload->'attachments') item
        where item->>'kind' = 'replay'
      )
    limit 1;
  end if;

  if v_match_id is null then
    insert into public.matches(
      external_match_id,
      match_date,
      date_is_approximate,
      region,
      map,
      game_mode,
      replay_metadata
    )
    values (
      v_external_match_id,
      v_match_date,
      true,
      v_region,
      p_payload->>'map',
      p_payload->>'gameMode',
      jsonb_build_object(
        'reported_heroes', coalesce(p_payload->>'heroes', ''),
        'approximate_time', coalesce(p_payload->>'approximateTime', ''),
        'parser_status', 'queued'
      )
    )
    returning id into v_match_id;
  end if;

  v_reference := 'NX-' || to_char(now(), 'YYMM') || '-' ||
    upper(substr(replace(v_submission_id::text, '-', ''), 1, 8));

  insert into public.submissions(
    id,
    public_reference,
    submitter_id,
    submitter_alias,
    region,
    incident_categories,
    description,
    observed_facts,
    evidence_basis,
    hypothesis,
    relevant_timestamps,
    party_information,
    source_ip_hash
  )
  values (
    v_submission_id,
    v_reference,
    auth.uid(),
    nullif(trim(p_payload->>'submitterAlias'), ''),
    v_region,
    v_categories,
    p_payload->>'description',
    p_payload->>'observedFacts',
    p_payload->>'evidenceDemonstrates',
    nullif(trim(p_payload->>'hypothesis'), ''),
    nullif(trim(p_payload->>'timestamps'), ''),
    nullif(trim(p_payload->>'partyInformation'), ''),
    p_ip_hash
  );

  insert into public.submission_players(
    submission_id,
    observed_player_id,
    relationship_description
  )
  values (v_submission_id, v_player_id, 'Primary observed identifier');

  insert into public.submission_matches(submission_id, match_id, relationship_type)
  values (v_submission_id, v_match_id, 'reported_incident');

  insert into public.match_players(match_id, observed_player_id, hero, result)
  values (
    v_match_id,
    v_player_id,
    nullif(trim(p_payload->>'heroes'), ''),
    'unknown'
  )
  on conflict (match_id, observed_player_id) do nothing;

  for v_attachment in
    select value from jsonb_array_elements(p_payload->'attachments')
  loop
    insert into public.evidence_files(
      submission_id,
      match_id,
      storage_path,
      original_filename,
      file_type,
      evidence_kind,
      file_size,
      checksum,
      validation_status,
      parser_status
    )
    values (
      v_submission_id,
      v_match_id,
      v_attachment->>'storagePath',
      v_attachment->>'originalFilename',
      v_attachment->>'detectedMime',
      v_attachment->>'kind',
      (v_attachment->>'fileSize')::bigint,
      v_attachment->>'checksum',
      'pending',
      case when v_attachment->>'kind' = 'replay' then 'queued' else null end
    );

    update public.upload_sessions
    set finalized = true
    where storage_path = v_attachment->>'storagePath'
      and checksum = v_attachment->>'checksum'
      and finalized = false;
  end loop;

  for v_url in
    select value from jsonb_array_elements(p_payload->'externalUrls')
  loop
    insert into public.evidence_files(
      submission_id,
      match_id,
      external_url,
      original_filename,
      file_type,
      evidence_kind,
      validation_status
    )
    values (
      v_submission_id,
      v_match_id,
      trim(both '"' from v_url::text),
      'External evidence link',
      'text/uri-list',
      'external_url',
      'pending'
    );
  end loop;

  insert into public.audit_events(actor_id, action, target_type, target_id, metadata)
  values (
    auth.uid(),
    'submission.created',
    'submission',
    v_submission_id,
    jsonb_build_object('reference', v_reference, 'source', 'public_intake')
  );

  return jsonb_build_object(
    'submissionId', v_submission_id,
    'reference', v_reference,
    'matchId', v_match_id
  );
end;
$$;

revoke all on function public.finalize_evidence_submission(jsonb, text) from public;
grant execute on function public.finalize_evidence_submission(jsonb, text) to service_role;

