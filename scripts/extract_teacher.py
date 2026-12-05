"""Extract the review questions embedded in the teacher's four mini-game artifacts.

Each game is a single self-contained HTML page whose question bank is a JS literal.
In every bank the first option is the correct one (the games shuffle at play time),
so options are shuffled here with a seed derived from the question id: stable across
rebuilds, but the answer is not always "A".

Usage:
  python -I scripts/extract_teacher.py <game1.html> <game2.html> <game3.html> <game4.html> [out_dir]

  game1 = Giải Mã Bức Tranh        (Chương 1 + tiểu sử)
  game2 = Người đi tìm hình của nước (Chương 2, mốc năm)
  game3 = Sứ Mệnh Thời Đại          (Chương 3)
  game4 = Lá Thư Từ Hương Cảng      (Chương 4, Đảng)
"""

from __future__ import annotations

import hashlib
import json
import random
import re
import sys
from pathlib import Path
from typing import Any

LETTERS = ["A", "B", "C", "D"]

Question = dict[str, Any]


def seeded_rng(key: str) -> random.Random:
    return random.Random(int(hashlib.sha256(key.encode("utf-8")).hexdigest()[:12], 16))


def slice_literal(html: str, start_marker: str, end_marker: str) -> str:
    start = html.find(start_marker)
    if start < 0:
        raise ValueError(f"marker not found: {start_marker!r}")
    begin = start + len(start_marker) - 1  # keep the opening bracket
    end = html.find(end_marker, begin)
    if end < 0:
        raise ValueError(f"end marker not found after {start_marker!r}")
    return html[begin : end + 2]


def js_to_json(literal: str, keys: list[str]) -> Any:
    text = re.sub(r"/\*.*?\*/", "", literal, flags=re.S)
    key_re = "|".join(keys)
    text = re.sub(rf"([{{,]\s*)({key_re})\s*:", r'\1"\2":', text)
    text = re.sub(r",(\s*[\]}])", r"\1", text)
    return json.loads(text)


def make_question(
    qid: str,
    set_title: str,
    chapter: int,
    text: str,
    correct: str,
    wrong: list[str],
) -> Question:
    options_list = [correct, *wrong][:4]
    order = list(range(len(options_list)))
    seeded_rng(qid).shuffle(order)
    options = {LETTERS[pos]: options_list[src].strip() for pos, src in enumerate(order)}
    answer = LETTERS[order.index(0)]
    return {
        "id": qid,
        "exams": [set_title],
        "question": text.strip(),
        "options": options,
        "answer": [answer],
        "uncertain": False,
        "note": "",
        "image": "",
        "sources": [],
        "chapter": chapter,
    }


def game1(html: str, title: str) -> tuple[list[Question], dict[str, str]]:
    bank = js_to_json(
        slice_literal(html, "const QUESTIONS = [", "\n];"),
        ["id", "tag", "q", "opts", "hint", "exp", "rem"],
    )
    questions: list[Question] = []
    why: dict[str, str] = {}
    for item in bank:
        chapter = 1 if item["id"].startswith("C1") else 2
        qid = f"thay1-{item['id'].lower()}"
        opts = item["opts"]
        questions.append(make_question(qid, title, chapter, item["q"], opts[0], opts[1:]))
        why[qid] = item["exp"]
        rem = item.get("rem")
        if rem:
            rid = f"{qid}-b"
            questions.append(make_question(rid, title, chapter, rem["q"], rem["opts"][0], rem["opts"][1:]))
    return questions, why


def year_distractors(qid: str, year: int, banned: list[int]) -> list[str]:
    candidates = [
        year + d for d in range(-3, 4) if d != 0 and 1905 <= year + d <= 1945 and year + d not in banned
    ]
    seeded_rng(qid + ":years").shuffle(candidates)
    return [str(y) for y in candidates[:3]]


def game2(html: str, title: str) -> tuple[list[Question], dict[str, str]]:
    bank = js_to_json(slice_literal(html, "const BANK = [", "\n];"), ["y", "ban", "hint", "exp"])
    questions: list[Question] = []
    why: dict[str, str] = {}
    for i, item in enumerate(bank, start=1):
        qid = f"thay2-{i:02d}"
        text = f"Chọn năm đúng cho mốc sau: {item['hint']}"
        wrong = year_distractors(qid, item["y"], item.get("ban", []))
        questions.append(make_question(qid, title, 2, text, str(item["y"]), wrong))
        why[qid] = item["exp"]

    # the voyage's final challenge (free text in the game, answer checked for both archipelagos)
    lead = re.search(r"\$\('#fLead'\)\.textContent='([^']+)'", html)
    qid = "thay2-final"
    questions.append(
        make_question(
            qid,
            title,
            2,
            "Con tàu đã về đến Tổ quốc. Nhưng hình của nước (bản đồ Việt Nam) đang thiếu gì?",
            "Quần đảo Hoàng Sa và quần đảo Trường Sa",
            ["Đảo Phú Quốc và Côn Đảo", "Quần đảo Hoàng Sa và đảo Phú Quốc", "Quần đảo Trường Sa và Côn Đảo"],
        )
    )
    if lead:
        why[qid] = lead.group(1)
    return questions, why


