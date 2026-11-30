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
import sys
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
    # recurring OCR slips found while proof-reading against the screenshots
    (r"\b([Tt])[ìỉĩ]nh thần", r"\1inh thần"),
    (r"\b([Dd])ãn\b", r"\1ân"),
    (r"(?<!hàng )(?<!ban )(?<!Hàng )\b([Đđ])ầu là\b", r"\1âu là"),
    (r"\bhiểu với (dân|đồng bào|cách mạng|xã hội|nhân dân)", r"hiếu với \1"),
    (r"khoa học Kỹ thuật", "khoa học kỹ thuật"),
    (r"\b([Đđ])ề (thực hiện|kiểm|kiếm|xây dựng|làm|lãnh đạo|có thể|có|giải phóng|cải tạo|tiến lên|bảo đảm|đảm bảo|phát triển|tập hợp|đánh|cổ vũ|giáo dục|chống|giữ|bảo vệ|đạt|khắc phục|thực hành|đoàn kết|nâng cao|phục vụ|tạo)\b", r"\1ể \2"),
    (r"thực tiến", "thực tiễn"),
    (r"cụ thế\b", "cụ thể"),
    (r"bộ phần\b", "bộ phận"),
    (r"kiếm soát", "kiểm soát"),
    (r"\b([Nn])hân mạnh", r"\1hấn mạnh"),
    (r"nhuän", "nhuần"),
    (r"vì vây\b", "vì vậy"),
    (r"\bmạng tính", "mang tính"),
    (r"\bcầu (trả lời|nói|ấy|hỏi)\b", r"câu \1"),
    (r"\bvõ sản", "vô sản"),
    (r"\btiền tiến", "tiên tiến"),
    (r"\bTử năm\b", "Từ năm"),
    (r"viện trò\b", "viện trợ"),
    (r"\bngọn cỡ\b", "ngọn cờ"),
    (r"Khống Tử", "Khổng Tử"),
    (r"tập thế\b", "tập thể"),
    (r"\bvị [kK][ỹỳ]\b", "vị kỷ"),
    (r"chỉnh thế\b", "chỉnh thể"),
    (r"\bdân áp\b", "đàn áp"),
    (r"\bgiảnh\b", "giành"),
    (r"\bbê ngoài", "bề ngoài"),
    (r"Uruquay", "Uruguay"),
    (r"Đồng mình\b", "Đồng minh"),
    (r"trái tìm\b", "trái tim"),
    (r"\bchú không phải", "chứ không phải"),
    (r"Hoa Kỹ\b", "Hoa Kỳ"),
    (r"triệt đề\b", "triệt để"),
    (r"\bkiến định", "kiên định"),
    (r"\bthần lĩnh", "thần linh"),
    (r"Trung tãm", "Trung tâm"),
    (r"\b([Tt])ính thần", r"\1inh thần"),
    (r"đồng bảo\b", "đồng bào"),
    (r"đại biếu\b", "đại biểu"),
    (r"hạ tăng\b", "hạ tầng"),
    (r"\btản tích", "tàn tích"),
    (r"\bToản (quân|dân|Đảng)", r"Toàn \1"),
    (r"nguyên tác\b", "nguyên tắc"),
    (r"pháp quyên\b", "pháp quyền"),
    (r"\bcác quyên\b", "các quyền"),
    (r"\b([Cc]hủ|[Kk]hách) thế\b", r"\1 thể"),
    (r"\bHồ chí Minh", "Hồ Chí Minh"),
    (r"tôn giáo\. nào", "tôn giáo nào"),
    (r"Ấn Độ\. giáo", "Ấn Độ giáo"),
    (r"bản thần\b", "bản thân"),
    (r"\bbản bạc\b", "bàn bạc"),
    (r"\b([Đđ])ề đi\b", r"\1ể đi"),
    (r"tự nguyên\b", "tự nguyện"),
    (r"\bđoản kết", "đoàn kết"),
    (r"[Ss]ẵn sảng", "Sẵn sàng"),
    (r"\bG\. ?Mác\b", "C. Mác"),
    (r"\bV\.\s?[IL]\.?\s?L?Lênin", "V.I. Lênin"),
    (r"(\d)năm\b", r"\1 năm"),
    (r"đường lõi\b", "đường lối"),
    (r"thời kỹ\b", "thời kỳ"),
    (r"\b([Mm])ẫu thuẫn", r"\1âu thuẫn"),
    (r"không thế (điều|nào|thực)", r"không thể \1"),
    (r"thể giới\b", "thế giới"),
    (r"\bTăng lớp", "Tầng lớp"),
    (r"\btăng lớp", "tầng lớp"),
    (r"\bthế hiện", "thể hiện"),
    (r"\b([Đđ])ề cho\b", r"\1ể cho"),
    (r"\btử (nhân dân|dân|đâu)\b", r"từ \1"),
    (r"\bchỉ phối", "chi phối"),
    (r"Tân Hỏi\b", "Tân Hợi"),
    (r"cách mang\b", "cách mạng"),
    (r"lưu ÿ", "lưu ý"),
    # OCR reads many commas as periods: "xã hội. theo" -> "xã hội, theo"
    (r"(\w)\. (?=[a-zà-ỹđ])", r"\1, "),
    (r"\b([Đđ])ế (đoàn kết|tiến|thực hiện|xây dựng|có|giải phóng|làm|bảo vệ|lãnh đạo|cho|đi)\b", r"\1ể \2"),
    (r"\btiên đề\b", "tiền đề"),
    (r"vũng chắc", "vững chắc"),
    (r"đặc trung\b", "đặc trưng"),
    (r"\bbất cú\b", "bất cứ"),
    (r"\bTu sản\b", "Tư sản"),
    (r"nghiệm cấm", "nghiêm cấm"),
    (r"\blõi sống", "lối sống"),
    (r"\bphần biệt", "phân biệt"),
    (r"cuối củng\b", "cuối cùng"),
    (r"Tham õ\b", "Tham ô"),
    (r"\bvả\b(?! lại)", "và"),
    (r"Đoàn Kết", "Đoàn kết"),
    (r"\btin dần\b", "tin dân"),
    (r"\b([Ss])ửa đối\b", r"\1ửa đổi"),
    (r"\bLưỡi biếng", "Lười biếng"),
    (r"\blưỡi biếng", "lười biếng"),
    (r"kỹ niệm", "kỷ niệm"),
    (r"xây dụng", "xây dựng"),
    (r"\bnên độc lập", "nền độc lập"),
    (r"\blần thú\b", "lần thứ"),
    (r"chính quyên\b", "chính quyền"),
    (r"\bTiên đề\b", "Tiền đề"),
    (r"\btư do\b", "tự do"),
    (r"Phan Ohâu", "Phan Châu"),
    (r"\bđê cập", "đề cập"),
    (r"vũng mạnh", "vững mạnh"),
    (r"thực thị\b", "thực thi"),
    (r"\btrùng (trị|phạt)", r"trừng \1"),
    (r"vấn để\b", "vấn đề"),
    (r"kế thửa", "kế thừa"),
    (r"\bQuyên (thiêng|lợi|lực)", r"Quyền \1"),
    (r"đoàn Kết", "đoàn kết"),
    (r"nghiệm mình\b", "nghiêm minh"),
    (r"lao động Khác", "lao động khác"),
    (r"triệt đế\b", "triệt để"),
    (r"\bnhãm\b", "nhằm"),
    (r"\b(sinh|trường) tôn\b", r"\1 tồn"),
    (r"nhu câu\b", "nhu cầu"),
    (r"\bvấn hóa", "văn hóa"),
    (r"cố điền", "cổ điển"),
    (r"\bthú mấy", "thứ mấy"),
    (r"Thứtư", "Thứ tư"),
    (r"\bđông sáng lập", "đồng sáng lập"),
    (r"thửa nhận", "thừa nhận"),
    (r"\bTử nào\b", "Từ nào"),
    (r"\bcầu trên\b", "câu trên"),
    (r"\b([Vv])ùa\b", r"\1ừa"),
    (r"\bdù tốt\b", "đủ tốt"),
    (r"\bt[ìí]nh hoa\b", "tinh hoa"),
    (r"\bhãng\b", "hằng"),
    (r"phần quyền", "phân quyền"),
    (r"T[ốô]ng tuy[ểế]n c[ửủ]", "Tổng tuyển cử"),
    (r"\bnôi dung", "nội dung"),
    (r"\bChia khóa", "Chìa khóa"),
    (r"\b([Đđ])ề xem\b", r"\1ể xem"),
    (r"\blõi làm việc", "lối làm việc"),
    (r"\bDichúc\b", "Di chúc"),
    (r"\bv[ẫă]n tắt\b", "vắn tắt"),
    (r"thay đối\b", "thay đổi"),
    (r"^Ohủ\b", "Chủ"),
    (r"^Oó\b", "Có"),
    (r"^Gon\b", "Con"),
    (r"cốt lối\b", "cốt lõi"),
    (r"\btế bảo\b", "tế bào"),
    (r"cần phái\b", "cần phải"),
    (r"\bthực chúng\b", "thực chứng"),
    (r"\bKhối phục", "Khôi phục"),
    (r"\bkẻ thủ\b", "kẻ thù"),
    (r"^Đầu không phải", "Đâu không phải"),
    (r"\bTư do là\b", "Tự do là"),
    (r"có thế (trị|thực|làm|giành|biến)", r"có thể \1"),
    (r"chuẩn mục", "chuẩn mực"),
    (r"sau đầy", "sau đây"),
    (r"\bNhân định", "Nhận định"),
    (r"hãng ngày", "hằng ngày"),
    (r"\bnhãn\b", "nhân"),
    (r"\bđể quốc", "đế quốc"),
    (r"\bHô Chí Minh", "Hồ Chí Minh"),
    (r"\bnên (tảng|văn h|kinh tế|dân chủ)", r"nền \1"),
    (r"\bNên (tảng|văn h|kinh tế|dân chủ)", r"Nền \1"),
    (r"gắn liên\b", "gắn liền"),
    (r"\bcúu\b", "cứu"),
    (r"Đảng Công sản", "Đảng Cộng sản"),
    (r"\b(?:tụ|tủ|tu|tứ) tưởng", "tư tưởng"),
    (r"\bLê nin\b|\bLênn\b", "Lênin"),
    (r"\bchú nghĩa", "chủ nghĩa"),
    (r"\bgï\b", "gì"),
    (r"\bquốo\b", "quốc"),
    (r"\btộo\b", "tộc"),
    (r"liên mình", "liên minh"),
    (r"^\S*(?:ering|wering)\s+is\b\s*", ""),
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
    # garbled FAP header ("FOSS OÏ OnSveering IS", "T42: Vớ ti ...") before the real stem
    opener = re.search(
        r"['‘“\"]?\b(Theo|Hồ|Đâu|Nguyễn|Quan|Trong|Giai|Khi|Một|Tư|Chủ|Luận|Hãy|Chọn|Vì|Để|Điền|Từ|Cách|Nội|"
        r"Lực|Đại|Mặt|Văn|Con|Đảng|Nhà|Những|Phạm|Thực|Sức|Điểm|Bản|Đối|Tại|Các|Năm|Việt|Trước|Mục|Nguyên)\b",
        t[:90],
    )
    if opener and opener.start() > 0:
        prefix = t[: opener.start()]
        if re.search(r"[0-9:;|©ÏÌÃÄ]|\b[A-Z]{2,}\b|\b(?:is|IS|I5|Is)\b|[A-Z][a-z]+[A-Z]", prefix):
            t = t[opener.start():].lstrip("'‘\"")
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
    # "1911-1915. 1911-1915" / "„ Chủ nghĩa Mác.„ Chủ nghĩa Mác": the same line read twice
    text = re.sub(r"^[„\s]*(.+?)\.?[„\s]+\1\.?$", r"\1", text)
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


