# Database Schema

## Source of truth

This document describes the implemented migrations:

`supabase/migrations/20261109233000_initial_schema.sql`

`supabase/migrations/20261130234500_inspection_reports.sql`

`supabase/migrations/20261130235500_intake_hardening.sql`

Together they enable `pgcrypto`, create the evidence repository and private replay-inspection records, enable RLS, create a private Storage bucket and reviewer read policy, and define reviewer authorization helpers.

Application-level validation in TypeScript is stricter in some places than the database. For example, the API requires at least one category and narrative length minimums, while the database category constraint only limits allowed values. The database should remain the final integrity boundary for invariants that must hold outside this application.

## Relationship overview

- An Auth user may have one `reviewer_profiles` row.
- A `submission` can link to multiple `observed_players` and `matches`.
- A `match` can link to multiple observed players and submissions.
- An `evidence_file` belongs to one submission and may link to one match.
- An `upload_session` authorizes one expected private object before finalization.
- An `audit_event` records an action against a UUID target.
- A `public_rate_limits` row stores one fixed-window counter.
- An `inspection_report` records parser provenance and analysis coverage for one replay.
- An `inspection_player` stores factual per-match context, never a durable reputation score.
- An `inspection_signal` separates an observed fact from a heuristic interpretation and caveat.
- A `review_decision` records one blind reviewer assessment for one report/player pair.

No table establishes a real-world identity. `observed_players` stores displayed game identifiers only.

## Tables

### `public.reviewer_profiles`

Authorization records layered on top of `auth.users`.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `user_id` | `uuid` | Primary key | References `auth.users(id)`; cascades on user deletion |
| `display_name` | `text` | Nullable | Internal reviewer label |
| `role` | `text` | `reviewer` | Check: `reviewer` or `admin` |
| `created_at` | `timestamptz` | `now()` | Creation time |

The current policies treat `reviewer` and `admin` equivalently. There is no separate admin capability in the application.

### `public.submissions`

One contributor-supplied structured record. A submission is not a match, evidence file, finding, or unique contributor.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; generated | `gen_random_uuid()` |
| `public_reference` | `text` | Required; unique | Human-facing `NX-...` reference |
| `created_at` | `timestamptz` | `now()` | Submission timestamp |
| `submitter_id` | `uuid` | Nullable | References `auth.users(id)`; set null on user deletion |
| `submitter_alias` | `text` | Nullable | Optional private alias |
| `region` | `text` | Required | Check: `NA`, `EU`, `KR`, or `Other` |
| `incident_categories` | `text[]` | Empty array | Must be a subset of the nine allowed category keys |
| `description` | `text` | Required | Incident summary |
| `observed_facts` | `text` | Required | Direct observations |
| `evidence_basis` | `text` | Required | What the evidence demonstrates |
| `hypothesis` | `text` | Nullable | Contributor interpretation |
| `relevant_timestamps` | `text` | Nullable | Submitted timestamp notes |
| `party_information` | `text` | Nullable | Submitted party/team context |
| `status` | `text` | `unverified` | Check: `unverified`, `in_review`, `corroborated`, or `closed` |
| `review_notes` | `text` | Nullable | Internal notes; no dedicated UI is implemented |
| `source_ip_hash` | `text` | Nullable | Salted hash supplied by the intake route |

Allowed category keys:

- `afk_non_participation`
- `intentional_feeding`
- `griefing`
- `suspected_boosting`
- `suspected_account_market`
- `suspected_smurf_stacking`
- `suspected_matchmaking_manipulation`
- `suspected_map_hacking`
- `other`

The public API uses a service-role client to call the finalization RPC, so `auth.uid()` is normally null in that path. As implemented, public API submissions therefore have `submitter_id = null` even if the browser separately has a user session.

### `public.observed_players`

An exact displayed identifier normalized for lookup, not an identity-resolved person.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; generated | `gen_random_uuid()` |
| `normalized_identifier` | `text` | Required | Finalization stores `lower(trim(identifier))` |
| `display_identifier` | `text` | Required | Most recently submitted display spelling |
| `region` | `text` | Required | Check: `NA`, `EU`, `KR`, or `Other` |
| `created_at` | `timestamptz` | `now()` | Creation time |

Unique constraint: `(region, normalized_identifier)`.

The schema does not fuzzy-match names, merge across regions, or connect an identifier to a real-world person.

### `public.matches`

