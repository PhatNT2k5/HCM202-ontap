"""Tag every question with a course chapter (I..VI).

Score = TF-IDF cosine against the chapter's slide text + hand-picked keyword hits.
Usage: python scripts/classify_chapters.py <slides_dir> <questions.json> [--overrides scripts/chapter_overrides.json]
"""

from __future__ import annotations

import argparse
import json
import math
import re
import zipfile
from collections import Counter
from pathlib import Path

SESSION_TO_CHAPTER = {
    **{s: 1 for s in (2, 3)},
    **{s: 2 for s in (4, 5, 6)},
    **{s: 3 for s in range(7, 13)},
    **{s: 4 for s in range(13, 18)},
    **{s: 5 for s in range(19, 25)},
    **{s: 6 for s in range(25, 29)},
}

# phrase -> weight, per chapter (lowercase, with diacritics)
KEYWORDS: dict[int, dict[str, float]] = {
    1: {
        "khái niệm tư tưởng": 3, "đối tượng nghiên cứu": 3, "phương pháp nghiên cứu": 3, "nghiên cứu tư tưởng": 3,
        "phương pháp luận": 3, "nguyên tắc phương pháp": 3, "tính đảng và tính khoa học": 3, "lịch sử - cụ thể": 2,
        "lịch sử cụ thể": 2, "ý nghĩa của việc học": 3, "học tập môn": 3, "thống nhất giữa lý luận": 2,
        "kế thừa và phát triển": 2, "quan điểm toàn diện": 2, "hệ thống quan điểm": 2, "quan điểm thực tiễn": 2,
        "định nghĩa tư tưởng": 3, "đại hội": 1, "nền tảng tư tưởng": 2, "kim chỉ nam": 2, "văn kiện": 1,
    },
    2: {
        "hình thành": 2, "tiếp thu": 2, "nho giáo": 3, "phật giáo": 3, "tam dân": 3, "tôn trung sơn": 3,
        "thiên chúa": 2, "nguyễn tất thành": 3, "nguyễn ái quốc": 2, "nguyễn sinh sắc": 3, "hoàng thị loan": 3,
        "phan bội châu": 3, "phan châu trinh": 3, "hoàng hoa thám": 3, "nguyễn thái học": 3, "luận cương": 3,
        "sơ thảo": 2, "ra đi tìm đường": 3, "bản án chế độ": 3, "đường kách mệnh": 3, "quốc tế cộng sản": 2,
        "pác bó": 3, "giá trị tư tưởng": 3, "nhân tố chủ quan": 3, "truyền thống": 1, "cơ sở thực tiễn": 2,
        "cơ sở lý luận": 2, "giai đoạn": 1, "thời kỳ": 1, "năm nào": 1, "thời gian nào": 2, "ở anh": 2, "ở mỹ": 2,
        "ở pháp": 2, "lênin": 1, "chủ nghĩa mác": 1, "uruguay": 2, "unesco": 2, "tinh hoa": 2, "phương đông": 2,
        "phương tây": 2, "kitô": 2, "gia đình": 2, "quê hương": 2, "viện nghiên cứu": 2, "tác phẩm": 1,
    },
    3: {
        "độc lập dân tộc": 3, "giải phóng dân tộc": 3, "thuộc địa": 2, "chủ nghĩa xã hội": 2, "quá độ": 3,
        "cách mạng vô sản": 2, "bạo lực cách mạng": 3, "con đường cứu nước": 2, "tuyên ngôn độc lập": 2,
        "động lực": 2, "phân phối": 3, "kẻ thù": 2, "chủ nghĩa đế quốc": 2, "cách mạng tư sản": 2,
        "ruộng": 2, "tự do": 1, "chính quốc": 3, "chủ động sáng tạo": 2, "đặc trưng": 2, "mục tiêu": 1,
        "tính chất": 1, "nhiệm vụ": 1, "xây dựng chủ nghĩa xã hội": 3, "đi lên chủ nghĩa xã hội": 3,
    },
    4: {
        "đảng cộng sản": 2, "đảng viên": 2, "nhà nước": 3, "dân chủ": 2, "pháp luật": 3, "pháp quyền": 3,
        "pháp lý": 3, "cán bộ": 2, "tham nhũng": 3, "lãng phí": 3, "quan liêu": 3, "tự phê bình": 3,
        "phê bình": 2, "tập trung dân chủ": 3, "do dân": 3, "vì dân": 3, "của dân": 3, "hiến pháp": 3,
        "quốc hội": 3, "cầm quyền": 3, "lãnh đạo": 1, "bản chất giai cấp": 2, "đảng lao động": 3,
        "xây dựng đảng": 3, "trong sạch": 2, "đặc quyền": 3, "kỷ luật": 2, "đoàn kết trong đảng": 3,
        "đảng ta là": 2, "nhân dân lao động làm chủ": 2,
    },
    5: {
        "đoàn kết": 3, "đại đoàn kết": 4, "mặt trận": 4, "đoàn kết quốc tế": 4, "liên minh công": 3,
        "khối đại": 3, "việt minh": 3, "dân tộc thống nhất": 3, "lực lượng tiến bộ": 2, "phe xã hội": 2,
        "sức mạnh thời đại": 3, "hợp tác": 2, "hữu nghị": 2, "nước láng giềng": 2, "dân tộc bị áp bức": 2,
        "thêm bạn bớt thù": 3, "hiệp thương": 3,
    },
    6: {
        "văn hóa": 3, "văn hoá": 3, "đạo đức": 3, "con người": 2, "cần, kiệm": 3, "cần kiệm": 3, "liêm": 2,
        "chí công vô tư": 3, "trồng người": 3, "chủ nghĩa cá nhân": 3, "trung với nước": 3, "hiếu với dân": 3,
        "nêu gương": 3, "giáo dục": 2, "nghệ thuật": 2, "đời sống mới": 3, "yêu thương": 2, "tu dưỡng": 3,
        "nói đi đôi với làm": 3, "phẩm chất": 2, "nhân cách": 2, "dân tộc, khoa học": 3, "đại chúng": 2,
        "soi đường": 3, "mặt trận văn hóa": 2, "chiến sĩ": 1, "nhân nghĩa": 2, "lối sống": 2, "thực hành": 1,
    },
}

