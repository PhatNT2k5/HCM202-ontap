"""Extract the review questions embedded in the teacher's mini-game artifacts.

Each game is a single self-contained HTML page whose question bank is a JS literal.
In every bank the first option is the correct one (the games shuffle at play time),
so options are shuffled here with a seed derived from the question id: stable across
rebuilds, but the answer is not always "A".

Usage (staging dir in the legacy layout, then npm run data:migrate):
  npx tsx scripts/export-legacy.ts --to .cache/data
  python -I scripts/extract_teacher.py .cache/data <set_id>=<game.html> [<set_id>=<game.html> ...]
  npx tsx scripts/migrate-data.ts --from .cache/data

Only the named sets are (re)extracted; the other sets in the staging teacher.json stay as they are.

  thay-1 = Giải Mã Bức Tranh          (Chương 1 + tiểu sử)
  thay-2 = Người đi tìm hình của nước (Chương 2, mốc năm)
  thay-3 = Sứ Mệnh Thời Đại           (Chương 3)
  thay-4 = Lá Thư Từ Hương Cảng       (Chương 4, Đảng)
  thay-5 = Giải Mã Mê Cung            (Chương 4, Nhà nước; shows the textbook section as its source)
  thay-6 = Trúc Xanh                  (Chương 5, đại đoàn kết; the game has no explanations)
  thay-7 = Ghép Hình Đoàn Kết         (Chương 5, đại đoàn kết; a Vite app, pass its JS bundle
                                       assets/index-*.js; the picture-word rounds are skipped)
  thay-8 = Đề PT 20 câu               (Chương II–V; a practice paper typed into scripts/teacher_pt.json,
                                       answers written by hand since the paper had none)
"""

from __future__ import annotations

import hashlib
import json
import random
import re
import sys
from pathlib import Path
from typing import Any, Callable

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


def game5(html: str, title: str) -> tuple[list[Question], dict[str, str]]:
    """Giải Mã Mê Cung: `const QUESTIONS = [[q, [correct, ...wrong], source], ...]`.

    After an answer the game shows "Nguồn: <source>", so that line becomes the explanation.
    The game also keeps a second bank, QUESTIONS_DANG_KHONG_DUNG, marked as not used in
    this game; it is included too (ids thay5-dang-NN).
    """
    bank = json.loads(slice_literal(html, "const QUESTIONS = [", "\n];"))
    questions: list[Question] = []
    why: dict[str, str] = {}
    for i, (text, opts, source) in enumerate(bank, start=1):
        if len(opts) != 4:
            raise ValueError(f"Giải Mã Mê Cung question {i} has {len(opts)} options")
        qid = f"thay5-{i:02d}"
        questions.append(make_question(qid, title, 4, text, opts[0], opts[1:]))
        if source.strip():
            why[qid] = f"Nguồn: {source.strip()}"
    # the Party bank the game keeps but does not play; included on request
    extra = json.loads(slice_literal(html, "const QUESTIONS_DANG_KHONG_DUNG = [", "\n];"))
    for i, (text, opts, source) in enumerate(extra, start=1):
        if len(opts) != 4:
            raise ValueError(f"Giải Mã Mê Cung (Đảng) question {i} has {len(opts)} options")
        qid = f"thay5-dang-{i:02d}"
        questions.append(make_question(qid, title, 4, text, opts[0], opts[1:]))
        if source.strip():
            why[qid] = f"Nguồn: {source.strip()}"
    return questions, why


def game6(html: str, title: str) -> tuple[list[Question], dict[str, str]]:
    """Trúc Xanh: `const QS=[{"q", "opts"}]` on one line, plain JSON, opts[0] correct, no explanations."""
    prefix = "const QS="
    line = next((l.strip() for l in html.splitlines() if l.strip().startswith(prefix)), None)
    if line is None:
        raise ValueError(f"marker not found: {prefix!r}")
    bank = json.loads(line[len(prefix) :].rstrip(";"))
    questions: list[Question] = []
    for i, item in enumerate(bank, start=1):
        opts = item["opts"]
        if len(opts) != 4:
            raise ValueError(f"Trúc Xanh question {i} has {len(opts)} options")
        questions.append(make_question(f"thay6-{i:02d}", title, 5, item["q"], opts[0], opts[1:]))
    return questions, {}


