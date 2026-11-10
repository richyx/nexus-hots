from __future__ import annotations

import hashlib
import tempfile
import unittest
from pathlib import Path

from nexus_replay.validation import (
    MAX_REPLAY_BYTES,
    ReplayValidationError,
    validate_replay,
)


def synthetic_replay_payload() -> bytes:
    archive_header_offset = 32
    return b"".join(
        [
            b"MPQ\x1b",
            (0).to_bytes(4, "little"),
            archive_header_offset.to_bytes(4, "little"),
            (16).to_bytes(4, "little"),
            b"\x00" * 16,
            b"MPQ\x1a",
            b"synthetic replay fixture",
        ]
    )


class ReplayValidationTests(unittest.TestCase):
    def test_accepts_mpq_user_data_signature_and_hashes_original(self) -> None:
        payload = synthetic_replay_payload()
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "synthetic.StormReplay"
            path.write_bytes(payload)

            validated = validate_replay(path)

            self.assertEqual(validated.size, len(payload))
            self.assertEqual(validated.sha256, hashlib.sha256(payload).hexdigest())

    def test_rejects_extension_only(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "not-a-replay.StormReplay"
            path.write_bytes(b"not an mpq archive")

            with self.assertRaisesRegex(ReplayValidationError, "MPQ"):
                validate_replay(path)

    def test_rejects_a_generic_mpq_archive(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "generic.mpq"
            path.write_bytes(b"MPQ\x1a" + b"\x00" * 32)

            with self.assertRaisesRegex(ReplayValidationError, "user-data"):
                validate_replay(path)

    def test_rejects_an_out_of_bounds_archive_header_offset(self) -> None:
        payload = b"".join(
            [
                b"MPQ\x1b",
                (0).to_bytes(4, "little"),
                (4096).to_bytes(4, "little"),
                (16).to_bytes(4, "little"),
                b"MPQ\x1a",
            ]
        )
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "bad-offset.StormReplay"
            path.write_bytes(payload)

            with self.assertRaisesRegex(ReplayValidationError, "offset"):
                validate_replay(path)

    def test_requires_an_archive_signature_at_the_declared_offset(self) -> None:
        payload = b"".join(
            [
                b"MPQ\x1b",
                (0).to_bytes(4, "little"),
                (32).to_bytes(4, "little"),
                (16).to_bytes(4, "little"),
                b"\x00" * 16,
                b"NOPE",
            ]
        )
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "missing-archive.StormReplay"
            path.write_bytes(payload)

            with self.assertRaisesRegex(ReplayValidationError, "MPQ archive"):
                validate_replay(path)

    def test_rejects_oversized_user_data(self) -> None:
        payload = b"".join(
            [
                b"MPQ\x1b",
                (0).to_bytes(4, "little"),
                (32).to_bytes(4, "little"),
                (2 * 1024 * 1024).to_bytes(4, "little"),
                b"\x00" * 16,
                b"MPQ\x1a",
            ]
        )
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "oversized-user-data.StormReplay"
            path.write_bytes(payload)

            with self.assertRaisesRegex(ReplayValidationError, "oversized"):
                validate_replay(path)

    def test_rejects_empty_files(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "empty.StormReplay"
            path.touch()

            with self.assertRaisesRegex(ReplayValidationError, "empty"):
                validate_replay(path)

    def test_documents_configured_size_limit(self) -> None:
        self.assertEqual(MAX_REPLAY_BYTES, 50 * 1024 * 1024)


if __name__ == "__main__":
    unittest.main()