A deduplication unit for one reported game.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; generated | `gen_random_uuid()` |
| `external_match_id` | `text` | Nullable | Reliable external ID when supplied |
| `match_date` | `timestamptz` | Required | Intake combines submitted date/time in UTC |
| `date_is_approximate` | `boolean` | `true` | Current RPC always inserts `true` |
| `region` | `text` | Required | Check: `NA`, `EU`, `KR`, or `Other` |
| `map` | `text` | Required | Submitted map |
| `game_mode` | `text` | Required | Submitted mode |
| `replay_metadata` | `jsonb` | `{}` | Submitted/derived metadata and parser state |
| `created_at` | `timestamptz` | `now()` | Creation time |

A partial unique index enforces `(region, external_match_id)` only when the external ID is non-null and non-empty.

### `public.match_players`

Observed identifiers associated with a match.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; generated | `gen_random_uuid()` |
| `match_id` | `uuid` | Required | References `matches`; cascades on match deletion |
| `observed_player_id` | `uuid` | Required | References `observed_players`; deletion restricted |
| `hero` | `text` | Nullable | Submitted or derived hero |
| `team` | `smallint` | Nullable | Check: `1` or `2` |
| `result` | `text` | Nullable | Check: `win`, `loss`, or `unknown` |
| `created_at` | `timestamptz` | `now()` | Creation time |

Unique constraint: `(match_id, observed_player_id)`.

The finalization RPC inserts the submitted `heroes` text into `hero`, sets no team, and sets `result = unknown`. The field can therefore contain free-form context rather than a single normalized hero name.

### `public.submission_players`

Many-to-many link from submissions to observed identifiers.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `submission_id` | `uuid` | Composite primary key | References `submissions`; cascades on deletion |
| `observed_player_id` | `uuid` | Composite primary key | References `observed_players`; deletion restricted |
| `relationship_description` | `text` | Nullable | RPC uses `Primary observed identifier` |

Primary key: `(submission_id, observed_player_id)`.

### `public.submission_matches`

Many-to-many link from submissions to matches.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `submission_id` | `uuid` | Composite primary key | References `submissions`; cascades on deletion |
| `match_id` | `uuid` | Composite primary key | References `matches`; deletion restricted |
| `relationship_type` | `text` | `reported_incident` | Free text; seed also uses `corroborates_same_match` |

Primary key: `(submission_id, match_id)`.

### `public.evidence_files`

Metadata for an uploaded object or external URL. The table does not contain object bytes.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; generated | `gen_random_uuid()` |
| `submission_id` | `uuid` | Required | References `submissions`; cascades on deletion |
| `match_id` | `uuid` | Nullable | References `matches`; set null on match deletion |
| `storage_path` | `text` | Nullable | Private Storage object path |
| `external_url` | `text` | Nullable | Remote evidence URL |
| `original_filename` | `text` | Required | Submitted filename or `External evidence link` |
| `file_type` | `text` | Required | Detected MIME or `text/uri-list` |
| `evidence_kind` | `text` | Required | Check: `replay`, `screenshot`, `video`, or `external_url` |
| `file_size` | `bigint` | `0` | Must be non-negative |
| `checksum` | `text` | Nullable | If present, 64 lowercase hexadecimal characters |
| `description` | `text` | Nullable | Evidence description; current RPC does not copy attachment descriptions |
| `validation_status` | `text` | `pending` | Check: `pending`, `valid`, `invalid`, or `duplicate` |
| `parser_status` | `text` | Nullable | Check: `queued`, `processing`, `complete`, `failed`, or `unsupported` |
| `parser_error` | `text` | Nullable | Parser failure detail |
| `created_at` | `timestamptz` | `now()` | Creation time |

Constraints:

- At least one of `storage_path` or `external_url` must be present.
- A non-null checksum must match `^[a-f0-9]{64}$`.
- A partial unique index makes every non-null checksum globally unique.

The constraint permits both a Storage path and external URL on one row, although the current RPC inserts one source type at a time.

### `public.upload_sessions`

Short-lived server-created authorization records used to bind a signed upload to its final manifest.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; generated | `gen_random_uuid()` |
| `storage_path` | `text` | Required; unique | Randomized private path |
| `original_filename` | `text` | Required | Original client filename |
| `detected_mime` | `text` | Required | Server-compared detected MIME |
| `evidence_kind` | `text` | Required | Check: `replay`, `screenshot`, or `video` |
| `file_size` | `bigint` | Required | Greater than zero and at most 52,428,800 bytes |
| `checksum` | `text` | Required | 64 lowercase hexadecimal characters; unique while unfinalized |
| `ip_hash` | `text` | Required | Salted source IP hash |
| `expires_at` | `timestamptz` | Required | Authorization route uses two hours |
| `finalized` | `boolean` | `false` | Set true by the finalization RPC |
| `created_at` | `timestamptz` | `now()` | Creation time |