JS_STRING = r"\"(?:[^\"\\]|\\.)*\"|'(?:[^'\\]|\\.)*'"


def js_string(token: str) -> str:
    """Decode a JS string literal ('...' or "...") as minifiers emit it."""
    body = token[1:-1]
    if token[0] == "'":
        # single-quoted: bare " must be escaped for JSON, \' becomes a plain quote
        body = re.sub(r'(?<!\\)"', r"\"", body).replace("\\'", "'")
    return json.loads(f'"{body}"')


def game7(bundle: str, title: str) -> tuple[list[Question], dict[str, str]]:
    """Ghép Hình Đoàn Kết: the minified bundle holds
    `{id:N,type:"multiple-choice",question:S,options:[S,S,S,S],correctAnswer:K,image:null}`.

    Unlike the other games the correct option is at index K, not first. The
    `type:"fill-blank"` rounds (Đuổi hình bắt chữ, a picture to name) are skipped on request.
    """
    item_re = re.compile(
        rf'\{{id:(\d+),type:"multiple-choice",question:({JS_STRING}),options:\[((?:{JS_STRING}|,)*)\],'
        r"correctAnswer:(\d+),"
    )
    questions: list[Question] = []
    for m in item_re.finditer(bundle):
        num, text, opts_src, correct = int(m[1]), js_string(m[2]), m[3], int(m[4])
        opts = [js_string(t) for t in re.findall(JS_STRING, opts_src)]
        if len(opts) != 4 or not 0 <= correct < 4:
            raise ValueError(f"Ghép Hình question {num}: {len(opts)} options, answer index {correct}")
        wrong = [o for i, o in enumerate(opts) if i != correct]
        questions.append(make_question(f"thay7-{num:02d}", title, 5, text, opts[correct], wrong))
    if bundle.count('type:"multiple-choice"') != len(questions):
        raise ValueError("Ghép Hình: some multiple-choice items did not match the expected shape")
    return questions, {}


def game8(source: str, title: str) -> tuple[list[Question], dict[str, str]]:
    """Đề PT: a 20-question practice paper typed into scripts/teacher_pt.json.

    The paper came without an answer key, so `answer` and `why` there were written by
    hand against the textbook. Options keep the paper's own A–D order (no shuffle), so
    the letters match the paper; question 2 has three correct options.
    """
    bank = json.loads(source)
    questions: list[Question] = []
    why: dict[str, str] = {}
    for item in bank:
        qid = f"thay8-{item['n']:02d}"
        options = {k: v.strip() for k, v in item["options"].items()}
        if list(options) != LETTERS or not item["answer"] or not set(item["answer"]) <= set(options):
            raise ValueError(f"Đề PT question {item['n']}: bad options or answer")
        questions.append(
            {
                "id": qid,
                "exams": [title],
                "question": item["q"].strip(),
                "options": options,
                "answer": sorted(item["answer"]),
                "uncertain": False,
                "note": "",
                "image": "",
                "sources": [],
                "chapter": item["chapter"],
            }
        )
        why[qid] = item["why"]
    return questions, why


Extractor = Callable[[str, str], tuple[list[Question], dict[str, str]]]

