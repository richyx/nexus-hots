# Evidence Guidelines

## Safety comes before collection

NEXUS exists to support careful research into recurring gameplay-integrity and matchmaking concerns. It must not be used to expose, shame, threaten, harass, rank, blacklist, or mobilize others against a player.

A submission is an unverified research record. It is not proof of wrongdoing, a moderation decision, or permission to publish an accusation. More submissions, more files, or more contributors do not by themselves establish intent, account ownership, identity, or a rule violation.

Do not submit material if doing so would create an immediate safety risk, violate applicable law, breach a platform rule, expose a private person, or interfere with an active official investigation. Use the relevant platform's safety or emergency process for imminent threats; NEXUS is not an emergency response system.

## The three layers

Every record and review should keep these layers visibly separate.

### 1. Observation

An observation states what another reviewer can locate in the source material without adopting the contributor's theory.

Good observations are:

- Specific about timestamps and source.
- Limited to visible or reproducible events.
- Neutral about motive and identity.
- Honest about missing context and uncertainty.

Examples:

- “At 08:12, the displayed hero enters the allied Hall of Storms and remains there until 11:47.”
- “At 06:14, the hero changes path before the opponent becomes visible in the recorded vision state.”
- “The same three displayed identifiers appear in the supplied post-match screens for three referenced matches.”

Avoid:

- “The player rage-quit.”
- “They obviously saw through fog.”
- “This person owns all three accounts.”

Those statements add interpretation that the source does not directly establish.

### 2. Interpretation or allegation

An interpretation explains what a contributor thinks the observation might mean. In the data model, submission topics and `hypothesis` belong here.

Every interpretation should:

- Use uncertainty language such as “suspected,” “may,” or “consistent with.”
- Name plausible alternatives.
- Avoid claims about a real-world person or account owner.
- Avoid legal, medical, diagnostic, or character judgments.
- Stay proportional to the available evidence.

For example: “The contributor suspects intentional non-participation. Connection loss, interruption, or client failure remain possible.”

An allegation remains an allegation even if it is repeated. Multiple reports can originate from one match, one social group, copied material, or the same mistaken premise.

### 3. Finding or conclusion

A finding requires a defined process, independent reviewers, documented criteria, conflict checks, consideration of alternatives, and a correction/appeal path. It should state exactly what was and was not established.

The current MVP does not implement that process and must not label a record as a finding. In particular:

- `in_review` is a workflow state.
- `corroborated` means evidence or an observation may be supported by another record; it is not a guilt determination.
- `closed` does not imply exoneration or culpability.
- A parser result, anomaly score, category count, or reviewer note is not automatically a finding.

## What may be collected

Collect only what is necessary to review the stated gameplay event:

- Original StormReplay files.
- Screenshots or short recordings of relevant in-game state.
- Match date, approximate time, region, map, mode, and reliable match ID when available.
- Displayed in-game identifiers exactly as shown.
- Relevant heroes, party context, and precise timestamps.
- A factual observation, a bounded explanation of what the evidence demonstrates, and an optional hypothesis.
- HTTP/HTTPS links to evidence that the contributor is permitted to share.

Prefer original source files over recompressed, edited, or reposted copies. If a file is edited for redaction, retain a private original only when there is a legitimate, approved need, and label the redacted derivative clearly.

Do not collect information merely because it is available.

## Prohibited or high-risk content

Do not submit or add:

- Real names, home or work addresses, phone numbers, personal email addresses, precise locations, family information, financial information, government identifiers, or other doxxing material.
- Attempts to identify the real person behind an account.
- Credentials, authentication tokens, private messages unrelated to the incident, or account-recovery information.
- Threats, slurs directed at a person, instructions to harass, or calls for mass reporting.
- Public accusation posts, “watch lists,” guilt scores, trust scores, or reputation rankings.
- Material obtained through unauthorized access, malware, coercion, or impersonation.
- Sexual content involving minors or any other illegal content. Do not upload it; follow applicable reporting requirements.
- Unrelated voice, face, desktop, browser, notification, contact, or chat data.
- Claims that a person has a medical condition, criminal intent, or protected characteristic.
- Synthetic or altered media presented as an original.

If prohibited content appears incidentally in otherwise relevant evidence, stop and redact or crop it before submission when doing so does not destroy the evidentiary context. If safe redaction is not possible, do not use the public intake path; request a restricted review process from the maintainers.

## Redaction and data minimization

Before upload:

1. Review the entire image or recording, not only the focal area.
2. Remove unrelated desktop areas, notifications, friend lists, direct messages, email addresses, voice chat, and bystander identifiers.
3. Limit clips to the shortest interval that preserves necessary before-and-after context.
4. Avoid including chat unless the exact chat is necessary to evaluate the event.
5. Replace external URLs with a safer source when the linked page exposes unrelated personal information.
6. Confirm that filenames do not contain real names, email addresses, or local filesystem paths.

Do not redact evidence in a way that changes the event, hides contrary context, or implies that a derivative is the untouched original. Record what was removed and why.

Hashing or replacing a displayed identifier does not automatically make a record anonymous. Match timing, teammates, chat, and linked media can still identify people.

## Writing a submission

### Incident summary

Give enough neutral context for a reviewer to understand the match and why the event was preserved. Do not lead with a verdict.

### Observed facts

Describe actions, positions, timing, visible state, and outcomes. Use timestamps. Quote only the minimum necessary text and mark uncertain transcription.

