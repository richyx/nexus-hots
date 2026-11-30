# Architecture

## Purpose and scope

NEXUS is a Next.js 16 application backed by Supabase PostgreSQL, Auth, and private Storage. The implemented MVP collects structured gameplay-integrity submissions and gives authenticated reviewers internal research views. It is designed to preserve evidence and uncertainty, not adjudicate players.

The current system has four implemented areas:

- Public evidence intake.
- Private object upload and structured persistence.
- Authenticated repository exploration.
- Synthetic demo operation without external services.

A standalone replay metadata worker and authenticated result callback are implemented, but the queue consumer and Storage-download orchestration between them are not. Independent review workflow, appeals, behavioral pattern analysis, and public research publication remain future boundaries.

## Runtime components

### Browser

The browser renders the Next.js client UI and is always untrusted. It:

- Collects structured submission fields and consent acknowledgements.
- Reads the first 32 bytes of selected files to classify supported signatures.
- Computes SHA-256 over each complete file.
- Requests a signed upload URL from `/api/uploads/authorize`.
- Uploads directly to Supabase Storage with `XMLHttpRequest`.
- Uses upload progress events to display actual bytes transferred.
- Sends a final attachment manifest to `/api/submissions`.
- Uses the Supabase browser client only for email OTP/magic-link sign-in.
- Can send one replay to the local `/api/inspect` prototype and render its ephemeral, reviewer-ready report without publishing it.

Browser checks improve feedback and reduce accidental invalid uploads. They do not establish file integrity because a caller can bypass or modify client code.

### Next.js server

Server Components read repository data with the authenticated user's Supabase session. Node.js route handlers perform privileged public intake:

- `/api/uploads/authorize` validates metadata, applies a rate limit, classifies submitted header bytes, checks finalized evidence for a duplicate checksum, creates an upload session, and issues a signed upload URL.
- `/api/submissions` validates the complete payload, applies a rate limit, verifies active upload-session metadata plus stored-object existence/byte length, and invokes the finalization RPC.
- `/api/replays/callback` authenticates a worker result with a bearer secret, validates its bounded schema, compares a successful worker checksum with the evidence checksum, updates parser/match metadata, and writes an audit event.
- `/api/inspect` is a local vertical prototype. It validates one replay, writes it to a mode-`0600` temporary directory, launches a configured HeroesDecode binary with fixed arguments and a timeout, normalizes bounded JSON into factual player/signal cards, and deletes the directory.
- `/auth/callback` exchanges a Supabase Auth code for a cookie-backed session and restricts the `next` redirect to a local absolute path.
- `src/proxy.ts` refreshes Auth state and requires a user session on reviewer routes when demo mode is disabled.

The server-only Supabase admin client holds `SUPABASE_SERVICE_ROLE_KEY`. It bypasses RLS and must never be imported into client code or exposed through a response.

### Supabase PostgreSQL

PostgreSQL stores submissions, observed identifiers, matches, evidence metadata, upload sessions, audit events, reviewer profiles, and rate-limit windows. The database owns:

- Relational constraints and allowed enum-like values.
- RLS enforcement for authenticated reads and reviewer updates.
- Atomic fixed-window rate-limit consumption.
- Submission finalization through a `security definer` RPC.
- Core uniqueness rules for identifiers, reliable match IDs, checksums, and relationship tables.

See [Database Schema](database-schema.md) for exact tables, policies, indexes, and functions.

### Supabase Storage

The migration creates `evidence-private` with:

- `public = false`.
- A 50 MB per-object limit.
- An allowlist for StormReplay/octet-stream, PNG, JPEG, MP4, and WebM MIME types.
- A select policy limited to authenticated users for whom `is_reviewer()` is true.

Public contributors do not receive bucket-wide credentials. They receive a signed upload URL for one server-generated `incoming/...` object path, with overwrite disabled.

### Reviewer

Supabase Auth establishes identity. A matching `reviewer_profiles` row establishes application authorization. These are different checks:

- The route proxy requires both an Auth user and a matching reviewer profile.
- RLS calls `is_reviewer()` and permits `reviewer` or `admin`.
- A signed-in user without a reviewer profile is redirected to an explicit forbidden state.

The current UI does not provide reviewer administration, case assignment, or role-specific admin behavior.

### Asynchronous replay worker

`replay_processor` is an implemented Python 3.11-only package and local command. The pinned upstream `heroprotocol` still uses the removed `imp` module, so Python 3.12 is excluded. The package does not connect to Supabase or consume a queue itself. An operator or future queue consumer must place a private replay on an ephemeral local path, invoke `nexus-replay-worker`, and post the resulting JSON to the callback.

The parent worker:

