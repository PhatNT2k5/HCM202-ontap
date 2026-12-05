"""Report explanation gaps after a data rebuild (ids and answer keys come from the data build).

Checks both files the quiz reads:
- explanations.json: why the keyed answer is right, one entry per question
- option_notes.json: why each distractor is wrong, one entry per wrong option
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path


# legacy-layout staging dir; scripts/migrate-data.ts copies it into src/data afterwards
DATA_DIR = Path(os.environ.get("HCM_DATA_DIR", ".cache/data"))


def load(name: str) -> dict:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    questions = {q["id"]: q for q in load("questions.json")}

    explanations: dict[str, str] = load("explanations.json")
    orphans = sorted(set(explanations) - set(questions))
    missing = len(set(questions) - set(explanations))
    for qid in orphans:
        print(f"  WARNING explanation for unknown id: {qid}")
    print(f"explanations: {len(explanations) - len(orphans)}/{len(questions)} questions covered, {missing} missing")

    notes: dict[str, dict[str, str]] = load("option_notes.json")
    distractors = [
        (qid, letter)
        for qid, q in questions.items()
        for letter in q["options"]
        if letter not in q["answer"]
    ]
    uncovered = [(qid, letter) for qid, letter in distractors if letter not in notes.get(qid, {})]
    for qid, by_letter in notes.items():
        question = questions.get(qid)
        if question is None:
            print(f"  WARNING option notes for unknown id: {qid}")
            continue
        for letter in by_letter:
            if letter in question["answer"]:
                print(f"  WARNING {qid}: note for {letter}, which is now a keyed answer")
    for qid, letter in uncovered[:20]:
        print(f"  missing option note: {qid} {letter}")
    print(f"option notes: {len(distractors) - len(uncovered)}/{len(distractors)} wrong options covered")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