### What the evidence demonstrates

State the source's actual scope. For example, a screenshot can establish one captured state but usually not what happened before or after. A replay can represent recorded game state but may not establish network conditions, who controlled an account, or off-platform coordination.

### Hypothesis

Label suspicion as suspicion and include alternatives. It is acceptable to leave the hypothesis empty.

### Topics

Choose only topics necessary to route review. Topics are allegations, not tags for public search or conclusions.

### External links

Use stable, access-controlled links where possible. A link can change after submission and is not content-addressed by the current system. Do not link to public call-out threads or material that encourages harassment.

## Source-specific cautions

### Replays

Replays are generally stronger for timing, pathing, position, team composition, and recorded vision state. They do not by themselves establish the identity or intent of the person controlling an account. Parser output can be incomplete or wrong and must be reproducible against a preserved checksum and parser version.

The repository includes a bounded metadata parser and authenticated result callback, but no queue consumer or private-Storage downloader invokes them automatically. Submitted replays remain queued unless that orchestration is provided. The parser extracts match facts only and does not classify behavior.

### Screenshots

Screenshots show a bounded frame. They can be cropped, edited, or missing surrounding context. Preserve relevant UI, timestamps, and provenance, but redact unrelated data.

### Video

Video can preserve sequence and context but may expose voice, desktop notifications, or unrelated people. Review the full clip and minimize its duration. Re-encoding can alter metadata and checksum.

### External URLs

External content can disappear or change and can reveal a viewer's identity to the host. Reviewers should not assume permanence, authenticity, or safe access. The current application stores the URL but does not archive or checksum the remote content.

## Reviewer conduct

Reviewers must:

- Disclose personal involvement, conflicts, prior disputes, or close relationships.
- Recuse when impartial review is not credible.
- Access evidence only for authorized review.
- Avoid downloading evidence to unmanaged devices.
- Never share signed URLs, object paths, screenshots, or copied narrative outside the approved workspace.
- Test alternative explanations and look for exculpatory context.
- Record uncertainty and the limits of each source.
- Keep submissions, matches, contributors, files, and identifiers as distinct counting units.
- Avoid identity inference, fuzzy name merging, and cross-region account linkage.
- Escalate prohibited content or credible threats through an approved safety process.

Review should be reproducible: another authorized reviewer should be able to locate the same timestamps and understand how the reviewer moved from source to statement.

## Corroboration

Corroboration should mean that an independently sourced record supports a specific observation, not that multiple people agree with an accusation.

Before calling evidence corroborating, ask:

- Does it refer to the same reliably identified match or event?
- Is it genuinely independent, or copied from the same source?
- Does it add source information, or only repeat a claim?
- Does it support the observation, the interpretation, or both?
- Is contradictory evidence present?

One replay and multiple clips derived from that replay are multiple files but not multiple independent events. Two submissions from one contributor are not two independent contributors. Several submissions tied to one match remain one match.

## No public accusations or mobilization

Do not use NEXUS records to:

- Name and shame a player.
- Contact a player's employer, family, teammates, or community.
- Encourage mass reporting, brigading, exclusion, or retaliation.
- Publish raw evidence, private links, reviewer notes, or submitter details.
- Present a displayed identifier as a verified real-world person.
- Create a searchable public player dossier.

If aggregate research is eventually approved, it must use governance safeguards described in [Roadmap](roadmap.md): minimum cohort sizes, redaction, disclosure review, correction channels, and explicit prevention of re-identification.

## Corrections and withdrawal

Accuracy requires visible correction, not silent rewriting.

When a contributor or reviewer identifies a material error:

1. Stop any pending publication or downstream use.
2. Preserve the original source and record; do not alter the evidence to match the correction.
3. Record what was wrong, why it was wrong, when it was corrected, and who authorized the change.
4. Update the interpretation or workflow state without erasing contradictory history.
5. Re-run any affected aggregate analysis.
6. Notify authorized people who relied on the incorrect statement.
7. Remove or further restrict unnecessary personal data where retention is no longer justified.

When evidence concerns the wrong displayed identifier or match, quarantine the association until reviewed. Do not “fix” it by transferring an allegation to another identifier without a fresh evidentiary basis.

The current MVP has no contributor correction form, appeal workflow, correction table, withdrawal endpoint, or complete update audit trail. Production use requires an operational contact and manual correction procedure until Phase 3 controls are implemented.

## Retention and access

Private by default does not mean risk-free. Operators should define, before accepting real evidence:

- Who may access each class of data.
- How reviewer access is approved and revoked.
- Retention periods for originals, upload sessions, IP-derived hashes, narratives, and audit records.
- How expired and abandoned uploads are deleted.
- How legal requests, contributor withdrawal, security incidents, and account deletion are handled.
- How backups and local reviewer copies are controlled.

The current migration does not implement automatic retention, upload cleanup, legal hold, object versioning, or immutable storage.

## Publication threshold

No individual-level record should be public under the current system.

Future aggregate publication should proceed only when:

- The research question has a documented public-interest purpose.
- Independent review and appeal controls are operating.
- Data minimization and re-identification risk have been assessed.
- Small cohorts and unique combinations are suppressed.
- Findings distinguish measured observations from interpretation.
- Methods, limitations, conflicts, and correction history are disclosed.
- A governance body explicitly approves the release.

When safety and transparency conflict, publish less.