GAMES: list[tuple[str, str, str, Extractor]] = [
    ("thay-1", "Giải Mã Bức Tranh", "Chương I và tiểu sử Hồ Chí Minh", game1),
    ("thay-2", "Người đi tìm hình của nước", "Chương II: các mốc năm 1911–1941", game2),
    ("thay-3", "Sứ Mệnh Thời Đại", "Chương III: độc lập dân tộc và CNXH", game3),
    ("thay-4", "Lá Thư Từ Hương Cảng", "Chương IV: Đảng Cộng sản Việt Nam", game4),
    (
        "thay-5",
        "Giải Mã Mê Cung",
        "Chương IV: Nhà nước dân chủ, pháp quyền, trong sạch, vững mạnh (32 câu) và phần Đảng (19 câu)",
        game5,
    ),
    (
        "thay-6",
        "Trúc Xanh",
        "Chương V: đại đoàn kết toàn dân tộc và đoàn kết quốc tế (trò chơi không kèm giải thích)",
        game6,
    ),
    (
        "thay-7",
        "Ghép Hình Đoàn Kết",
        "Chương V: đại đoàn kết toàn dân tộc và đoàn kết quốc tế (trò chơi không kèm giải thích, bỏ phần đuổi hình bắt chữ)",
        game7,
    ),
    (
        "thay-8",
        "Đề PT 20 câu",
        "Đề thi PT mẫu, Chương II–V (đề gốc không kèm đáp án; đáp án và giải thích soạn theo giáo trình)",
        game8,
    ),
]
GAME_ORDER = [g[0] for g in GAMES]


def read_json(path: Path) -> Any:
    if not path.exists():
        raise SystemExit(f"{path} not found: run `npx tsx scripts/export-legacy.ts --to {path.parent}` first")
    return json.loads(path.read_text(encoding="utf-8-sig"))


def main(argv: list[str]) -> int:
    sys.stdout.reconfigure(encoding="utf-8")  # Windows consoles default to cp1252
    if len(argv) < 2:
        print(__doc__, file=sys.stderr)
        return 2
    out_dir = Path(argv[0])
    teacher_path = out_dir / "teacher.json"
    why_path = out_dir / "teacher_explanations.json"
    bank = read_json(teacher_path)
    all_why: dict[str, str] = read_json(why_path)
    sets: dict[str, dict[str, Any]] = {s["id"]: s for s in bank["sets"]}
    by_id: dict[str, Question] = {q["id"]: q for q in bank["questions"]}
    games = {g[0]: g for g in GAMES}

    for arg in argv[1:]:
        set_id, sep, path = arg.partition("=")
        if not sep or set_id not in games:
            raise SystemExit(f"expected <set_id>=<game.html> with set_id in {GAME_ORDER}, got {arg!r}")
        _, title, subtitle, extract = games[set_id]
        questions, why = extract(Path(path).read_text(encoding="utf-8"), title)
        if not questions:
            raise SystemExit(f"no questions extracted from {path}")
        ids = [q["id"] for q in questions]
        if len(set(ids)) != len(ids):
            raise SystemExit(f"duplicate ids in {title}")

        old = sets.get(set_id)
        for qid in old["questionIds"] if old else []:
            by_id.pop(qid, None)
            all_why.pop(qid, None)
        clash = [qid for qid in ids if qid in by_id]
        if clash:
            raise SystemExit(f"{title}: ids already used by another set: {clash[:5]}")
        by_id.update((q["id"], q) for q in questions)
        all_why.update(why)
        sets[set_id] = {"id": set_id, "title": title, "subtitle": subtitle, "questionIds": ids}
        print(f"{title}: {len(questions)} câu ({len(why)} có giải thích)")

    unknown = [s for s in sets if s not in games]
    if unknown:
        raise SystemExit(f"staging teacher.json has sets this script does not know: {unknown}")
    ordered = [sets[s] for s in GAME_ORDER if s in sets]
    # questions stay grouped by set, in set order, as the app and the migration expect
    questions_out = [by_id[qid] for s in ordered for qid in s["questionIds"]]
    if len(questions_out) != len(by_id):
        raise SystemExit("some questions belong to no set")
    why_out = {qid: all_why[qid] for qid in (q["id"] for q in questions_out) if qid in all_why}

    teacher_path.write_text(
        json.dumps({"sets": ordered, "questions": questions_out}, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    why_path.write_text(json.dumps(why_out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"tổng: {len(questions_out)} câu trong {len(ordered)} bộ → {teacher_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
