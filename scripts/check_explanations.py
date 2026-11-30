"""Report explanation entries that no longer match a question id (ids come from the data build)."""
from __future__ import annotations

import json
import sys
from pathlib import Path


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ids = {q["id"] for q in json.loads(Path("src/data/questions.json").read_text(encoding="utf-8"))}
    explanations: dict[str, str] = json.loads(Path("src/data/explanations.json").read_text(encoding="utf-8"))
    orphans = sorted(set(explanations) - ids)
    missing = len(ids - set(explanations))
    for qid in orphans:
        print(f"  WARNING explanation for unknown id: {qid}")
    print(f"explanations: {len(explanations) - len(orphans)}/{len(ids)} questions covered, {missing} missing")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
