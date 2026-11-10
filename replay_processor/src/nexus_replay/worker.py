"""Queue-friendly replay worker with a subprocess security boundary."""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

from .validation import ReplayValidationError, validate_replay

PARSER_TIMEOUT_SECONDS = 30
MAX_STDOUT_BYTES = 2 * 1024 * 1024


def _resource_limits() -> None:
    """Apply best-effort Unix limits before importing the parser and mpyq."""

    try:
        import resource

        resource.setrlimit(resource.RLIMIT_CPU, (20, 20))
        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024, 512 * 1024 * 1024))
        resource.setrlimit(resource.RLIMIT_FSIZE, (4 * 1024 * 1024, 4 * 1024 * 1024))
        resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
        os.umask(0o077)
    except (ImportError, OSError, ValueError):
        # Container-level CPU, memory, filesystem, and seccomp limits remain
        # mandatory in production; this hook is defense in depth.
        pass


def _failure(code: str, message: str) -> dict[str, Any]:
    return {"status": "failed", "error": {"code": code, "message": message}}


def process_replay(path_value: str | Path) -> dict[str, Any]:
    try:
        replay = validate_replay(path_value)
    except (ReplayValidationError, OSError) as exc:
        return _failure("invalid_replay", str(exc))

    environment = {
        key: value
        for key, value in os.environ.items()
        if key in {"PATH", "PYTHONPATH", "LANG", "LC_ALL"}
    }

    try:
        with tempfile.TemporaryDirectory(prefix="nexus-replay-") as working_directory:
            completed = subprocess.run(
                [sys.executable, "-m", "nexus_replay.child", str(replay.path)],
                cwd=working_directory,
                env=environment,
                capture_output=True,
                timeout=PARSER_TIMEOUT_SECONDS,
                check=False,
                preexec_fn=_resource_limits if os.name == "posix" else None,
            )
    except subprocess.TimeoutExpired:
        return _failure("timeout", "Replay parsing exceeded the 30 second limit.")
    except OSError:
        return _failure("worker_error", "Replay parser process could not be started.")

    if len(completed.stdout) > MAX_STDOUT_BYTES:
        return _failure("output_limit", "Replay parser returned too much metadata.")

    try:
        result = json.loads(completed.stdout.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return _failure("invalid_parser_output", "Replay parser returned invalid output.")

    if not isinstance(result, dict) or result.get("status") not in {"complete", "failed"}:
        return _failure("invalid_parser_output", "Replay parser returned an unknown status.")
    return result


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate and extract factual metadata from a .StormReplay file."
    )
    parser.add_argument("replay", help="Path to a private .StormReplay file")
    parser.add_argument("--pretty", action="store_true", help="Pretty-print JSON output")
    args = parser.parse_args()

    result = process_replay(args.replay)
    json.dump(
        result,
        sys.stdout,
        ensure_ascii=False,
        indent=2 if args.pretty else None,
        separators=None if args.pretty else (",", ":"),
    )
    sys.stdout.write("\n")
    return 0 if result.get("status") == "complete" else 2


if __name__ == "__main__":
    raise SystemExit(main())