Same-source authorization retries delete the prior unfinalized session and best-effort remove its object. There is no scheduled cleanup for expired sessions or abandoned Storage objects that are never retried.

### `public.audit_events`

Append-style event records. The current schema does not enforce immutability and does not automatically audit updates.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | Primary key; generated | `gen_random_uuid()` |
| `actor_id` | `uuid` | Nullable | References `auth.users`; set null on user deletion |
| `action` | `text` | Required | Finalization writes `submission.created`; replay callback writes `replay.complete` or `replay.failed` |
| `target_type` | `text` | Required | Current writers use `submission` or `evidence_file` |
| `target_id` | `uuid` | Required | Target is not enforced by a foreign key |
| `metadata` | `jsonb` | `{}` | RPC stores reference and source |
| `created_at` | `timestamptz` | `now()` | Event time |

Because public finalization and the replay callback use the service role rather than a user JWT, `actor_id` is normally null for their events.

### `public.public_rate_limits`

Fixed-window counters used only through a restricted RPC.

| Column | Type | Null/default | Notes |
| --- | --- | --- | --- |
| `key_hash` | `text` | Primary key | Application sends `scope:sha256(salt:ip)` |
| `window_started_at` | `timestamptz` | Required | Start of the active window |
| `request_count` | `integer` | Required | Must be non-negative |

No retention or cleanup job is included.

### Private replay inspection

The follow-up migration adds `inspection_reports`, `inspection_players`, `inspection_signals`, and `review_decisions`.

- Reports retain source checksum, parser/build provenance, exact-protocol status, coverage, and limitations.
- Players are scoped to one report. `review_priority` is bounded from 0–100 and is explicitly a triage value, not a guilt or reputation score.
- Signals store type, severity, confidence, timestamp, observed fact, interpretation, caveat, and parser source separately.
- Decisions use `benign`, `concerning`, `inconclusive`, or `needs_more_evidence`. One reviewer can submit one append-only decision per report/player pair.
- Reviewers can read reports, players, and signals. They can read only their own decision; administrators can read all decisions for later adjudication.
- No inspection table has a public-read policy or publication trigger.

## Indexes and uniqueness

PostgreSQL automatically backs primary keys and declared unique constraints with indexes. Constraint-backed indexes include:

- `reviewer_profiles(user_id)` primary key.
- `submissions(id)` primary key and `submissions(public_reference)` unique.
- `observed_players(id)` primary key and `(region, normalized_identifier)` unique.
- `matches(id)` primary key.
- `match_players(id)` primary key and `(match_id, observed_player_id)` unique.
- `submission_players(submission_id, observed_player_id)` primary key.
- `submission_matches(submission_id, match_id)` primary key.
- `evidence_files(id)` primary key.
- `upload_sessions(id)` primary key and `storage_path` unique.
- `audit_events(id)` primary key.
- `public_rate_limits(key_hash)` primary key.

Explicit indexes created by the migration:

| Index | Definition/purpose |
| --- | --- |
| `matches_reliable_external_id` | Unique `(region, external_match_id)` where ID is non-null and non-empty |
| `evidence_unique_checksum` | Unique `evidence_files(checksum)` where checksum is non-null |
| `submissions_created_at_idx` | `submissions(created_at desc)` |
| `submissions_status_idx` | `submissions(status)` |
| `submissions_region_idx` | `submissions(region)` |
| `submissions_categories_gin_idx` | GIN on `submissions(incident_categories)` |
| `observed_players_search_idx` | `observed_players(normalized_identifier)` |
| `matches_date_idx` | `matches(match_date desc)` |
| `matches_region_idx` | `matches(region)` |
| `match_players_player_idx` | `match_players(observed_player_id)` |
| `submission_players_player_idx` | `submission_players(observed_player_id)` |
| `submission_matches_match_idx` | `submission_matches(match_id)` |
| `evidence_submission_idx` | `evidence_files(submission_id)` |
| `evidence_match_idx` | `evidence_files(match_id)` |
| `evidence_kind_idx` | `evidence_files(evidence_kind)` |
| `audit_target_idx` | `audit_events(target_type, target_id, created_at desc)` |
| `upload_sessions_expiry_idx` | `upload_sessions(expires_at)` where `finalized = false` |
| `upload_sessions_active_checksum_idx` | Unique `upload_sessions(checksum)` where `finalized = false` |

