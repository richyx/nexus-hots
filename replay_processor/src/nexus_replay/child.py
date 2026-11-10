"""Resource-limited parser child process. Do not invoke directly from web code."""

from __future__ import annotations

import argparse
import json
import sys
from typing import Any

from .parser import ReplayParseError, UnsupportedReplayBuild, extract_metadata
from .validation import ReplayValidationError, validate_replay


def failure(code: str, message: str) -> dict[str, Any]:
    return {
        "status": "failed",
        "error": {
            "code": code,
            "message": message,
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Internal Nexus replay parser child")
    parser.add_argument("replay")
    args = parser.parse_args()

    try:
        result = extract_metadata(validate_replay(args.replay))
    except ReplayValidationError as exc:
        result = failure("invalid_replay", str(exc))
    except UnsupportedReplayBuild as exc:
        result = failure("unsupported_build", str(exc))
    except ReplayParseError as exc:
        result = failure("corrupt_or_unsupported", str(exc))
    except Exception:
        # Do not leak parser internals, filesystem paths, or stack traces to a
        # public caller. Worker logs should capture exception details privately.
        result = failure("parser_error", "Replay parsing failed unexpectedly.")

    json.dump(result, sys.stdout, ensure_ascii=False, separators=(",", ":"))
    sys.stdout.write("\n")
    return 0 if result["status"] == "complete" else 2


if __name__ == "__main__":
    raise SystemExit(main())