1. Resolves the path and requires a regular, non-empty file at most 50 MB.
2. Requires an MPQ user-data signature, a bounded embedded archive-header offset, and an MPQ archive signature at that offset.
3. Streams the full file through SHA-256.
4. Starts `nexus_replay.child` in a temporary directory with a reduced environment.
5. Applies a 30-second wall timeout and best-effort Unix limits: 20 CPU seconds, 512 MiB address space, 4 MiB output-file size, and 64 open files.
6. Rejects stdout over 2 MiB after the child exits and requires a recognized JSON status.

The child validates the replay again, uses pinned `mpyq==0.2.5` and Blizzard `heroprotocol` commit `9af3ea7150f1a8acb53464c92519a9bbcc7a3594` to decode the replay header and `replay.details`, and returns factual metadata: file hash/size, parser and replay versions, match date/map, raw elapsed game loops, and player records. It does not treat header loops as reliable match duration and explicitly does not classify behavior or intent. The parent caps total stdout at 2 MiB after capture, and the callback accepts at most 20 player records and 20 limitation strings.

The pin's latest protocol is build [`96477`](https://github.com/Blizzard/heroprotocol/releases/tag/v2.55.15.96477) from February 2026, while Blizzard reports live build [`98746`](https://us.version.battle.net/v2/products/hero/versions) as of November 24, 2026. The worker requires an exact decoder and returns `unsupported_build` for newer builds; it has no automatic latest-protocol fallback. The normalized worker/callback contract is intentionally parser-neutral so Phase 2 can add the maintained [HeroesToolChest parser](https://github.com/HeroesToolChest/Heroes.StormReplayParser) as an isolated sidecar without changing application-facing metadata.

`POST /api/replays/callback` is the implemented return boundary:

- It requires `Authorization: Bearer <REPLAY_PROCESSOR_WEBHOOK_SECRET>` and compares equal-length secrets with `timingSafeEqual`.
- It accepts a bounded `complete` or `failed` payload for one evidence UUID.
- It requires the target evidence row to be a replay.
- On completion, it requires the worker SHA-256 to equal `evidence_files.checksum`, marks the evidence valid/complete, and stores the worker result under `replay_metadata.worker` without replacing contributor-reported context.
- On failure, it records `unsupported` for `unsupported_build` and `failed` for other error codes.
- It appends a `replay.complete` or `replay.failed` audit event.

Possession of the bearer secret is therefore a privileged mutation capability for any known replay evidence UUID. Failed payloads do not carry or compare a checksum. The secret must be high entropy, narrowly distributed, rotated, and never exposed to a browser.

The callback does not update `match_players`, despite player metadata being present in the result. Its database updates and audit insert are not wrapped in one transaction, and callback retries are not idempotency-keyed.

Missing orchestration remains a material boundary:

- No queue producer or consumer is included.
- No component downloads the queued Supabase object to the worker's ephemeral path.
- No component invokes the worker and delivers callback results automatically.
- Queue-level retries, dead-letter handling, and production container controls are not included.

A production worker deployment must run as an unprivileged user in a read-only container with no outbound network, a temporary writable volume, seccomp/AppArmor, platform-enforced limits, and durable retry handling. Python resource limits are defense in depth, not a complete sandbox.

The worker must never turn extracted metadata or a future parser heuristic into a finding. Its output is derived evidence for human review.

### Local Replay Inspector adapter

The Inspector demonstrates the shortest useful workflow: upload one replay, choose a player from the parsed roster, inspect timestamped evidence signals, and submit a private blind assessment. `HEROES_DECODE_BIN` points to the pinned self-contained HeroesDecode 1.6.0 executable. The route currently extracts roster, score-screen facts, disconnects, and typed chat. It applies bounded English phrase rules and a high-death triage heuristic while keeping observations, interpretations, and caveats separate.

`reviewPriority` is a report-local triage score. It is not persisted as an account reputation score, does not aggregate across matches, and cannot trigger publication or a player list. Voice chat and fog-of-war reconstruction are explicitly unavailable. The local browser demo stores reviewer decisions only in `localStorage`; the follow-up database migration defines private report, signal, and blind-decision tables for a production worker integration.

This route is not the production parser architecture. A hosted deployment must move the same normalized contract into a sandboxed queue worker with no network, strict resource controls, private object access, and build-specific regression fixtures.

## Trust boundaries

### 1. Public browser → Next.js intake routes

Everything in the request is attacker-controlled, including filenames, MIME strings, header bytes, checksums, IP headers, object manifests, URLs, and narrative text.

Controls currently present:

- Zod schemas and length bounds.
- HTTP/HTTPS-only external URLs.
- Filename normalization for generated object paths.
- File-count and 50 MB metadata limits.
- Magic-byte classification.
- SHA-256 shape validation.
- Salted IP-derived rate limiting.
- A hidden honeypot field on final submission.

