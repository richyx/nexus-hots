# Contributing to NEXUS

NEXUS handles potentially sensitive evidence and allegations. A contribution is acceptable only if it preserves the distinction between observation, interpretation, and independently reviewed findings. Product speed does not override privacy, safety, or evidentiary restraint.

## Before you start

1. Read the [Community Conduct](CODE_OF_CONDUCT.md), [Evidence Guidelines](docs/evidence-guidelines.md), [Architecture](docs/architecture.md), and [Database Schema](docs/database-schema.md).
2. Open an issue or discussion before a large schema, trust-boundary, review-policy, or data-publication change.
3. Keep the change narrowly scoped. Do not combine unrelated cleanup with security- or migration-sensitive work.
4. Use Node.js 22.22.2 or newer and install from the lockfile with `npm install`.

Report security issues privately using [SECURITY.md](SECURITY.md), not a public issue.

## Development workflow

```bash
cp .env.example .env.local
npm install
npm run dev
```

The app runs without external services when the Supabase values are unset and `NEXT_PUBLIC_DEMO_MODE=true`. Never point development or automated tests at a production evidence bucket.

Before requesting review:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Add focused tests for changed behavior. The npm suite covers file-type detection, submission schema validation, and synthetic demo invariants; it does not replace integration tests for API routes, Auth, RLS, Storage, or migrations.

Replay-processor changes also require:

```bash
cd replay_processor
PYTHONPATH=src python -m unittest discover -s tests -v
```

The current Python tests cover replay pre-validation and deterministic metadata helpers. Add real-replay parser and callback integration coverage when changing extracted fields or worker output.

## Code quality

- Keep TypeScript strict and avoid `any` unless an external boundary makes it unavoidable and the value is validated immediately.
- Validate untrusted input at the server boundary. Client validation improves feedback but is never an authorization or integrity control.
- Keep browser, Next.js server, Supabase service-role, reviewer, and replay-worker privileges separate.
- Never expose `SUPABASE_SERVICE_ROLE_KEY`, salts, private object paths, or privileged RPC access to client code.
- Prefer explicit domain names such as `observedFacts`, `hypothesis`, `uniqueMatches`, and `contributors`; avoid labels that imply guilt or identity certainty.
- Count submissions, evidence files, contributors, matches, and observed identifiers as separate units.
- Preserve accessibility, keyboard operation, responsive layouts, and the existing dark visual system.
- Document limitations when a control is partial. Do not describe client-supplied checksums or headers as independently server-verified.

## Synthetic-only fixtures

All committed examples, screenshots, tests, seeds, and demo records must be clearly synthetic.

- Do not commit real BattleTags, player names, emails, IP addresses, chat logs, replay files, screenshots, videos, allegations, or external evidence URLs.
- Use unmistakable names such as `SyntheticPlayer#1234`, reserved domains such as `example.com`, and deterministic fixture identifiers.
- Do not transform a real incident until it is merely pseudonymous; create a fictional event from scratch.
- Keep fixture prose explicit that no real person, account, or allegation is represented.
- Inspect generated snapshots, test artifacts, and logs before committing them.

## Privacy and security

Treat all non-synthetic evidence as sensitive and private by default.

- Do not add public object access, public evidence routes, or searchable real-player pages without a documented governance review.
- Do not build doxxing, identity resolution, blacklist, guilt score, mass-report, harassment, or pile-on features.
- Do not infer that similar identifiers belong to one person or that one person controls multiple accounts.
- Redact unrelated names, chat, notifications, account details, and bystander information from any approved test material.
- Preserve source files; derived metadata must not silently replace or alter originals.
- Use short-lived, least-privilege access for uploads and reviewer reads.
- Hashing an IP address is pseudonymization, not anonymization. Minimize retention and access accordingly.
- Never log evidence payloads, signed URLs, service-role credentials, raw IP addresses, or sensitive form fields.
- Report a suspected vulnerability privately to the maintainers. Do not include exploit details or sensitive sample data in a public issue.

Changes to upload validation should account for the current integrity gap: the server classifies client-supplied header bytes during authorization but does not yet download and independently inspect the stored object. Do not claim that gap is closed without a test proving post-upload byte inspection and checksum recomputation.

## Database migrations

Schema changes must be forward-only migrations under `supabase/migrations/`; do not rewrite an applied migration.

- Use a timestamped, descriptive migration filename.
- Make privacy the default: enable RLS on every exposed table and define the minimum required policies.
- Review `security definer` functions for a fixed `search_path`, explicit grants, input validation, and service-role-only execution where appropriate.
- Include indexes for new foreign-key access paths and expected filters.
- Define deletion behavior deliberately; evidence-preservation semantics should not be accidental.
- Document new tables, columns, indexes, policies, Storage rules, RPCs, and deduplication behavior in `docs/database-schema.md`.
- Update `.env.example` documentation when a migration or feature truly requires a new setting, but never add a secret value.
- Test migrations on a disposable local or staging project, including a clean apply and representative rollback/recovery plan.
- Test RLS as anonymous, ordinary authenticated, reviewer, admin, and service-role contexts. Service-role success does not prove RLS is correct.

Seed changes belong in `supabase/seed.sql` and must remain synthetic, deterministic, and safe to publish.

## Testing expectations

Choose tests that match the trust boundary being changed:

- **Validation:** accepted and rejected file signatures, MIME conflicts, size limits, schema bounds, URL protocols, and honeypot behavior.
- **Uploads:** authorization expiry, duplicate checksums, metadata mismatch, missing objects, upload failures, and actual progress events.
- **Database:** constraints, deduplication, concurrent inserts, RPC grants, RLS, and Storage policies.
- **Auth:** magic-link callback safety, protected route behavior, reviewer-profile authorization, and non-reviewer handling.
- **Safety:** allegation labels, status language, redaction behavior, corrections, and prevention of public evidence exposure.
- **UI:** keyboard flow, mobile layout, empty/error states, and clear separation of observations from hypotheses.

Use a disposable private bucket for integration tests and remove test objects afterward. Never download or copy production evidence into a developer environment.

## Commits

- Write focused commits in the imperative mood, for example `Document upload trust boundary`.
- Keep generated files and unrelated formatting out of the commit.
- Never commit `.env.local`, credentials, database connection strings, signed URLs, private evidence, or user data.
- If a change has a migration, include the matching documentation and tests in the same reviewable series.

## Pull requests

The pull request description should include:

- The problem and scope.
- User-visible behavior.
- Trust boundaries or privacy assumptions affected.
- Schema, RLS, Storage, Auth, or environment changes.
- Tests run and their results.
- Screenshots captured from the running app for UI changes, using synthetic data only.
- Known limitations, follow-up work, and rollback or recovery notes where relevant.

Reviewers should block a change that turns allegations into conclusions, exposes evidence or identity data, weakens RLS, relies on client validation for trust, or introduces real-world fixtures.

## Documentation

Update documentation in the same pull request when behavior changes:

- `README.md` for setup, routes, features, deployment, or limitations.
- `docs/architecture.md` for trust boundaries and data flows.
- `docs/evidence-guidelines.md` for collection, review, publication, correction, or safety policy.
- `docs/database-schema.md` for migration changes.
- `docs/roadmap.md` only when project sequencing or governance commitments change.

Documentation must describe implemented behavior separately from planned behavior.
