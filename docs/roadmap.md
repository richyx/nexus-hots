# Roadmap

## Roadmap principles

NEXUS should advance only when the safety and governance controls for a phase are operating, not merely designed. Later phases must not turn submission volume, parser output, or reviewer agreement into automated guilt.

Across every phase:

- Evidence remains private by default.
- Observations, allegations, and findings remain distinct.
- Submissions, files, contributors, matches, and observed identifiers are counted separately.
- Similar identifiers are not identity-merged.
- Source evidence is preserved while derived data remains reproducible.
- Corrections, contrary evidence, and uncertainty are first-class.
- Synthetic data is used for development and demonstrations.

## Current foundation — Phase 1 MVP

Implemented now:

- Structured public intake with separate observation, evidence-basis, and hypothesis fields.
- Browser file classification, SHA-256 calculation, direct signed upload, and actual upload progress.
- Private Supabase Storage and reviewer read policy.
- Server-side comparison of submitted header signatures and upload-session metadata.
- Deduplicated observed identifiers and matches using bounded keys.
- Evidence, identifier, and match research views.
- Supabase Auth session protection and reviewer-profile RLS.
- Fixed-window intake rate limits.
- A standalone Python replay metadata extractor with duplicate validation, SHA-256, a resource-limited child process, and bounded factual output.
- A bearer-authenticated callback that checks a successful worker checksum, records parser state, stores match metadata, and writes an audit event.
- A local replay-first Inspector using HeroesDecode 1.6.0, player selection, factual signal cards, report-local review priority, and private blind demo decisions.
- Private inspection report, player, signal, and blind-decision tables with no public-read policies.
- Synthetic TypeScript demo data and SQL seed data.

Required hardening before accepting sensitive production evidence at scale:

- Add durable orchestration that downloads the exact queued private object, runs the implemented processor, and delivers its result to the callback.
- Compare the worker's byte size as well as checksum, and independently verify non-replay uploads.
- Quarantine objects until validation completes.
- Add malware/archive safety checks and abandoned-upload cleanup.
- Integrate bot protection or an equivalent abuse control.
- Add reviewer evidence access UI using short-lived, audited read authorization.
- Add complete audit coverage for reviewer mutations.
- Add API, Auth, RLS, Storage, and end-to-end tests.
- Define incident response, retention, deletion, legal request, and reviewer-access procedures.

## Phase 2 — Replay analysis and patterns

### Goal

Turn private replays into reproducible, reviewable event data and carefully bounded aggregate patterns. Parser output is derived evidence, not a finding.

### Replay worker boundary

- Introduce a durable queue around the existing isolated processor and callback.
- Move the implemented local HeroesDecode adapter behind the durable worker boundary; retain pinned `heroprotocol` as an exact-build reference decoder and differential canary.
- Require a consented regression replay and explicit compatibility decision for every newly observed build. Never treat nearest-protocol fallback as exact support.
- Give the worker least-privilege access to one requested object at a time.
- Rotate the existing callback bearer secret or replace it with workload identity; do not reuse the service-role key in an exposed worker.
- Recompute SHA-256, stored byte size, and magic bytes before parsing.
- Preserve the implemented timeout and best-effort CPU, memory, file, descriptor, and output limits, then add production container and archive-expansion limits.
- Make jobs idempotent by evidence ID, checksum, and parser version.
- Store parser version, input checksum, timestamps, status, structured errors, and retry history.
- Preserve originals and write derived artifacts separately.

### Replay-derived data

- Persist and reconcile the existing build, raw elapsed loops, map, roster, hero, team, result, and toon-handle output without silently overwriting submitted context. Derive duration only from validated event-level logic.
- Add game mode and timeline events only through separately validated decoders; the current processor deliberately returns no inferred game mode.
- Record vision state, position, actions, disconnect/reconnect indicators, deaths, inactivity intervals, and other measurable events only when supported by the format.
- Attach provenance to every derived field: source file, parser version, and extraction rule.
- Represent missing, ambiguous, unsupported, and contradictory values explicitly.
- Add reviewer controls to compare parser output with source timestamps.

### Pattern analysis

- Build patterns around matches and events, not player reputation scores.
- Keep event frequency, match frequency, contributor frequency, and evidence availability separate.
- Require minimum sample sizes and report denominator, coverage, and missingness.
- Test benign alternatives such as disconnection, client failure, skill differences, unusual strategy, and incomplete replay state.
- Measure duplicate-source dependence so one replay cannot masquerade as independent corroboration.
- Version every heuristic and make prior outputs reproducible.
- Prohibit automated labels such as “cheater,” “griefer,” “smurf,” or “guilty.”

### Phase 2 deliverables

- Post-upload independent file verification and quarantine states.
- Worker queue/download orchestration around the existing parser, plus retry/dead-letter handling and operational alerts.
- Versioned derived replay schema and parser test corpus using synthetic or legally redistributable fixtures.
- Internal event timeline and source-comparison tools.
- Aggregate pattern notebooks or internal dashboards with explicit uncertainty.
- Data-quality reporting for parser failures, unsupported builds, and missing fields.

### Phase 2 exit criteria

- Security review of untrusted replay parsing is complete.
- Every derived value can be traced to a private source checksum and parser version.
- Reprocessing is deterministic or documented where it is not.
- Failed and unsupported replays do not silently become negative evidence.
- Pattern outputs cannot create or expose player-level guilt scores.
- Retention, access, and incident-response procedures are operating.

## Phase 3 — Independent reviewers and appeals

### Goal

Create a governed human review process that can produce bounded internal findings, document disagreement, correct errors, and hear appeals without exposing submitters or subjects to harassment.

### Reviewer governance

