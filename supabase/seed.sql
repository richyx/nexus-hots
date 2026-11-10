-- Clearly synthetic demo data. No row refers to a real person or real allegation.

insert into public.observed_players(id, normalized_identifier, display_identifier, region)
values
  ('00000000-0000-4000-8000-000000000101', 'syntheticnova#1001', 'SyntheticNova#1001', 'NA'),
  ('00000000-0000-4000-8000-000000000102', 'demoraynor#2002', 'DemoRaynor#2002', 'KR'),
  ('00000000-0000-4000-8000-000000000103', 'examplevaleera#3003', 'ExampleValeera#3003', 'EU'),
  ('00000000-0000-4000-8000-000000000104', 'samplelucio#4004', 'SampleLucio#4004', 'KR')
on conflict do nothing;

insert into public.matches(
  id, external_match_id, match_date, region, map, game_mode, replay_metadata
)
values
  (
    '00000000-0000-4000-8000-000000000201',
    'DEMO-7A31-01',
    '2026-10-18T21:14:00Z',
    'NA',
    'Towers of Doom',
    'Storm League',
    '{"source":"synthetic_demo","duration_seconds":1184,"parser_status":"synthetic"}'
  ),
  (
    '00000000-0000-4000-8000-000000000202',
    'DEMO-7A31-02',
    '2026-10-22T19:42:00Z',
    'EU',
    'Infernal Shrines',
    'Quick Match',
    '{"source":"synthetic_demo","duration_seconds":986,"parser_status":"synthetic"}'
  ),
  (
    '00000000-0000-4000-8000-000000000203',
    'DEMO-7A31-03',
    '2026-10-27T03:08:00Z',
    'KR',
    'Dragon Shire',
    'ARAM',
    '{"source":"synthetic_demo","duration_seconds":721,"parser_status":"synthetic"}'
  )
on conflict do nothing;

insert into public.match_players(id, match_id, observed_player_id, hero, team, result)
values
  (
    '00000000-0000-4000-8000-000000000211',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000101',
    'Nova',
    1,
    'loss'
  ),
  (
    '00000000-0000-4000-8000-000000000212',
    '00000000-0000-4000-8000-000000000202',
    '00000000-0000-4000-8000-000000000103',
    'Valeera',
    1,
    'win'
  ),
  (
    '00000000-0000-4000-8000-000000000213',
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000000102',
    'Valla',
    1,
    'loss'
  )
on conflict do nothing;

insert into public.submissions(
  id,
  public_reference,
  submitter_alias,
  region,
  incident_categories,
  description,
  observed_facts,
  evidence_basis,
  hypothesis,
  status,
  created_at
)
values
  (
    '00000000-0000-4000-8000-000000000301',
    'NX-DEMO-1042',
    'Synthetic contributor A',
    'NA',
    array['afk_non_participation', 'griefing'],
    'Synthetic AFK example; no real player or allegation is represented.',
    'The recorded hero remains in the allied Hall of Storms from 08:12 until 11:47.',
    'The synthetic replay metadata and screenshot represent the hero location during that interval.',
    'The contributor interprets the inactivity as deliberate; intent is not established.',
    'in_review',
    '2026-10-19T14:05:00Z'
  ),
  (
    '00000000-0000-4000-8000-000000000302',
    'NX-DEMO-1047',
    'Synthetic contributor B',
    'NA',
    array['afk_non_participation'],
    'Second synthetic submission linked to the same match for deduplication testing.',
    'A clip represents the same hero stationary between 09:00 and 10:20.',
    'The clip independently represents part of the replay interval.',
    'No claim about motive is made.',
    'corroborated',
    '2026-10-20T18:22:00Z'
  ),
  (
    '00000000-0000-4000-8000-000000000303',
    'NX-DEMO-1051',
    'Synthetic contributor C',
    'EU',
    array['suspected_map_hacking'],
    'Synthetic suspicious-reaction example that is explicitly not proof.',
    'At 06:14 and 12:03, a hero changes path before an unseen opponent becomes visible.',
    'The replay permits review of vision, pathing, and context.',
    'The contributor suspects unavailable information; benign explanations remain possible.',
    'unverified',
    '2026-10-23T09:40:00Z'
  ),
  (
    '00000000-0000-4000-8000-000000000304',
    'NX-DEMO-1060',
    'Synthetic contributor D',
    'KR',
    array['intentional_feeding', 'griefing'],
    'Synthetic repeated-death example that separates event counts from interpretation.',
    'The hero records four deaths between 03:40 and 07:10 beyond allied structures.',
    'The replay represents positions, timing, allies, and outcomes.',
    'Intentional feeding is suspected; skill and connectivity are alternatives.',
    'in_review',
    '2026-10-28T12:16:00Z'
  )
on conflict do nothing;

insert into public.submission_players(submission_id, observed_player_id, relationship_description)
values
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000101', 'Primary observed identifier'),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000101', 'Primary observed identifier'),
  ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000103', 'Primary observed identifier'),
  ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000102', 'Primary observed identifier')
on conflict do nothing;

insert into public.submission_matches(submission_id, match_id, relationship_type)
values
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000201', 'reported_incident'),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000201', 'corroborates_same_match'),
  ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000202', 'reported_incident'),
  ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000203', 'reported_incident')
on conflict do nothing;

insert into public.evidence_files(
  id,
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
values
  (
    '00000000-0000-4000-8000-000000000401',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000201',
    'demo/synthetic-match-001.StormReplay',
    'synthetic-match-001.StormReplay',
    'application/x-stormreplay',
    'replay',
    1240000,
    repeat('a', 64),
    'valid',
    'complete'
  ),
  (
    '00000000-0000-4000-8000-000000000402',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000000201',
    'demo/synthetic-timeline.png',
    'synthetic-timeline.png',
    'image/png',
    'screenshot',
    860000,
    repeat('b', 64),
    'valid',
    null
  ),
  (
    '00000000-0000-4000-8000-000000000403',
    '00000000-0000-4000-8000-000000000302',
    '00000000-0000-4000-8000-000000000201',
    'demo/synthetic-clip.webm',
    'synthetic-clip.webm',
    'video/webm',
    'video',
    18400000,
    repeat('c', 64),
    'valid',
    null
  ),
  (
    '00000000-0000-4000-8000-000000000404',
    '00000000-0000-4000-8000-000000000303',
    '00000000-0000-4000-8000-000000000202',
    'demo/synthetic-match-002.StormReplay',
    'synthetic-match-002.StormReplay',
    'application/x-stormreplay',
    'replay',
    1180000,
    repeat('d', 64),
    'valid',
    'complete'
  ),
  (
    '00000000-0000-4000-8000-000000000405',
    '00000000-0000-4000-8000-000000000304',
    '00000000-0000-4000-8000-000000000203',
    'demo/synthetic-match-003.StormReplay',
    'synthetic-match-003.StormReplay',
    'application/x-stormreplay',
    'replay',
    1310000,
    repeat('e', 64),
    'valid',
    'complete'
  )
on conflict do nothing;

