"""Merge the per-batch proof-reading files (.cache/review/fix_*.json) into scripts/question_fixes.json.

Later batches extend earlier ones: option fixes and replace-pairs for the same id are combined.
"""
from __future__ import annotations

import glob
import json
import sys
from pathlib import Path


def as_dict(fix: list | dict) -> dict:
    return {"replace": fix} if isinstance(fix, list) else dict(fix)


def merge(files: list[str]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for f in files:
        for qid, fix in json.loads(Path(f).read_text(encoding="utf-8")).items():
            cur, new = out.setdefault(qid, {}), as_dict(fix)
            if "question" in new:
                cur["question"] = new["question"]
            if new.get("options"):
                cur["options"] = {**cur.get("options", {}), **new["options"]}
            if new.get("replace"):
                cur["replace"] = cur.get("replace", []) + new["replace"]
    return out


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    fixes = merge(sorted(glob.glob(".cache/review/fix_*.json")))
    Path("scripts/question_fixes.json").write_text(json.dumps(fixes, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(fixes)} fixes")