def apply_fixes(questions: list[dict], fixes: dict) -> None:
    """Proof-reading corrections made against the original screenshots.

    Value forms: [["old", "new"], ...] replaces in the stem and every option;
    {"question": str, "options": {"A": str}, "replace": [[old, new]]} sets fields.
    """
    by_id = {q["id"]: q for q in questions}
    missing = [qid for qid in fixes if qid not in by_id]
    if missing:
        print(f"  WARNING fixes for unknown ids: {missing}")
    for qid, fix in fixes.items():
        q = by_id.get(qid)
        if q is None:
            continue
        pairs = fix if isinstance(fix, list) else fix.get("replace", [])
        if isinstance(fix, dict):
            if "question" in fix:
                q["question"] = fix["question"]
            for letter, text in fix.get("options", {}).items():
                q["options"][letter] = text
        for old, new in pairs:
            if old not in q["question"] and not any(old in v for v in q["options"].values()):
                print(f"  WARNING {qid}: {old!r} not found")
            q["question"] = q["question"].replace(old, new)
            q["options"] = {k: v.replace(old, new) for k, v in q["options"].items()}


def tidy_text(text: str) -> str:
    """Drop OCR leftovers that survive every other pass: a stray leading dot and a
    line read twice ("1951. 1951", "X.. X")."""
    text = re.sub(r"^[.„\s]+", "", text).strip()
    m = re.fullmatch(r"(.+?)[.\s]+\1\.?", text)
    return m.group(1) if m else text