Residual risks:

- Vercel uses its platform forwarding header. Other deployments must explicitly set `TRUST_PROXY_IP_HEADERS=true` only behind a proxy that overwrites forwarding headers; intake otherwise fails closed.
- No CAPTCHA or managed bot challenge is implemented; abuse controls are rate limiting and a submission honeypot.
- Narrative content is not moderated or redacted automatically.
- The service-role routes are intentionally public and rely on validation, rate limiting, and database constraints.

### 2. Next.js server → Supabase service role

This is the highest-privilege implemented boundary. The service role can bypass RLS, insert upload sessions, inspect Storage, and call restricted RPCs.

Required operating rules:

- Keep the key server-only.
- Never include it in `NEXT_PUBLIC_*` variables.
- Do not log it or serialize clients containing it.
- Keep RPC execution grants narrow.
- Treat any route using the admin client as a security-sensitive API.

### 3. Authenticated reviewer → RLS-protected data

The session cookie proves Supabase authentication. `reviewer_profiles` proves reviewer authorization. RLS is the final database control, even if route protection is bypassed.

Reviewers can currently:

- Read reviewer profiles.
- Read submissions, observed players, matches, relationship tables, evidence metadata, and audit events.
- Update submissions.
- Read private Storage objects through the Storage policy if using an appropriate Supabase client operation.

There is no application route that generates signed reviewer download URLs, and the UI does not expose original-file downloads.

### 4. Supabase Storage → replay processor

Replay files are complex, untrusted binary input. The implemented processor assumes malformed archives and applies a subprocess boundary, validation, timeout, and best-effort limits. The still-missing downloader/orchestrator must ensure the local file is the exact private object for the evidence row and must not expose a general-purpose object credential. Container isolation and platform limits remain prerequisites for production.

### 5. Internal records → any future public resource

No implemented path crosses this boundary. Publication requires governance, redaction, aggregation thresholds, review, corrections, appeals, and explicit approval. A database status alone must never trigger publication.

## Upload and finalization flow

### Step 1: local validation and checksum

`validateEvidenceFile` rejects empty files, files over 50 MB, unsupported signatures, and browser MIME values that conflict with detected magic bytes. Supported signatures are:

- MPQ `0x1b` user-data header for StormReplay. A generic MPQ `0x1a` archive header alone is rejected.
- PNG.
- JPEG.
- ISO BMFF `ftyp` for MP4.
- EBML for WebM.

The browser then computes a full-file SHA-256 digest with Web Crypto.

### Step 2: signed upload authorization

The browser sends metadata, checksum, and a base64-encoded 32-byte header to `/api/uploads/authorize`. The route:

1. Requires full Supabase configuration.
2. Consumes the `upload` rate limit: 24 authorizations per hashed IP per hour.
3. Parses bounded metadata.
4. Decodes the supplied header bytes and runs the same signature classifier on the server.
5. Requires the detected kind and MIME to match the submitted values.
6. Checks `evidence_files` for the checksum.
7. Creates a unique `upload_sessions` row expiring in two hours.
8. Creates a non-upserting signed upload URL for a randomized path.

This is server-side signature revalidation of the bytes represented in the authorization request. It is not independent verification of the eventual stored object: the server trusts that the submitted header bytes came from that object.

### Step 3: direct upload with actual progress

The browser sends the file directly to the signed Supabase Storage URL. The upload does not traverse the Next.js route. `XMLHttpRequest.upload` progress events update a per-file percentage from transferred and total bytes.

This keeps large evidence bodies out of the application server while retaining a narrow, expiring authorization. The signed URL is sensitive until expiry and must not be logged or shared.

### Step 4: server finalization checks

The browser sends the structured record and attachment manifests to `/api/submissions`. The route:

1. Requires full Supabase configuration.
2. Consumes the `submission` rate limit: eight attempts per hashed IP per hour.
3. Quietly accepts honeypot-filled requests without persisting a record.
4. Parses the submission schema.
5. Loads unfinalized, unexpired upload sessions for every submitted path.
6. Compares checksum, size, evidence kind, and detected MIME with each session.
7. Confirms that each object path exists and its stored byte length matches the authorization.
8. Calls `finalize_evidence_submission`.

The finalization RPC creates or reuses identifier/match records, creates the submission and relationships, records evidence metadata, marks upload sessions finalized, and writes an audit event.

### Integrity limitations

The intake and finalization flow does **not**:

- Download the stored object after upload.
- Recompute SHA-256 before finalization.
- Re-read the stored object's magic bytes.
- Scan for malware or malformed archives.
- Lock objects against service-role mutation or establish retention/versioning.

