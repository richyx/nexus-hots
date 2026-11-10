"""Low-level heroprotocol adapter.

This module runs only in the resource-limited child process started by
``nexus_replay.worker``. Keep policy and behavior classification out of this
layer; it should return source-derived metadata or an explicit null.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import mpyq
from heroprotocol import __version__ as heroprotocol_version
from heroprotocol.versions import build, latest

from .validation import ValidatedReplay

WINDOWS_EPOCH_OFFSET = 116_444_736_000_000_000
WINDOWS_TICKS_PER_SECOND = 10_000_000
EARLIEST_PLAUSIBLE_MATCH = datetime(2015, 1, 1, tzinfo=UTC)


class ReplayParseError(RuntimeError):
    """Base error for corrupt or unsupported replay content."""


class UnsupportedReplayBuild(ReplayParseError):
    """The installed heroprotocol release has no decoder for this build."""


def _text(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, bytes):
        decoded = value.decode("utf-8", errors="replace")
    else:
        decoded = str(value)
    return "".join(
        character
        for character in decoded
        if ord(character) >= 32 and ord(character) != 127
    )[:256]


def _windows_filetime(value: Any) -> str | None:
    if not isinstance(value, int) or value <= WINDOWS_EPOCH_OFFSET:
        return None
    seconds = (value - WINDOWS_EPOCH_OFFSET) / WINDOWS_TICKS_PER_SECOND
    try:
        converted = datetime.fromtimestamp(seconds, tz=UTC)
    except (OverflowError, OSError, ValueError):
        return None
    if not (
        EARLIEST_PLAUSIBLE_MATCH
        <= converted
        <= datetime.now(tz=UTC) + timedelta(days=366)
    ):
        return None
    return converted.isoformat()


def _toon_handle(toon: Any) -> str | None:
    if not isinstance(toon, dict):
        return None
    required = ("m_region", "m_programId", "m_realm", "m_id")
    if not all(key in toon for key in required):
        return None
    program = _text(toon["m_programId"])
    return f"{toon['m_region']}-{program}-{toon['m_realm']}-{toon['m_id']}"


def _result(value: Any) -> str | None:
    if value == 1:
        return "win"
    if value == 2:
        return "loss"
    return None


def _outcomes_are_coherent(players: list[dict[str, Any]]) -> bool:
    team_results: dict[int, set[str]] = {}
    for player in players:
        if player["is_observer"]:
            continue
        team = player["team"]
        result = player["result"]
        if isinstance(team, int) and isinstance(result, str):
            team_results.setdefault(team, set()).add(result)

    if any(len(results) != 1 for results in team_results.values()):
        return False
    decided = {next(iter(results)) for results in team_results.values() if results}
    return len(team_results) < 2 or decided == {"win", "loss"}


def extract_metadata(replay: ValidatedReplay) -> dict[str, Any]:
    try:
        with replay.path.open("rb") as replay_file:
            archive = mpyq.MPQArchive(replay_file, listfile=False)
            header_content = archive.header["user_data_header"]["content"]
            header = latest().decode_replay_header(header_content)
            base_build = header.get("m_version", {}).get("m_baseBuild")
            if not isinstance(base_build, int):
                raise ReplayParseError("Replay header has no numeric base build.")
            try:
                protocol = build(base_build)
            except Exception as exc:
                raise UnsupportedReplayBuild(
                    f"Replay build {base_build} is not supported by the pinned heroprotocol."
                ) from exc

            details_blob = archive.read_file("replay.details")
            if not details_blob:
                raise ReplayParseError("Replay archive is missing replay.details.")
            details = protocol.decode_replay_details(details_blob)
    except ReplayParseError:
        raise
    except Exception as exc:
        raise ReplayParseError("Could not decode replay container.") from exc

    raw_players = details.get("m_playerList")
    if not isinstance(raw_players, list) or not raw_players or len(raw_players) > 20:
        raise ReplayParseError("Replay has a missing or implausibly large player list.")
    players = []
    for player in raw_players:
        if not isinstance(player, dict):
            continue
        team_id = player.get("m_teamId")
        is_observer = bool(player.get("m_observe"))
        players.append(
            {
                "display_name": _text(player.get("m_name")),
                "hero": _text(player.get("m_hero")),
                "team": team_id + 1 if team_id in (0, 1) and not is_observer else None,
                "result": None if is_observer else _result(player.get("m_result")),
                "toon_handle": _toon_handle(player.get("m_toon")),
                "region_code": (
                    player.get("m_toon", {}).get("m_region")
                    if isinstance(player.get("m_toon"), dict)
                    else None
                ),
                "is_observer": is_observer,
                "control": (
                    player.get("m_control")
                    if isinstance(player.get("m_control"), int)
                    else None
                ),
            }
        )

    if not players:
        raise ReplayParseError("Replay has no decodable player records.")

    elapsed_loops = header.get("m_elapsedGameLoops")
    outcomes_coherent = _outcomes_are_coherent(players)
    if not outcomes_coherent:
        for player in players:
            player["result"] = None
    version = header.get("m_version", {})

    return {
        "status": "complete",
        "file": {
            "filename": Path(replay.path).name,
            "size": replay.size,
            "sha256": replay.sha256,
        },
        "parser": {
            "name": "Blizzard/heroprotocol",
            "version": ".".join(str(part) for part in heroprotocol_version),
            "base_build": base_build,
        },
        "replay_version": {
            "major": version.get("m_major"),
            "minor": version.get("m_minor"),
            "revision": version.get("m_revision"),
            "build": version.get("m_build"),
            "base_build": base_build,
            "elapsed_game_loops": (
                elapsed_loops if isinstance(elapsed_loops, int) else None
            ),
        },
        "match": {
            "date_utc_raw": (
                str(details.get("m_timeUTC"))
                if isinstance(details.get("m_timeUTC"), int)
                else None
            ),
            "date_utc": _windows_filetime(details.get("m_timeUTC")),
            "map": _text(details.get("m_title")),
            "game_mode": None,
            "duration_seconds": None,
        },
        "players": players,
        "limitations": [
            "Only exact replay builds present in the pinned heroprotocol are accepted.",
            "Game mode is not inferred unless a separately validated attribute decoder is added.",
            "Header elapsed game loops are preserved as raw metadata and are not treated as match duration.",
            *(
                []
                if outcomes_coherent
                else ["Player outcomes were inconsistent by team and were returned as unknown."]
            ),
            "Replay display names may omit a BattleTag discriminator and are not proof of real-world identity.",
            "Localized map and hero names are preserved as encoded by the replay.",
            "Decoded metadata describes match facts only; it does not classify behavior or intent.",
        ],
    }

