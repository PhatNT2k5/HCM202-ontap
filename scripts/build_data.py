"""Merge OCR output with answer CSVs, de-duplicate and write the app dataset.

Usage:
    python scripts/build_data.py <source_dir> <ocr_raw.json> <out_dir> [--overrides scripts/overrides.json]

Output: <out_dir>/questions.json and <out_dir>/exams.json
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

from rapidfuzz import fuzz
from rapidfuzz.distance import Levenshtein

LETTERS = "ABCD"

CONFIDENCE_RANK = [
    ("Đã kiểm tra", 5),
    ("Chắc chắn", 4),
    ("đáp án in sẵn", 4),
    ("Khá chắc", 3),
    ("CHƯA CHẮC", 1),
]

# Frequent OCR slips in this corpus (applied to whole words / phrases)
FIXES = [
    (r"\bcông nhãn\b", "công nhân"),
    (r"\bHồ Chỉ Minh\b", "Hồ Chí Minh"),
    (r"\bHỗ Chí Minh\b", "Hồ Chí Minh"),
    (r"\bHồ Chi Minh\b", "Hồ Chí Minh"),
    (r"\bnghiên cúu\b", "nghiên cứu"),
    (r"\bcủa Hỗ\b", "của Hồ"),
    (r"\bxã hội chủ nghĩa\.", "xã hội chủ nghĩa"),
    (r"\s+([,\.\?:;])", r"\1"),
    (r"\s{2,}", " "),
]

NOISE_PREFIX = re.compile(
    r"^(?:[^A-Za-zÀ-ỹĐđ\"“']*(?:Muliple|Multiple|Ohoice|Choice|Question|Câu)\b[^A-ZÀ-ỸĐ]*)+",
)


UI_NOISE = re.compile(
    r"(questions|progress|answ|Answer|Choice|Choioe|Cheice|Choose|Chosse|Question|fuoverflow|Kizspy|"
    r"TechdyBear|HCM202|There are)",
    re.IGNORECASE,
)


def clean_question(text: str) -> str:
    """Strip exam-UI chrome that OCR glued around the question stem."""
    t = text
    markers = (
        r"Answer\b\W*(?:\(Ch\w+\))?",
        r"Question:?\s*\d+",
        r"\w*(?:Choice|Choioe|Cheice|Choise|Choïce)\b",
        r"fuoverflow\W*\d*",
        r"\w*nsw\w*ring\s+\S{1,3}\b\W*(?:[A-ZĐ]{2,6}\b)?",
    )
    for marker in markers:
        found = list(re.finditer(marker, t, flags=re.IGNORECASE))
        if found:
            t = t[found[-1].end():]
    t = re.sub(r"^Câu \d+\s*", "", t)
    # garbled "Choose 1 answer - Multiple Choice" headers near the start
    head = list(re.finditer(r"\b\w*[CO][hn][oe]\w{1,9}\b|\bMul\w+\b", t[:70]))
    if head:
        t = t[head[-1].end():]
    t = re.sub(r"^[^A-Za-zÀ-ỹĐđ\"“'(]+", "", t).lstrip("'_- ")
    # lone circle labels ("A Theo ...") and "IHồ" style artefacts
    t = re.sub(r"^[A-D]\s+(?=[A-ZÀ-ỸĐ])", "", t)
    t = re.sub(r"^[IJl1|](?=[A-ZÀ-ỸĐ][a-zà-ỹđ])", "", t)
    t = re.sub(r"^(?:\S*[=_—>~]\S*\s+)+", "", t)
    t = re.sub(r"([\?:])(?:\s+\S{1,2}){1,4}\s*$", r"\1", t)
    # drop option text that OCR appended after the stem ("...gì? A LA. ...")
    m = re.search(r"([\?:])\s+\W{0,3}[A-Z]{0,2}\s*L?A\b\.?", t)
    if m:
        t = t[: m.start() + 1]
    # same, when the A marker is preceded by checkbox noise ("? Ø^A LA. ... lB. ...")
    m = re.search(r"\s+\S{0,4}\s*[lLI|(']?A\.{1,2}\s", t)
    if m and re.search(r"[lLIW|(']?[B8Ð]\.{1,2}\s", t[m.end():]):
        t = t[: m.start()]
    return t.strip(" '\"_-")


@dataclass
class Variant:
    exam: str
    number: int
    image: str
    question_ocr: str
    question_csv: str
    options: dict[str, str]
    answer: str
    confidence: str
    note: str


@dataclass
class Group:
    variants: list[Variant] = field(default_factory=list)
    # for every variant: mapping its letter -> canonical letter (variant 0 order)
    maps: list[dict[str, str]] = field(default_factory=list)


def norm(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower())
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    text = text.replace("đ", "d")
    text = re.sub(r"[^a-z0-9 ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def clean(text: str) -> str:
    text = text.replace("|", "").replace("“", '"').replace("”", '"').strip()
    half = len(text) // 2
    if len(text) > 20 and text[:half].strip() == text[half:].strip():
        text = text[:half].strip()
    for pattern, repl in FIXES:
        text = re.sub(pattern, repl, text)
    return text.strip(" -–_~")


def short_code(exam: str) -> str:
    code = exam.removeprefix("HCM202-")
    code = re.sub(r"-?FE", "", code).replace("C1", "-C1").replace("--", "-")
    return code.strip("-").replace("-", " ")


def rank(confidence: str) -> int:
    for key, value in CONFIDENCE_RANK:
        if key.lower() in confidence.lower():
            return value
    return 2


def load_variants(source: Path, ocr_path: Path) -> list[Variant]:
    ocr = {(r["exam"], r["image"]): r for r in json.loads(ocr_path.read_text(encoding="utf-8"))}
    variants: list[Variant] = []
    for exam_dir in sorted(source.iterdir()):
        csv_path = exam_dir / "dap_an.csv"
        if not csv_path.is_file():
            continue
        with csv_path.open(encoding="utf-8-sig", newline="") as fh:
            for row in csv.DictReader(fh):
                number = int(row["Câu"])
                rec = ocr.get((exam_dir.name, row["File ảnh"]))
                if rec is None:
                    raise SystemExit(f"missing OCR for {exam_dir.name} #{number}")
                variants.append(
                    Variant(
                        exam=exam_dir.name,
                        number=number,
                        image=row["File ảnh"],
                        question_ocr=clean(clean_question(NOISE_PREFIX.sub("", rec["question"]))),
                        question_csv=clean(clean_question(row["Câu hỏi (đọc tự động từ ảnh)"])),
                        options={k: clean(v) for k, v in rec["options"].items()},
                        answer=row["Đáp án"].strip().upper(),
                        confidence=row["Độ tin cậy"].strip(),
                        note=row.get("Ghi chú", "").strip(),
                    )
                )
    return variants


def match_options(a: dict[str, str], b: dict[str, str]) -> dict[str, str] | None:
    """Map letters of b onto letters of a if option sets match."""
    if len(a) != len(b) or len(a) < 2:
        return None
    na = {k: norm(v) for k, v in a.items()}
    nb = {k: norm(v) for k, v in b.items()}
    mapping: dict[str, str] = {}
    used: set[str] = set()
    for kb, vb in nb.items():
        best, score = None, 0.0
        for ka, va in na.items():
            if ka in used:
                continue
            s = fuzz.ratio(va, vb)
            if s > score:
                best, score = ka, s
        # short options ("1945" vs "1947") must be near-exact
        need = 97 if len(vb) < 12 else 86
        if best is None or score < need:
            return None
        mapping[kb] = best
        used.add(best)
    return mapping


GARBAGE = re.compile(r"[=|~<>{}\[\]@#^*€Ø]|[A-ZĐ]{2,}\s+[A-ZĐ]{2,}\s+[A-ZĐ]{2,}")


def garbage_score(text: str) -> int:
    return len(GARBAGE.findall(text))


def best_question(v: Variant) -> str:
    """Prefer the OCR stem; fall back to the CSV text when OCR found nothing usable."""
    q, c = v.question_ocr, v.question_csv
    q_ok = len(q) >= 12 and not UI_NOISE.search(q)
    c_ok = len(c) >= 12 and not UI_NOISE.search(c)
    if q_ok and (not c_ok or garbage_score(q) <= garbage_score(c)):
        return q
    if c_ok:
        return c
    return q if len(q) >= len(c) else c


def group_variants(variants: list[Variant]) -> list[Group]:
    groups: list[Group] = []
    index: dict[str, list[int]] = {}
    for v in variants:
        qn = norm(best_question(v))
        placed = False
        key = qn[:18]
        candidates = index.get(key, []) + [i for i in range(len(groups)) if i not in index.get(key, [])]
        for gi in candidates:
            g = groups[gi]
            head = g.variants[0]
            if fuzz.ratio(qn, norm(best_question(head))) < 88:
                continue
            mapping = match_options(head.options, v.options)
            if mapping is None:
                continue
            g.variants.append(v)
            g.maps.append(mapping)
            placed = True
            break
        if not placed:
            groups.append(Group([v], [{k: k for k in v.options}]))
            index.setdefault(key, []).append(len(groups) - 1)
    return groups


def build_vocab(variants: list[Variant]) -> Counter[str]:
    vocab: Counter[str] = Counter()
    for v in variants:
        texts = [v.question_ocr, v.question_csv, *v.options.values()]
        for t in texts:
            vocab.update(t.lower().split())
    return vocab


def text_score(text: str, vocab: Counter[str]) -> float:
    words = text.lower().split()
    if not words:
        return -1e9
    return sum(math.log(vocab.get(w, 0) + 1) for w in words) / len(words)


def pick(texts: list[str], vocab: Counter[str]) -> str:
    texts = [t for t in texts if t]
    if not texts:
        return ""
    return max(
        texts,
        key=lambda t: (not UI_NOISE.search(t), len(t) >= 12, -garbage_score(t), text_score(t, vocab), -abs(len(t) - 60) / 1000),
    )


def resolve_answer(g: Group) -> tuple[list[str], bool, str]:
    """Vote on the canonical answer set; weight each source by its confidence."""
    votes: dict[str, int] = {}
    best_rank: dict[str, int] = {}
    for v, mapping in zip(g.variants, g.maps):
        letters = [ch for ch in v.answer if ch in LETTERS]
        if not letters:
            continue
        canon = "".join(sorted(mapping.get(ch, ch) for ch in letters))
        r = rank(v.confidence)
        votes[canon] = votes.get(canon, 0) + r
        best_rank[canon] = max(best_rank.get(canon, 0), r)
    if not votes:
        return ["A"], True, "Không có đáp án"
    answer = max(votes, key=lambda k: (votes[k], best_rank[k]))
    conflict = len(votes) > 1
    uncertain = best_rank[answer] <= 1 or (conflict and best_rank[answer] < 4)
    notes = []
    if conflict:
        detail = ", ".join(sorted(votes))
        notes.append(f"Các đề ghi đáp án khác nhau ({detail}); chọn {answer}.")
    for v in g.variants:
        if "CHƯA CHẮC" in v.confidence and v.note:
            notes.append(v.note)
    return list(answer), uncertain, " ".join(dict.fromkeys(notes))


def base_form(word: str) -> str:
    return norm(word)


def build_speller(variants: list[Variant]):
    """Context-aware diacritic fixer learned from the corpus itself.

    OCR mostly confuses diacritics (dân/dãn, tế/tê). Words sharing the same
    accent-free form compete; a rare form is replaced by a much more frequent
    one when the neighbouring words support it.
    """
    uni: Counter[str] = Counter()
    bi: Counter[tuple[str, str]] = Counter()
    for v in variants:
        for t in (v.question_ocr, v.question_csv, *v.options.values()):
            words = re.findall(r"[\wÀ-ỹ]+", t.lower())
            uni.update(words)
            bi.update(zip(words, words[1:]))
    by_base: dict[str, list[str]] = {}
    for w in uni:
        by_base.setdefault(base_form(w), []).append(w)

    def fix_word(prev: str, word: str, nxt: str) -> str:
        cands = by_base.get(base_form(word), [])
        if len(cands) < 2:
            return word

        def ctx(c: str) -> int:
            return bi.get((prev, c), 0) + bi.get((c, nxt), 0)

        best = max(cands, key=lambda c: (ctx(c), uni[c]))
        if best == word:
            return word
        cur_ctx, best_ctx = ctx(word), ctx(best)
        if uni[word] <= 3 and best_ctx >= 2 and best_ctx >= 4 * max(cur_ctx, 1) and uni[best] >= 8:
            return best
        if uni[word] <= 2 and uni[best] >= 40 and cur_ctx == 0:
            return best
        return word

    def fix(text: str) -> str:
        parts = re.split(r"([\wÀ-ỹ]+)", text)
        words_idx = [i for i, p in enumerate(parts) if re.fullmatch(r"[\wÀ-ỹ]+", p or "")]
        lower = [parts[i].lower() for i in words_idx]
        for n, i in enumerate(words_idx):
            prev = lower[n - 1] if n else ""
            nxt = lower[n + 1] if n + 1 < len(lower) else ""
            fixed = fix_word(prev, lower[n], nxt)
            if fixed != lower[n]:
                orig = parts[i]
                if orig[:1].isupper():
                    fixed = fixed[:1].upper() + fixed[1:]
                parts[i] = fixed
        return "".join(parts)

    return fix


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("ocr")
    ap.add_argument("out")
    ap.add_argument("--overrides", default="")
    args = ap.parse_args()

    variants = load_variants(Path(args.source), Path(args.ocr))
    overrides: dict[str, dict[str, object]] = {}
    if args.overrides and Path(args.overrides).is_file():
        overrides = json.loads(Path(args.overrides).read_text(encoding="utf-8"))
    for v in variants:
        ov = overrides.get(f"{v.exam}#{v.number}")
        if ov:
            if "question" in ov:
                v.question_ocr = str(ov["question"])
                v.question_csv = str(ov["question"])
            if "options" in ov:
                v.options = {k: str(x) for k, x in dict(ov["options"]).items()}  # type: ignore[arg-type]
            if "answer" in ov:
                v.answer = str(ov["answer"])

    broken = [
        v for v in variants if len(v.options) < 2 or not v.answer or any(ch not in v.options for ch in v.answer)
    ]
    vocab = build_vocab(variants)
    speller = build_speller(variants)
    groups = group_variants([v for v in variants if v not in broken])

    questions = []
    exam_counts: Counter[str] = Counter()
    for gi, g in enumerate(groups, 1):
        canon_opts: dict[str, list[str]] = {k: [] for k in g.variants[0].options}
        for v, mapping in zip(g.variants, g.maps):
            for letter, text in v.options.items():
                canon_opts[mapping[letter]].append(text)
        answer, uncertain, note = resolve_answer(g)
        q_texts = [t for v in g.variants for t in (v.question_ocr, v.question_csv)]
        question = speller(pick([best_question(v) for v in g.variants], vocab) or pick(q_texts, vocab))
        sources = [
            {
                "exam": short_code(v.exam),
                "number": v.number,
                "image": f"q/{v.exam}/{v.image}",
                "answer": v.answer,
            }
            for v in g.variants
        ]
        for v in g.variants:
            exam_counts[v.exam] += 1
        questions.append(
            {
                "id": f"{short_code(g.variants[0].exam).lower().replace(' ', '-')}-{g.variants[0].number:03d}",
                "exams": list(dict.fromkeys(s["exam"] for s in sources)),
                "question": question,
                "options": {k: speller(pick(canon_opts[k], vocab)) for k in sorted(canon_opts)},
                "answer": answer,
                "uncertain": uncertain,
                "note": note,
                "image": sources[0]["image"],
                "sources": sources,
            }
        )

    # Exam-ordered lists (original numbering) so "ôn theo đề" follows the paper
    exams = []
    for exam_dir in sorted(Path(args.source).iterdir()):
        if not (exam_dir / "dap_an.csv").is_file():
            continue
        items = []
        for q in questions:
            for s in q["sources"]:
                if s["image"].startswith(f"q/{exam_dir.name}/"):
                    items.append((s["number"], q["id"]))
        items.sort()
        exams.append(
            {
                "id": exam_dir.name,
                "code": short_code(exam_dir.name),
                "questionIds": [qid for _, qid in items],
            }
        )

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "questions.json").write_text(json.dumps(questions, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (out / "exams.json").write_text(json.dumps(exams, ensure_ascii=False, indent=1), encoding="utf-8")

    merged = sum(1 for g in groups if len(g.variants) > 1)
    print(
        f"variants={len(variants)} broken={len(broken)} unique={len(questions)} "
        f"merged-groups={merged} uncertain={sum(q['uncertain'] for q in questions)}"
    )
    for v in broken:
        print(f"  BROKEN {v.exam}#{v.number} {v.image} answer={v.answer} opts={list(v.options)}")


if __name__ == "__main__":
    main()