Accordingly, `checksum` begins as a client-asserted content identifier protected by cross-step consistency and uniqueness constraints. New evidence starts with `validation_status = pending`.

When the replay processor is manually or externally orchestrated against the stored object, it independently recalculates SHA-256 and the callback refuses a successful result that differs from the evidence checksum. The repository does not include the downloader that proves the worker's local input came from the corresponding Storage path, so that verification is not automatic for a newly submitted replay. Non-replay files have no equivalent post-upload verifier.

## Checksums and deduplication

NEXUS intentionally keeps deduplication units separate.

### Evidence-file unit

- `evidence_files.checksum` has a global partial unique index when non-null.
- `upload_sessions.checksum` is unique only while a session is unfinalized. Same-source retries replace abandoned sessions; expired sessions are cleaned up on retry.
- The authorization route also queries finalized evidence by checksum for an earlier, clearer duplicate response.
- Exact-file deduplication currently depends on the browser-computed SHA-256 claim.

An identical file cannot currently be attached to a second submission. That prevents duplicate storage but also means corroborating submissions must link through a match or use distinct evidence.

### Match unit

- A non-empty external match ID is unique within a region.
- If an external match ID is supplied, finalization reuses that match.
- Otherwise, the current intake creates a new match.

The initial RPC contains a replay-checksum lookup, but the evidence-file checksum constraint prevents the public intake flow from reaching it. Date, map, mode, player name, replay checksum, and screenshot similarity therefore do not currently merge matches without a reliable external ID.

### Observed-identifier unit

Identifiers are normalized with `lower(trim(value))` during finalization and are unique by `(region, normalized_identifier)`. The display form is updated to the latest submitted spelling. Similar identifiers are not fuzzy-matched, cross-region merged, or connected to a real-world identity.

### Relationship units

- One observed player can occur once per match.
- A submission/player pair is unique.
- A submission/match pair is unique.
- Contributor counts use a server-derived pseudonymous key from `submitter_id`, source IP hash, or a submission fallback; they are not identity claims.

## Rate limiting

`consumeRateLimit` uses Vercel's platform forwarding header when running on Vercel. A non-Vercel deployment reads `x-forwarded-for`/`x-real-ip` only when `TRUST_PROXY_IP_HEADERS=true`; without a trusted source address, intake returns `503` instead of collapsing all users into one bucket or trusting attacker-supplied headers. The value is hashed with `RATE_LIMIT_SALT`; raw IPs are not stored by this code.

With Supabase configured, `consume_public_rate_limit` implements a fixed window:

- One row per `scope:ipHash`.
- Row locking with `for update`.
- Counter reset after `p_window_seconds`.
- Fail-closed behavior if the RPC errors.

Current limits:

- Upload authorization: 24 per hour.
- Submission finalization: 8 per hour.

There is no in-memory fallback. Unconfigured environments and RPC failures fail closed; the public API routes return `503` before accepting evidence when Supabase is unavailable.

Hashing is pseudonymization, not anonymization. Salt quality, proxy trust, retention, and authorized access still matter. The table has no automatic cleanup job.

## Repository reads and demo behavior

`getRepositorySnapshot` returns bundled demo data when:

- `NEXT_PUBLIC_DEMO_MODE` is anything other than the exact string `false`; or
- any required Supabase URL, anon key, or service-role key is missing.

Otherwise it queries RLS-protected tables with the cookie-backed server client and constructs submissions, matches, per-identifier timelines, and dashboard aggregates. The shell and route copy label demo and live repository modes separately.

Demo submissions are written to `localStorage` but are not merged into the bundled repository views.

## Authentication and authorization

The login form calls `signInWithOtp` with `shouldCreateUser = false` and preserves a validated local `next` path through `/auth/callback`. The callback accepts only a path beginning with a single `/`, preventing an external open redirect.

Outside demo mode, the proxy protects:

- `/evidence/:path*`
- `/players/:path*`
- `/matches/:path*`

It does not protect `/`, `/submit`, `/methodology`, or the public APIs.

RLS, not the proxy, is the authoritative data access control. The `is_reviewer()` function is `security definer`, uses a fixed `public` search path, and is executable only by authenticated users. Service-role API calls bypass RLS by design.

## Auditability and corrections

The finalization RPC writes one `submission.created` audit event. Reviewers can read audit events. The current implementation has no database trigger that records submission updates, no correction or appeal tables, and no UI for corrections.

Until those controls exist:

- Do not describe the audit log as complete or tamper-evident.
- Do not overwrite source evidence as a way to correct interpretation.
- Handle production corrections operationally and retain a documented record outside the MVP.

The planned correction and appeal model is described in [Roadmap](roadmap.md).
