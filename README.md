# NEXUS

**HotS Community Integrity Project**

Evidence before judgment.

Nexus is a private-by-default evidence repository for researching recurring gameplay-integrity and matchmaking issues in Heroes of the Storm. It preserves source material, separates observations from allegations, and organizes submissions around deduplicated matches.

It is not a blacklist, guilt-scoring system, mass-reporting tool, or automated enforcement service.

## Status

The MVP runs locally in demo mode without external services. The replay-first Inspector has a synthetic report at `/inspect?demo=1`; real local replay inspection requires the pinned HeroesDecode executable. Supabase-backed evidence uploads and persistence require your own project credentials and migrations. No production deployment is included.

## What works

- Responsive dark dashboard with evidence, region, and activity summaries
- Replay-first inspection with player selection, objective signal cards, typed-chat/disconnect/death indicators, and private blind reviewer decisions
- Structured public submission form
- StormReplay, PNG, JPEG, MP4, and WebM upload validation
- SHA-256 checksums, duplicate-file detection, and upload progress
- Private Supabase Storage using short-lived signed upload URLs
- Evidence search by player, region, topic, date, type, and review status
- External match-ID deduplication and observed-player timelines
- Reviewer authentication and Row Level Security
- Audit events, rate limiting, and synthetic demo records
- Isolated Python replay metadata worker with bounded output and failure states
- Optional HeroesDecode 1.6.0 local adapter for newer replay builds

## Evidence model

Nexus keeps three concepts separate:

1. **Observed behavior** — what a replay, image, or recording directly shows.
2. **Community interpretation** — why a contributor believes the observation is suspicious.
3. **Verified conclusion** — a finding that survives independent review, contrary evidence, and correction or appeal.

The MVP collects the first two. It does not publish findings or infer guilt from submission volume.

## Stack

- Next.js 16 App Router, React 19, TypeScript
- Tailwind CSS 4 and shadcn/ui primitives
- Supabase PostgreSQL, Auth, and private Storage
- Zod, React Hook Form, Recharts
- Python 3.11 with pinned Blizzard `heroprotocol`
- HeroesToolChest HeroesDecode 1.6.0 for the local inspection prototype
- Vercel-compatible web application

## Quick start

Requires Node.js 22.22.2 or newer.

```bash
git clone https://github.com/richyx/nexus-hots.git
cd nexus-hots
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Demo mode is enabled by default. It uses clearly labeled synthetic records and stores demo submissions in browser `localStorage`.

Open [http://localhost:3000/inspect?demo=1](http://localhost:3000/inspect?demo=1) for the synthetic replay-inspection workflow.

## Supabase setup

Apply the included migration and optional seed:

```bash
npx supabase@latest login
npx supabase@latest link --project-ref <project-ref>
npx supabase@latest db push
```

Then configure `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_DEMO_MODE=false
EVIDENCE_BUCKET=evidence-private
RATE_LIMIT_SALT=
CONTRIBUTOR_HASH_SALT=
REPLAY_PROCESSOR_WEBHOOK_SECRET=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Add local and deployed `/auth/callback` URLs to the Supabase Auth redirect allowlist.

Reviewer access requires both an Auth user and a reviewer profile:

```sql
insert into public.reviewer_profiles (user_id, display_name, role)
values ('<auth-user-uuid>', 'Reviewer name', 'reviewer');
```

See [Database Schema](docs/database-schema.md) for tables, policies, indexes, and RPC behavior.

## Replay processor

The replay worker requires Python 3.11. Its pinned upstream decoder does not support Python 3.12.

```bash
cd replay_processor
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
nexus-replay-worker --pretty /private/path/example.StormReplay
```

The pinned decoder supports exact protocols through build [`96477`](https://github.com/Blizzard/heroprotocol/releases/tag/v2.55.15.96477). As of November 24, 2026, Blizzard reports live build [`98746`](https://us.version.battle.net/v2/products/hero/versions), so newer replays fail closed until fixture-tested support is added. Nexus never silently falls back to a mismatched protocol. The production roadmap uses the maintained [HeroesToolChest parser](https://github.com/HeroesToolChest/Heroes.StormReplayParser) behind the same normalized worker boundary for newer-build coverage.

Queue consumption and private-object download are intentionally left outside the Vercel app. See [Replay Processing](docs/replay-processing.md).

For the local vertical prototype, download the pinned self-contained [HeroesDecode v1.6.0](https://github.com/HeroesToolChest/HeroesDecode/releases/tag/v1.6.0) binary for your platform and set:

```dotenv
HEROES_DECODE_BIN=/absolute/path/to/HeroesDecode
```

Then `POST /api/inspect` and the Replay Inspector can parse a temporary upload into a private, ephemeral report. The route validates size and MPQ signature, uses fixed subprocess arguments and a timeout, bounds parser output, and deletes its temporary directory. It is a local prototype boundary, not a Vercel production architecture.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Replay tests:

```bash
cd replay_processor
source .venv/bin/activate
python -m unittest discover -s tests -v
```

CI runs the same checks on pushes and pull requests.

## Deployment

1. Apply the Supabase migration.
2. Configure Supabase Auth and an approved reviewer.
3. Add `.env.example` values to Vercel.
4. Set `NEXT_PUBLIC_DEMO_MODE=false`.
5. Add the deployed Auth callback URL in Supabase.
6. Verify private uploads and RLS in a staging project before accepting evidence.

The Python worker must run separately in a hardened, network-restricted environment.

## Known limitations

- Current live HotS replay builds are not yet supported by the pinned parser.
- The local HeroesDecode adapter has not been fixture-certified against every live regional build.
- Hosted inspection requires a dedicated sandboxed worker; Vercel should not execute the parser binary.
- Replay queue orchestration and post-upload verification are not automated.
- Reviewer assignment, independent findings, corrections, and appeals are future work.
- There is no public evidence archive or individual-player publication workflow.

## Documentation

- [Architecture](docs/architecture.md)
- [Evidence Guidelines](docs/evidence-guidelines.md)
- [Replay Processing](docs/replay-processing.md)
- [Database Schema](docs/database-schema.md)
- [Roadmap](docs/roadmap.md)
- [Contributing](CONTRIBUTING.md)
- [Community Conduct](CODE_OF_CONDUCT.md)
- [Security Policy](SECURITY.md)

All committed examples and fixtures must remain synthetic. Please read the evidence guidelines before contributing.
