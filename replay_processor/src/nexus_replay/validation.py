"""Cheap checks performed before an untrusted replay reaches the parser."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path

MAX_REPLAY_BYTES = 50 * 1024 * 1024
MPQ_USER_DATA_SIGNATURE = b"MPQ\x1b"
MPQ_ARCHIVE_SIGNATURE = b"MPQ\x1a"
MPQ_USER_DATA_HEADER_SIZE = 16
MAX_USER_DATA_BYTES = 1024 * 1024


class ReplayValidationError(ValueError):
    """Raised when an input cannot be safely treated as a StormReplay."""


@dataclass(frozen=True)
class ValidatedReplay:
    path: Path
    size: int
    sha256: str


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as replay:
        for chunk in iter(lambda: replay.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def validate_replay(path_value: str | Path) -> ValidatedReplay:
    path = Path(path_value).resolve(strict=True)
    if not path.is_file():
        raise ReplayValidationError("Replay path must be a regular file.")

    size = path.stat().st_size
    if size <= 0:
        raise ReplayValidationError("Replay file is empty.")
    if size > MAX_REPLAY_BYTES:
        raise ReplayValidationError("Replay exceeds the 50 MB processing limit.")

    with path.open("rb") as replay:
        user_data_header = replay.read(MPQ_USER_DATA_HEADER_SIZE)
        if len(user_data_header) != MPQ_USER_DATA_HEADER_SIZE:
            raise ReplayValidationError("Replay is too short to contain an MPQ user-data header.")
        if user_data_header[:4] != MPQ_USER_DATA_SIGNATURE:
            raise ReplayValidationError("Replay does not have an MPQ user-data signature.")

        archive_header_offset = int.from_bytes(user_data_header[8:12], "little")
        user_data_size = int.from_bytes(user_data_header[12:16], "little")
        minimum_archive_offset = MPQ_USER_DATA_HEADER_SIZE + user_data_size
        if user_data_size > MAX_USER_DATA_BYTES:
            raise ReplayValidationError("Replay declares an oversized MPQ user-data header.")
        if not minimum_archive_offset <= archive_header_offset <= size - 4:
            raise ReplayValidationError("Replay has an invalid embedded MPQ header offset.")

        replay.seek(archive_header_offset)
        archive_signature = replay.read(4)
    if archive_signature != MPQ_ARCHIVE_SIGNATURE:
        raise ReplayValidationError(
            "Replay does not contain an MPQ archive at its declared header offset."
        )

    return ValidatedReplay(path=path, size=size, sha256=_sha256(path))