The migration does not add separate indexes for every foreign key, such as `submissions.submitter_id` or `audit_events.actor_id`.

## Row Level Security

RLS is enabled on every public table:

- `reviewer_profiles`
- `submissions`
- `observed_players`
- `matches`
- `match_players`
- `submission_players`
- `submission_matches`
- `evidence_files`
- `upload_sessions`
- `audit_events`
- `public_rate_limits`
- `inspection_reports`
- `inspection_players`
- `inspection_signals`
- `review_decisions`

### Policies

| Table | Operation and role | Rule |
| --- | --- | --- |
| `reviewer_profiles` | Select, `authenticated` | Own profile or `is_reviewer()` |
| `submissions` | Select, `authenticated` | `is_reviewer()` |
| `submissions` | Select, `authenticated` | `submitter_id = auth.uid()` |
| `submissions` | Update, `authenticated` | Reviewer in both `using` and `with check` |
| `observed_players` | Select, `authenticated` | `is_reviewer()` |
| `matches` | Select, `authenticated` | `is_reviewer()` |
| `match_players` | Select, `authenticated` | `is_reviewer()` |
| `submission_players` | Select, `authenticated` | `is_reviewer()` |
| `submission_matches` | Select, `authenticated` | `is_reviewer()` |
| `evidence_files` | Select, `authenticated` | `is_reviewer()` |
| `evidence_files` | Select, `authenticated` | Parent submission belongs to `auth.uid()` |
| `audit_events` | Select, `authenticated` | `is_reviewer()` |

No client-facing policies are defined for:

- Inserts or deletes on public tables.
- Updates except reviewer updates to `submissions`.
- Any access to `upload_sessions`.
- Any access to `public_rate_limits`.

The service role bypasses RLS and performs public intake. There is no policy allowing a browser client to write these tables directly.

### Authorization helper: `public.is_reviewer()`

Definition characteristics:

- Returns whether `reviewer_profiles` contains `auth.uid()` with role `reviewer` or `admin`.
- SQL, `stable`, `security definer`.
- Fixed `search_path = public`.
- Revoked from `public`.
- Executable by `authenticated`.

This helper is used by both table and Storage policies.

## Storage

### Bucket

The migration upserts:

- ID/name: `evidence-private`
- Public: `false`
- File-size limit: `52,428,800` bytes (50 MiB)
- Allowed MIME types:
  - `application/octet-stream`
  - `application/x-stormreplay`
  - `image/png`
  - `image/jpeg`
  - `video/mp4`
  - `video/webm`

Changing `EVIDENCE_BUCKET` to a different name without creating and securing a matching bucket will diverge from the migration.

### Storage policy

`reviewers read private evidence` permits `select` on `storage.objects` to `authenticated` when:

```sql
bucket_id = 'evidence-private' and public.is_reviewer()
```

No general authenticated insert, update, or delete policy is created. Public upload uses a server-generated signed upload token. The application does not currently expose reviewer download controls or signed read URL generation.

The seed inserts evidence metadata paths but does not upload corresponding Storage objects.

## RPCs

### `public.consume_public_rate_limit(p_key, p_limit, p_window_seconds)`

Returns `boolean`.

Behavior:

1. Rejects limits or windows below one by returning false.
2. Locks the row for `p_key`.
3. Inserts a first request when no row exists.
4. Resets the window and count when expired.
5. Returns false when the count reached the limit.
6. Otherwise increments and returns true.

Security:

- PL/pgSQL, `security definer`.
- Fixed `search_path = public`.
- Revoked from `public`.
- Executable only by `service_role`.

The application prefixes the key with `upload:` or `submission:` and uses a salted IP hash.

### `public.finalize_evidence_submission(p_payload, p_ip_hash)`

Returns JSON containing `submissionId`, `reference`, and `matchId`.

Behavior:

1. Requires a non-empty `playerIdentifier`.
2. Reads category values and combines submitted match date/time as UTC.
3. Upserts the observed identifier by region and lowercase trimmed identifier.
4. Reuses a match by `(region, external_match_id)` when supplied.
5. Contains a replay-checksum reuse lookup, although current global evidence checksum uniqueness makes that branch unreachable through public intake.
6. Otherwise creates a new approximate match and queued parser metadata.
7. Generates an `NX-YYMM-XXXXXXXX` reference from the new submission UUID.
8. Inserts the submission, primary identifier relationship, match relationship, and match-player relationship.
9. Inserts uploaded evidence as `pending`; replay parser status is `queued`.
10. Marks matching upload sessions finalized.
11. Inserts external URLs as pending `external_url` evidence.
12. Writes a `submission.created` audit event.

