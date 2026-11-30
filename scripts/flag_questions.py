"""Flag questions whose OCR text looks wrong, for manual review.

A word is trusted when it appears in the lecture slides or is frequent in the
question bank; questions with untrusted words, UI noise or odd shapes are flagged.
Usage: python scripts/flag_questions.py <slides_dir> <questions.json> <out.json>
"""

import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path

WORD = re.compile(r"[a-zà-ỹđ]+")
NOISE = re.compile(r"(wering|answer|question|choice|choose|progress|fuoverflow|kizspy|[=|~<>{}\[\]@#^*€Ø])", re.I)


def slide_vocab(slides: Path) -> Counter:
    vocab: Counter = Counter()
    for f in slides.glob("*.pptx"):
        with zipfile.ZipFile(f) as z:
            for name in z.namelist():
                if name.endswith(".xml") and ("slides/" in name or "notesSlides/" in name):
                    xml = z.read(name).decode("utf-8", "replace")
                    vocab.update(WORD.findall(" ".join(re.findall(r"<a:t>([^<]*)</a:t>", xml)).lower()))
    return vocab


def main() -> None:
    slides, qpath, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    questions = json.loads(qpath.read_text(encoding="utf-8"))
    vocab = slide_vocab(slides)
    corpus: Counter = Counter()
    for q in questions:
        for t in [q["question"], *q["options"].values()]:
            corpus.update(WORD.findall(t.lower()))
    trusted = {w for w, n in vocab.items() if n >= 1} | {w for w, n in corpus.items() if n >= 4}

    flagged = []
    for q in questions:
        reasons = []
        texts = {"Q": q["question"], **q["options"]}
        for key, text in texts.items():
            bad = [w for w in WORD.findall(text.lower()) if w not in trusted and len(w) > 1]
            if bad:
                reasons.append(f"{key}:{','.join(sorted(set(bad))[:6])}")
            if NOISE.search(text):
                reasons.append(f"{key}:noise")
        stem = q["question"]
        if stem[:1].islower() or len(stem) < 20:
            reasons.append("Q:start")
        if any(len(v) < 2 for v in q["options"].values()):
            reasons.append("opt:short")
        if reasons:
            flagged.append({"id": q["id"], "reasons": reasons})
    out.write_text(json.dumps(flagged, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"flagged {len(flagged)} / {len(questions)}; slide vocab {len(vocab)} words")


if __name__ == "__main__":
    main()
