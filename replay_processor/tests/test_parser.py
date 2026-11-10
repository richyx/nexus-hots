from __future__ import annotations

import unittest
from datetime import UTC, datetime

from nexus_replay.parser import (
    WINDOWS_EPOCH_OFFSET,
    WINDOWS_TICKS_PER_SECOND,
    _outcomes_are_coherent,
    _result,
    _text,
    _windows_filetime,
)


class ReplayMetadataHelpersTests(unittest.TestCase):
    def test_converts_plausible_windows_filetime(self) -> None:
        timestamp = datetime(2020, 1, 2, 3, 4, 5, tzinfo=UTC)
        filetime = (
            int(timestamp.timestamp()) * WINDOWS_TICKS_PER_SECOND
            + WINDOWS_EPOCH_OFFSET
        )

        self.assertEqual(_windows_filetime(filetime), "2020-01-02T03:04:05+00:00")

    def test_rejects_implausible_windows_filetime(self) -> None:
        self.assertIsNone(_windows_filetime(WINDOWS_EPOCH_OFFSET))

    def test_maps_only_decided_outcomes(self) -> None:
        self.assertEqual(_result(1), "win")
        self.assertEqual(_result(2), "loss")
        self.assertIsNone(_result(0))
        self.assertIsNone(_result(99))

    def test_sanitizes_and_bounds_replay_text(self) -> None:
        self.assertEqual(_text(b"Map\x00Name\n"), "MapName")
        self.assertEqual(len(_text("x" * 400) or ""), 256)

    def test_accepts_opposite_team_outcomes(self) -> None:
        players = [
            {"is_observer": False, "team": 1, "result": "win"},
            {"is_observer": False, "team": 2, "result": "loss"},
        ]
        self.assertTrue(_outcomes_are_coherent(players))

    def test_rejects_same_outcome_for_both_teams(self) -> None:
        players = [
            {"is_observer": False, "team": 1, "result": "win"},
            {"is_observer": False, "team": 2, "result": "win"},
        ]
        self.assertFalse(_outcomes_are_coherent(players))


if __name__ == "__main__":
    unittest.main()

