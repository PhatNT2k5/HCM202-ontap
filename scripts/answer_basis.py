"""Write src/data/explain/answer-basis.json: where each FE question's answer comes from.

The quiz shows this line in "Xem giải thích", so a learner can tell an answer printed on
the paper from one voted by the fuexam comments, and how strong that vote was.

    python -I scripts/answer_basis.py ../HCM202_FE_DeThi_DapAn

Reads each paper's dap_an.csv (answer, confidence, comment tally such as "comment: B×3, C×2"),
the question bank and scripts/overrides.json. Comment letters are per paper, so a vote counts
for the keyed answer when it matches the letter stored for that paper.
"""
from __future__ import annotations

import csv
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

BANK = Path("src/data/bank/fe.json")
OVERRIDES = Path("scripts/overrides.json")
OUTPUT = Path("src/data/explain/answer-basis.json")

# FA26 C1 and C2 screenshots carry the answer key printed under each question
PRINTED_KEY_EXAMS = ("FA26 C1", "FA26 C2")
TALLY = re.compile(r"([A-D](?:,?[A-D])*)×(\d+)")


@dataclass(frozen=True)
class CsvRow:
    answer: str
    confidence: str
    votes: dict[str, int]


def letters(text: str) -> str:
    return "".join(sorted(ch for ch in text if ch in "ABCD"))


def read_csv_rows(src_dir: Path) -> dict[str, CsvRow]:
    """dap_an.csv rows of every paper, keyed by screenshot file name."""
    rows: dict[str, CsvRow] = {}
    for path in sorted(src_dir.glob("*/dap_an.csv")):
        with path.open(encoding="utf-8-sig", newline="") as fh:
            for row in csv.DictReader(fh):
                note = row["Ghi chú"].split("comment:", 1)[-1] if "comment:" in row["Ghi chú"] else ""
                votes: dict[str, int] = {}
                for picked, count in TALLY.findall(note.split(";", 1)[0]):
                    votes[letters(picked)] = votes.get(letters(picked), 0) + int(count)
                rows[row["File ảnh"]] = CsvRow(letters(row["Đáp án"]), row["Độ tin cậy"], votes)
    return rows


def describe(question: dict, rows: dict[str, CsvRow], overridden: set[str]) -> str:
    agree = total = 0
    confidences: list[str] = []
    printed: list[str] = []
    key_changed = False
    for source in question["sources"]:
        row = rows.get(Path(source["image"]).name)
        if row is None:
            raise SystemExit(f"no dap_an.csv row for {source['image']}")
        stored = letters(source["answer"])
        agree += row.votes.get(stored, 0)
        total += sum(row.votes.values())
        confidences.append(row.confidence)
        if source["exam"] in PRINTED_KEY_EXAMS:
            printed.append(f"{source['exam']} câu {source['number']}")
        if f"{source['exam']}#{source['number']}" in overridden:
            key_changed = True

    papers = len(question["sources"])
    spread = f", tính trên {papers} đề có câu này" if papers > 1 else ""
    tally = f"{agree}/{total} lượt chọn đáp án này{spread}"

    if printed:
        parts = [f"Đáp án in sẵn trên đề {' và '.join(printed)}."]
        if key_changed:
            parts.append(f"Comment trên fuexam chọn khác: {tally}. App chấm theo đáp án in trên đề.")
        elif total:
            parts.append(f"Comment trên fuexam: {tally}.")
        return " ".join(parts)

    if key_changed and agree * 2 < total:
        # no printed key: the override replaces a vote that contradicts the question itself
        return f"Comment trên fuexam chọn khác: {tally}. App chấm theo nội dung giáo trình vì đáp án được vote trái với câu hỏi."

    parts = [f"Theo comment trên fuexam: {tally}." if total else "Không có comment trên fuexam cho câu này."]
    checked = any(c.startswith("Đã kiểm tra lại") for c in confidences)
    if checked:
        parts.append("Đã đối chiếu lại với slide và giáo trình.")
    if any("tự chọn theo giáo trình" in c for c in confidences):
        parts.append(
            "Comment không đủ để tin, đáp án được chọn theo giáo trình." if total else "Đáp án được chọn theo giáo trình."
        )
    elif total == 1 and not checked:
        parts.append("Chỉ có 1 người trả lời.")
    if question["uncertain"]:
        parts.append("Vẫn chưa chắc chắn, nên đối chiếu thêm giáo trình.")
    return " ".join(parts)


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    rows = read_csv_rows(Path(sys.argv[1]))
    if not rows:
        print(f"no dap_an.csv found under {sys.argv[1]}")
        return 1
    bank: list[dict] = json.loads(BANK.read_text(encoding="utf-8"))
    overrides: dict[str, dict] = json.loads(OVERRIDES.read_text(encoding="utf-8"))
    # overrides are keyed "HCM202-FA26-C1-FE#14"; sources use the short exam code "FA26 C1"
    by_image_key = {
        f"{Path(s['image']).parent.name}#{s['number']}": f"{s['exam']}#{s['number']}"
        for q in bank
        for s in q["sources"]
    }
    overridden = {by_image_key[k] for k, v in overrides.items() if "answer" in v and k in by_image_key}

    basis = {q["id"]: describe(q, rows, overridden) for q in bank}
    OUTPUT.write_text(json.dumps(basis, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(basis)} answer bases → {OUTPUT} ({len(overridden)} paper keys overridden)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