STOP = set(
    "và của là các những trong theo với cho được có không một này đó để từ thì về như mà hồ chí minh tư tưởng "
    "nào gì sau đây đâu người ta phải cần".split()
)


def tokens(text: str) -> list[str]:
    words = re.findall(r"[a-zà-ỹđ]+", text.lower())
    words = [w for w in words if w not in STOP]
    return words + [f"{a}_{b}" for a, b in zip(words, words[1:])]


def slide_texts(slides_dir: Path) -> dict[int, str]:
    out: dict[int, list[str]] = {c: [] for c in range(1, 7)}
    for f in slides_dir.glob("Session *.pptx"):
        m = re.match(r"Session (\d+)", f.name)
        if not m or int(m.group(1)) not in SESSION_TO_CHAPTER:
            continue
        chapter = SESSION_TO_CHAPTER[int(m.group(1))]
        with zipfile.ZipFile(f) as z:
            for name in z.namelist():
                if re.match(r"ppt/(slides|notesSlides)/\w+\d+\.xml$", name):
                    xml = z.read(name).decode("utf-8", "replace")
                    out[chapter].append(" ".join(re.findall(r"<a:t>([^<]*)</a:t>", xml)))
    return {c: " ".join(t) for c, t in out.items()}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("slides")
    ap.add_argument("questions")
    ap.add_argument("--overrides", default="")
    args = ap.parse_args()

    chapters = slide_texts(Path(args.slides))
    docs = {c: Counter(tokens(t)) for c, t in chapters.items()}
    df: Counter[str] = Counter()
    for d in docs.values():
        df.update(d.keys())
    idf = {t: math.log(7 / (1 + n)) + 1 for t, n in df.items()}

    def vec(counter: Counter[str]) -> dict[str, float]:
        v = {t: (1 + math.log(n)) * idf.get(t, 0) for t, n in counter.items() if t in idf}
        norm = math.sqrt(sum(x * x for x in v.values())) or 1
        return {t: x / norm for t, x in v.items()}

    chapter_vecs = {c: vec(d) for c, d in docs.items()}
    overrides: dict[str, int] = {}
    if args.overrides and Path(args.overrides).is_file():
        overrides = json.loads(Path(args.overrides).read_text(encoding="utf-8"))

    path = Path(args.questions)
    questions = json.loads(path.read_text(encoding="utf-8"))
    dist: Counter[int] = Counter()
    for q in questions:
        stem = q["question"].lower()
        full = (q["question"] + " " + " ".join(q["options"].values())).lower()
        qv = vec(Counter(tokens(full)))
        scores: dict[int, float] = {}
        for c in range(1, 7):
            cos = sum(x * chapter_vecs[c].get(t, 0) for t, x in qv.items())
            kw = sum(w for k, w in KEYWORDS[c].items() if k in stem) + 0.4 * sum(
                w for k, w in KEYWORDS[c].items() if k in full and k not in stem
            )
            scores[c] = cos * 10 + kw
        chapter = overrides.get(q["id"]) or max(scores, key=lambda c: scores[c])
        q["chapter"] = chapter
        dist[chapter] += 1
    path.write_text(json.dumps(questions, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("chapter distribution:", dict(sorted(dist.items())))


if __name__ == "__main__":
    main()