def game3(html: str, title: str) -> tuple[list[Question], dict[str, str]]:
    bank = js_to_json(
        slice_literal(html, "const QB = {", "\n};"),
        ["matTham", "caMap", "dieuHau", "bachTuoc", "dia", "ran"],
    )
    questions: list[Question] = []
    why: dict[str, str] = {}
    for group, rows in bank.items():
        for i, row in enumerate(rows, start=1):
            qid = f"thay3-{group.lower()}-{i:02d}"
            text = row[0]
            if len(row) > 6 and row[6]:
                text = f"Luận điệu của thực dân: {row[6]} {text}"
            questions.append(make_question(qid, title, 3, text, row[1], row[2:5]))
            why[qid] = row[5]

    # the snake boss: fill the blank in the 1924 speech to know where to shoot
    qid = "thay3-ran-boss"
    questions.append(
        make_question(
            qid,
            title,
            3,
            "Điền vào chỗ trống (Nguyễn Ái Quốc, Đại hội V Quốc tế Cộng sản, 1924): “…nọc độc và sức sống "
            "của con rắn độc tư bản chủ nghĩa đang tập trung ở các …… hơn là ở chính quốc.”",
            "thuộc địa",
            ["nước đế quốc", "nước tư bản phát triển", "nước nửa phong kiến"],
        )
    )
    why[qid] = (
        "“…nọc độc và sức sống của con rắn độc tư bản chủ nghĩa đang tập trung ở các thuộc địa hơn là ở chính quốc.” "
        "Vì vậy cách mạng giải phóng dân tộc ở thuộc địa có thể chủ động, giành thắng lợi trước cách mạng vô sản ở chính quốc."
    )
    return questions, why


def game4(html: str, title: str) -> tuple[list[Question], dict[str, str]]:
    questions: list[Question] = []
    why: dict[str, str] = {}
    for line in html.splitlines():
        line = line.strip().rstrip(",")
        if not line.startswith('{"id": "M'):
            continue
        item = json.loads(line)
        qid = f"thay4-{item['id'].lower()}"
        questions.append(make_question(qid, title, 4, item["q"], item["a"][0], item["a"][1:]))
        why[qid] = item["e"]
    return questions, why


GAMES = [
    ("thay-1", "Giải Mã Bức Tranh", "Chương I và tiểu sử Hồ Chí Minh", game1),
    ("thay-2", "Người đi tìm hình của nước", "Chương II: các mốc năm 1911–1941", game2),
    ("thay-3", "Sứ Mệnh Thời Đại", "Chương III: độc lập dân tộc và CNXH", game3),
    ("thay-4", "Lá Thư Từ Hương Cảng", "Chương IV: Đảng Cộng sản Việt Nam", game4),
]


def main(argv: list[str]) -> int:
    sys.stdout.reconfigure(encoding="utf-8")  # Windows consoles default to cp1252
    if len(argv) < 4:
        print(__doc__, file=sys.stderr)
        return 2
    out_dir = Path(argv[4]) if len(argv) > 4 else Path(".cache/data")  # staging dir, then npm run data:migrate
    sets: list[dict[str, Any]] = []
    all_questions: list[Question] = []
    all_why: dict[str, str] = {}
    for (set_id, title, subtitle, extract), path in zip(GAMES, argv[:4]):
        html = Path(path).read_text(encoding="utf-8")
        questions, why = extract(html, title)
        if not questions:
            raise SystemExit(f"no questions extracted from {path}")
        ids = [q["id"] for q in questions]
        if len(set(ids)) != len(ids):
            raise SystemExit(f"duplicate ids in {title}")
        sets.append({"id": set_id, "title": title, "subtitle": subtitle, "questionIds": ids})
        all_questions.extend(questions)
        all_why.update(why)
        print(f"{title}: {len(questions)} câu ({len(why)} có giải thích)")

    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "teacher.json").write_text(
        json.dumps({"sets": sets, "questions": all_questions}, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    (out_dir / "teacher_explanations.json").write_text(
        json.dumps(all_why, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    print(f"tổng: {len(all_questions)} câu → {out_dir / 'teacher.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
