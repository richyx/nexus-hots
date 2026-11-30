# Replay processing

Nexus treats replay parsing as an asynchronous metadata-extraction job, not as part of evidence intake. A submission can complete while its replay remains `queued`; parser failure never discards the original file or blocks the record.

## Parser decision

The MVP uses [Blizzard/heroprotocol](https://github.com/Blizzard/heroprotocol), Blizzard's MIT-licensed Python reference decoder. It can decode replay headers, details, initialization data, game events, message events, tracker events, and attribute events. The worker pins release [`v2.55.15.96477`](https://github.com/Blizzard/heroprotocol/releases/tag/v2.55.15.96477), commit `9af3ea7150f1a8acb53464c92519a9bbcc7a3594`, published February 20, 2026. It also pins the old MPQ dependency to `mpyq==0.2.5`.

This pin does **not** cover the current live build. As of November 24, 2026, Blizzard reports [`98746`](https://us.version.battle.net/v2/products/hero/versions), while upstream protocol coverage stops at build `96477`. Nexus therefore calls `versions.build(base_build)` and fails closed when that exact protocol is absent. It never falls back automatically to the newest decoder. A newer build can be enabled only after replay-corpus compatibility tests establish the mapping explicitly.

The pinned upstream loader still imports Python's removed `imp` module. Run it on Python 3.11; Python 3.12 is intentionally excluded until Nexus adopts a reviewed upstream fix or a pinned patched fork.

The project investigated these alternatives:

- [HeroesToolChest/Heroes.StormReplayParser](https://github.com/HeroesToolChest/Heroes.StormReplayParser) is a maintained MIT-licensed .NET parser with higher-level fields. Version [`2.4.0`](https://github.com/HeroesToolChest/Heroes.StormReplayParser/releases/tag/v2.4.0) shipped in November 2026, and its test corpus includes build `98348`. It is the preferred next production adapter for current coverage, but no reviewed parser had a checked-in `98746` regression fixture at the time of research. It remains a derived-data source, not an automatic truth source.
- [myrddraall/heroprotocol](https://github.com/myrddraall/heroprotocol) is an active TypeScript port with best-effort nearest-protocol diagnostics. It is useful as an independent canary, but unknown-build fallback must be marked degraded and must never be silently treated as exact decoding.
- [lvyaqiao/hots-replay](https://github.com/lvyaqiao/hots-replay) is a promising Rust port with embedded protocols and differential tests. It was created in August 2026 and is too new to replace the reference implementation without a larger validation corpus.
- `heroprotocoljs` is not appropriate for current replays; its documentation describes retail support only through patch 16.0.

Nexus does not implement a replay decoder from scratch. `heroprotocol` is deliberately a low-level decoder, not a behavioral analysis system.

## Local Inspector adapter

The replay-first prototype also supports [HeroesDecode v1.6.0](https://github.com/HeroesToolChest/HeroesDecode/releases/tag/v1.6.0) through `HEROES_DECODE_BIN`. This adapter was verified locally against public replay fixtures at builds `97039` and `97650`; HeroesDecode reported the former as incomplete and parsed the latter successfully, while the pinned Python decoder rejected both as unsupported.

`POST /api/inspect` processes one temporary upload and normalizes roster, score-screen, disconnect, and typed-chat fields. It produces report-local review-priority signals for disconnects, bounded English abusive-phrase matches, and elevated death counts. Every signal stores the observed fact, interpretation, caveat, confidence, and source separately. It does not persist or publish a player guilt score.

The local route intentionally does not retain the uploaded file or parser JSON. A production deployment must move this adapter into the asynchronous worker boundary rather than attempting to run a self-contained parser binary on Vercel.

## Worker flow

1. The public app validates size and magic bytes, calculates SHA-256, and uploads the original to the private `evidence-private` bucket.
2. Finalization creates an `evidence_files` row with `parser_status = 'queued'`.
3. A queue consumer downloads the object to an isolated ephemeral volume.
4. `nexus-replay-worker /private/path/file.StormReplay` performs cheap validation in the parent process.
5. The parent launches `nexus_replay.child` with a 30-second timeout, a reduced environment, and best-effort CPU, address-space, output-file, and open-file limits.
6. The child validates the file again, opens the MPQ archive, chooses the protocol from the replay's base build, and emits one bounded JSON object.
7. A trusted callback updates `matches.replay_metadata`, `evidence_files.validation_status`, and `evidence_files.parser_status`. It does not currently reconcile `match_players`. The callback must authenticate with `REPLAY_PROCESSOR_WEBHOOK_SECRET` and must never accept public browser credentials.
8. The ephemeral copy is deleted. The original private object is unchanged.

Production workers should additionally run as an unprivileged user in a read-only container with no outbound network, a temporary writable volume, seccomp/AppArmor, queue-level retries, and platform-enforced CPU and memory limits. Python `resource` limits are defense in depth, not a complete sandbox.

## Extracted fields

The initial worker returns:

- SHA-256 and byte size of the exact input;
- replay and base build versions;
- UTC match date when `replay.details.m_timeUTC` is valid;
- localized map name from `replay.details.m_title`;
- raw elapsed game loops, retained without interpreting them as reliable match duration;
- displayed player name, localized hero, team, outcome, raw region code, and toon handle when present;
- parser name/version and explicit limitations.

Null is returned when a field cannot be established. In particular, the MVP does not infer game mode from ambiguous attributes, invent a BattleTag discriminator, map a display name to a real person, or classify behavior.

## Local usage

```bash
cd replay_processor
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e .
nexus-replay-worker --pretty /private/path/example.StormReplay
```

After installing the pinned package, run the validation and metadata-helper tests:

```bash
PYTHONPATH=src python -m unittest discover -s tests -v
```

## Failure behavior

Failures are structured and non-destructive:

- `invalid_replay`: empty, oversized, missing, wrong MPQ user-data signature, invalid embedded-header offset, or missing embedded MPQ archive;
- `unsupported_build`: no decoder for the base build;
- `corrupt_or_unsupported`: required archive content cannot be decoded;
- `timeout`: the child exceeds 30 seconds;
- `output_limit`: metadata exceeds the 2 MB parent limit;
- `parser_error` or `invalid_parser_output`: unexpected isolated-worker failure.

The database should store the error code and a reviewer-safe message. Stack traces, filesystem paths, credentials, and raw parser exceptions must remain in private worker logs.

## Known limitations

- A valid MPQ user-data header and embedded archive signature prove only that the container resembles a StormReplay; they do not prove authenticity.
- Builds newer than `96477` are unsupported by the pinned upstream decoder. The November 24, 2026 live build is [`98746`](https://us.version.battle.net/v2/products/hero/versions), so current live replays fail closed until fixture-tested support is added.
- `mpyq` is an old dependency that trusts archive counts, offsets, sectors, and decompressed sizes. The subprocess and container limits are mandatory defenses against resource exhaustion.
- The worker is deliberately restricted to Python 3.11 because the pinned upstream loader is not Python 3.12 compatible.
- `m_timeUTC` and other replay fields are replay-supplied metadata, not trusted server timestamps.
- Header elapsed game loops are not published as match duration.
- Incomplete, custom, AI, observer, PTR, and unusual-team replays may have missing or undecided outcomes. Inconsistent team outcomes are returned as unknown.
- Map and hero text can be localized.
- Replay display names can be changed and can omit BattleTag discriminators.
- Toon handles are game identifiers, not real-world identities, and should remain private.
- Outcome and position data do not establish intent.
- `heroprotocol` does not provide game-balance data or high-level behavioral conclusions.
- Fog-of-war, pathing, coordinated behavior, and intent analysis are future research features requiring validated domain logic and human review.