- Define reviewer eligibility, training, confidentiality, conflicts, recusal, and removal.
- Separate reviewer, senior reviewer, safety responder, and administrator capabilities.
- Require least-privilege access and periodic access review.
- Record assignment and access without exposing submitter identity unnecessarily.
- Prevent a contributor from reviewing their own submission.
- Provide calibrated examples that distinguish observation, interpretation, corroboration, and finding.

### Review workflow

- Introduce cases that can group related submissions without erasing source independence.
- Assign at least two independent reviewers for any potential finding.
- Use structured criteria, not free-form votes or simple majority labels.
- Require reviewers to cite source timestamps, evaluate alternatives, and state confidence and limits.
- Record agreement, disagreement, abstention, recusal, and requests for more evidence.
- Treat contradictory and exculpatory evidence as first-class case material.
- Make `corroborated` explicitly about evidence or observation, never culpability.
- Prevent workflow status from automatically triggering publication or platform reporting.

### Corrections and appeals

- Add append-only correction records linked to the affected statement, evidence, analysis, and publication.
- Provide a secure correction channel for contributors.
- Provide a privacy-preserving notice and appeal channel for an affected account holder without requiring public identity disclosure.
- Allow new evidence, mistaken-match claims, parser challenges, and conflict concerns.
- Assign appeals to reviewers who did not make the original decision.
- Track deadlines, outcomes, rationale, and downstream analyses requiring recomputation.
- Support withdrawal or restriction where policy permits while preserving necessary audit history.

### Audit and quality

- Audit evidence access, signed read authorization, review changes, exports, corrections, and appeal actions.
- Make audit records append-only to ordinary application roles.
- Sample completed reviews for consistency and bias.
- Measure reviewer agreement by criterion, not as proof of truth.
- Publish internal quality metrics on reversals, corrections, unresolved disagreement, and review latency.

### Phase 3 deliverables

- Case, assignment, decision, conflict, correction, and appeal schemas.
- Reviewer work queue and source-linked review interface.
- Role-specific authorization and a dedicated forbidden state.
- Audited short-lived evidence access.
- Contributor correction intake and affected-party appeal intake.
- Written reviewer handbook, conflict policy, escalation policy, and quality-audit process.

### Phase 3 exit criteria

- No single reviewer can create a final finding.
- Affected records can be corrected and appealed through tested workflows.
- Reviewer conflicts and access are auditable.
- Findings state bounded claims, evidence, alternatives, uncertainty, and excluded claims.
- Reversals and corrections propagate to dependent analysis.
- Safety and privacy review approves the workflow for limited operation.

## Phase 4 — Governed public research and accountability resources

### Goal

Publish carefully governed aggregate research and accountability resources that help the community understand systemic patterns without creating public player dossiers or accusation tools.

### Governance before publication

- Establish a multidisciplinary publication review group covering research quality, privacy, safety, security, and community impact.
- Define approved research questions and prohibited individual-level uses.
- Require documented public-interest benefit and data-minimization analysis.
- Complete re-identification and harassment-risk review for each release.
- Record approval, conflicts, minority concerns, expiry/review date, and correction owner.
- Give Phase 3 corrections and appeals a way to stop or amend dependent publication.

### Public research

- Publish aggregate methods, denominators, coverage, uncertainty, known bias, and missingness.
- Use minimum cohort sizes and suppress rare combinations.
- Aggregate across time, region, mode, or event type only when the result cannot identify a player or small group.
- Distinguish direct measurements, model/parser outputs, interpretations, and approved findings.
- Release synthetic or privacy-reviewed examples instead of raw evidence.
- Version datasets and reports and maintain a visible correction history.
- Avoid claims about prevalence when submission and evidence availability are self-selected.

### Accountability resources

- Publish methodology, governance policies, reviewer standards, conflict rules, and correction/appeal procedures.
- Publish aggregate transparency reports on intake, review, access, retention, corrections, appeals, and security incidents.
- Provide a public corrections log that does not repeat harmful allegations or identifying details.
- Provide safe channels for researchers, contributors, affected parties, and security reporters.
- Document what NEXUS cannot observe and what conclusions its data cannot support.
- Offer export documentation only for approved aggregate resources; never expose private object paths or individual case APIs.

### Explicit prohibitions

Phase 4 does not include:

- A public searchable player or BattleTag database.
- Raw replay, screenshot, video, submitter, IP-derived, reviewer-note, or case-level publication.
- Player guilt, risk, trust, or reputation scores.
- Automated reporting or enforcement against accounts.
- Lists designed for exclusion, targeting, or mass reporting.
- Identity inference or linkage to real-world people.
- Publication of small cohorts that can be reverse identified.

### Phase 4 deliverables

- Publication governance charter and release checklist.
- Privacy and re-identification review process.
- Aggregate research portal with versioned methodology and limitations.
- Transparency reports, correction history, and appeal/correction contact channels.
- Data dictionary for approved aggregate fields.
- Monitoring for misuse, re-identification attempts, and harassment spillover.

### Phase 4 exit criteria

- Phase 3 review, correction, and appeal systems have operated successfully for a defined evaluation period.
- Every public metric has a named owner, provenance, denominator, uncertainty statement, and correction path.
- Independent privacy and safety review finds residual risk acceptable.
- Releases can be withdrawn or corrected quickly.
- Public resources have been tested against re-identification and foreseeable abuse.
- Governance can stop publication even when a result is technically ready.

## Out of scope unless governance changes

The following are not roadmap goals:

- Public blacklists.
- Community guilt voting.
- Automated sanctions.
- Mass-report coordination.
- Real-world identity resolution.
- Commercial player-risk scoring.
- Unreviewed public evidence archives.

Any proposal in these areas conflicts with the current mission and requires an explicit, public governance reconsideration rather than an ordinary feature request.