Security:

- PL/pgSQL, `security definer`.
- Fixed `search_path = public, storage`.
- Revoked from `public`.
- Executable only by `service_role`.

The RPC assumes the calling server has already applied the Zod schema and verified upload sessions. Its own checks are not a complete substitute for the route validation. A different service-role caller could supply payloads outside application length limits, subject only to database constraints.

## Replay callback writes

`POST /api/replays/callback` is an application route, not a database RPC. It uses the service role and therefore bypasses RLS.

For a validated `failed` worker result, it updates:

- `evidence_files.parser_status` to `unsupported` when the worker code is `unsupported_build`, otherwise `failed`.
- `evidence_files.parser_error` to the bounded worker message.

For a validated `complete` result whose worker SHA-256 equals `evidence_files.checksum`, it updates:

- `evidence_files.validation_status` to `valid`.
- `evidence_files.parser_status` to `complete`.
- `evidence_files.parser_error` to null.
- The linked `matches.replay_metadata.worker` to the bounded worker result while preserving contributor-reported metadata.

It then inserts a `replay.complete` or `replay.failed` audit event. These writes are separate API calls rather than one database transaction. The callback currently does not populate or reconcile `match_players`, and no uniqueness key prevents duplicate audit events on callback retry.

## Deduplication behavior

### Exact evidence files

The intended exact-file key is SHA-256:

- Authorization queries `evidence_files.checksum`.
- `upload_sessions.checksum` is unique while a session remains unfinalized.
- `evidence_files.checksum` has a unique partial index.

The checksum is computed in the browser and is not independently recomputed from the stored object. Deduplication is therefore structurally enforced but depends on a client-asserted digest.

Global checksum uniqueness means the same exact file cannot be attached to multiple submissions. This is stricter than merely avoiding duplicate Storage objects.

### Matches

Priority in the finalization RPC:

1. Same region and non-empty external match ID.
2. New match.

Consequences:

- Multiple submissions can link to one match when they supply the same reliable external match ID.
- Screenshots, videos, date/map similarity, and player overlap do not deduplicate matches.
- Replay-checksum matching is not reachable through the current public intake because duplicate evidence checksums are rejected.
- The external-ID lookup then insert can encounter a concurrent unique conflict; no explicit retry is implemented.

### Observed identifiers

Deduplication key: `(region, lower(trim(playerIdentifier)))`.

Consequences:

- Case differences in one region collapse.
- Cross-region identifiers remain separate.
- Display spelling is overwritten on conflict.
- No fuzzy match or real-person merge occurs.

### Relationship rows

Composite keys and uniqueness prevent duplicate links for:

- One observed identifier within one match.
- One observed identifier within one submission.
- One match within one submission.

### Contributors

There is no contributor table. Repository views derive a pseudonymous contributor key from, in order:

1. `submitter_id`
2. `source_ip_hash`
3. A per-submission fallback

The value is salted and truncated for display aggregation. It is an operational deduplication key, not proof that submissions came from independent real people. Shared networks can collapse contributors, and one person can use multiple networks.

## Seed data

`supabase/seed.sql` contains explicitly synthetic rows for:

- Four observed identifiers.
- Three matches.
- Three match-player relationships.
- Four submissions.
- Four submission-player links.
- Four submission-match links.
- Five evidence metadata rows.

It does not create:

- Auth users.
- Reviewer profiles.
- Upload sessions.
- Rate-limit rows.
- Audit events.
- Actual Storage objects.

The bundled TypeScript demo dataset is similar but not identical to the SQL seed; it includes additional records and metrics. Do not assume UI demo counts validate the seeded database.

## Known schema limitations

- Blind decisions exist, but there are no review assignments, adjudication/consensus records, findings, corrections, appeals, publication approvals, or data-subject requests.
- No automatic audit trigger for updates.
- No automatic expiration cleanup for upload sessions, rate-limit rows, or abandoned objects.
- No object retention lock, versioning, malware scan, or post-upload checksum verification.
- No normalized taxonomy tables; categories, roles, statuses, and parser states use text checks.
- No database length limits for most narrative fields.
- No integrity check that `evidence_kind` corresponds to `storage_path` versus `external_url`.
- No verified-independence model for contributor counts.
- No mechanism to attach one deduplicated object to several submissions.
- No queue or worker tables for replay processing.
