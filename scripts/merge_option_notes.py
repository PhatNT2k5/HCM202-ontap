"""Merge per-batch option notes (.cache/option_notes/*.json) into <HCM_DATA_DIR>/option_notes.json.

Each note explains why one distractor is wrong. Notes for unknown ids, missing
options or keyed answers are dropped with a warning so a data rebuild cannot
leave the UI pointing at the wrong option.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

BATCH_DIR = Path(".cache/option_notes")
# legacy-layout staging dir; scripts/migrate-data.ts copies it into src/data afterwards
DATA_DIR = Path(os.environ.get("HCM_DATA_DIR", ".cache/data"))
QUESTIONS = DATA_DIR / "questions.json"
OUTPUT = DATA_DIR / "option_notes.json"


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    questions = {q["id"]: q for q in json.loads(QUESTIONS.read_text(encoding="utf-8"))}
    merged: dict[str, dict[str, str]] = {}
    problems = 0

    for batch in sorted(BATCH_DIR.glob("*.json")):
        notes: dict[str, dict[str, str]] = json.loads(batch.read_text(encoding="utf-8"))
        for qid, by_letter in notes.items():
            question = questions.get(qid)
            if question is None:
                print(f"  WARNING {batch.name}: unknown id {qid}")
                problems += 1
                continue
            kept: dict[str, str] = {}
            for letter, text in by_letter.items():
                if letter not in question["options"] or letter in question["answer"]:
                    print(f"  WARNING {batch.name}: {qid} note for {letter} is not a distractor")
                    problems += 1
                    continue
                kept[letter] = text.strip()
            if kept:
                merged[qid] = dict(sorted(kept.items()))

    ordered = {qid: merged[qid] for qid in questions if qid in merged}
    OUTPUT.write_text(json.dumps(ordered, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"option notes: {len(ordered)} questions written to {OUTPUT}, {problems} problem(s) dropped")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