def _dedup_key(text: str) -> str:
    """Case/punctuation-insensitive form that keeps Vietnamese diacritics (binh ≠ bính)."""
    text = unicodedata.normalize("NFC", text.lower()).replace("“", '"').replace("”", '"')
    return re.sub(r"\s+", " ", re.sub(r"[^\w]+", " ", text)).strip()


def merge_duplicates(questions: list[dict]) -> list[dict]:
    """Merge questions that only became identical after proof-reading.

    OCR noise kept some copies of the same question apart during grouping; once the
    text is fixed they share the option set and (nearly) the same stem. Answers are
    remapped by option text, and disagreement marks the merged question uncertain.
    """
    kept: list[dict] = []
    for q in questions:
        opt_keys = {_dedup_key(t): k for k, t in q["options"].items()}
        twin = next(
            (
                k
                for k in kept
                if len(k["options"]) == len(q["options"])
                and {_dedup_key(t) for t in k["options"].values()} == set(opt_keys)
                and fuzz.ratio(_dedup_key(k["question"]), _dedup_key(q["question"])) >= 85
            ),
            None,
        )
        if twin is None:
            kept.append(q)
            continue
        to_twin = _letter_map(q, twin)
        mapped = sorted(to_twin[ch] for ch in q["answer"])
        twin["sources"].extend(q["sources"])
        twin["exams"] = list(dict.fromkeys(twin["exams"] + q["exams"]))
        notes = [twin["note"], q["note"]]
        if mapped == sorted(twin["answer"]):
            twin["uncertain"] = twin["uncertain"] and q["uncertain"]
        else:
            if twin["uncertain"] and not q["uncertain"]:
                twin["answer"] = mapped
            twin["uncertain"] = True
            notes.append(f"Các đề ghi đáp án khác nhau; chọn {''.join(twin['answer'])}.")
        twin["note"] = " ".join(dict.fromkeys(n for n in notes if n))
    return kept


def _letter_map(src: dict, dst: dict) -> dict[str, str]:
    by_text = {_dedup_key(t): k for k, t in dst["options"].items()}
    return {k: by_text[_dedup_key(t)] for k, t in src["options"].items()}


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # Windows consoles default to cp1252
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("ocr")
    ap.add_argument("out")
    ap.add_argument("--overrides", default="")
    ap.add_argument("--fixes", default="", help="per-question proof-reading fixes keyed by final id")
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

    if args.fixes and Path(args.fixes).is_file():
        apply_fixes(questions, json.loads(Path(args.fixes).read_text(encoding="utf-8")))
    for q in questions:
        q["question"] = tidy_text(q["question"])
        q["options"] = {k: tidy_text(v) for k, v in q["options"].items()}
    before = len(questions)
    questions = merge_duplicates(questions)
    print(f"  merged {before - len(questions)} duplicates revealed by proof-reading")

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
