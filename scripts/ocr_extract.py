"""OCR every exam image and extract question + 4 options.

Usage:
    python scripts/ocr_extract.py <source_dir> <out_json> --tesseract PATH --tessdata DIR

Writes a raw JSON list (one entry per image) that build_data.py later merges
with the answer CSVs and de-duplicates.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict, dataclass, field
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

# "A.", "B,", "Ð.", "GC.", "1A.", "!A.", "Cc.1947", "C8" ... -> marker token + rest
MARKER_RE = re.compile(r"^\s*([^\s\.\,:]{1,3}?)\s*([\.\,:])\s*(.*)$")
BARE_MARKER_RE = re.compile(r"^\s*[lI|!]?([A-D])\s+(\S.*)$")
LETTER_ALIASES = {"Ð": "B", "Đ": "B", "8": "B", "G": "C", "Q": "C", "Ã": "A", "À": "A", "Á": "A"}
NOISE_RE = re.compile(
    r"(Đáp án|FuExam|Choose ?1|Chose|Multiple Choice|Question|Câu \d+|questions|Back|Next|"
    r"fuoverflow|Kizspy|TechdyBear|Answer|HCM202)",
    re.IGNORECASE,
)


@dataclass
class Seg:
    text: str
    left: int
    top: int
    bottom: int


@dataclass
class OcrResult:
    exam: str
    number: int
    image: str
    question: str = ""
    options: dict[str, str] = field(default_factory=dict)
    raw: str = ""
    error: str = ""


def crop_to_content(im: Image.Image) -> Image.Image:
    """FAP-style screenshots separate the answer checkboxes from the question
    with a long red vertical rule; keep only what is right of it."""
    rgb = np.asarray(im).astype(int)
    red = (rgb[:, :, 0] > 170) & (rgb[:, :, 1] < 90) & (rgb[:, :, 2] < 90)
    counts = red.sum(axis=0)
    cols = np.where(counts > im.height * 0.3)[0]
    if cols.size == 0:
        return im
    # leftmost rule; walk across its thickness only
    col = int(cols.min())
    rule_set = set(cols.tolist())
    while col + 1 in rule_set:
        col += 1
    rows = np.where(red[:, int(cols.min())])[0]
    top = max(int(rows.min()) - 28, 0)
    if im.width - col > im.width * 0.15:
        return im.crop((col + 4, top, im.width, im.height))
    # rule on the right edge (SU24 layout): content sits left of it, after the
    # checkbox column, which ends at the content box's grey left border
    left_part = np.asarray(im.convert("L"))[top:, : int(cols.min())]
    dark_cols = np.where((left_part < 200).sum(axis=0) > left_part.shape[0] * 0.4)[0]
    dark_cols = dark_cols[dark_cols < left_part.shape[1] * 0.3]
    start = int(dark_cols.max()) + 3 if dark_cols.size else 0
    return im.crop((start, top, int(cols.min()) - 2, im.height))


def preprocess(path: Path, scale: int = 2, crop: bool = True) -> bytes:
    """Upscale and binarize: keep only dark, unsaturated text pixels."""
    im = Image.open(path).convert("RGB")
    if crop:
        im = crop_to_content(im)
    im = im.resize((im.width * scale, im.height * scale), Image.LANCZOS)
    # dark text: every channel low. Watermarks (light gray), red rules and
    # green printed answers all have at least one bright channel.
    arr = np.asarray(im).max(axis=2)
    out = Image.fromarray(np.where(arr < 150, 0, 255).astype(np.uint8), mode="L")
    buf = BytesIO()
    out.save(buf, format="PNG")
    return buf.getvalue()


def run_tesseract(png: bytes, tesseract: str, tessdata: str, psm: str = "3") -> list[Seg]:
    env = {**os.environ, "TESSDATA_PREFIX": tessdata}
    proc = subprocess.run(
        [tesseract, "stdin", "stdout", "-l", "vie", "--psm", psm, "-c", "tessedit_create_tsv=1"],
        input=png,
        capture_output=True,
        env=env,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.decode("utf-8", "replace")[:300])
    grouped: dict[tuple[int, int, int], list[tuple[int, int, int, int, str]]] = {}
    for row in proc.stdout.decode("utf-8", "replace").splitlines()[1:]:
        cols = row.split("\t")
        if len(cols) < 12 or cols[0] != "5" or not cols[11].strip():
            continue
        key = (int(cols[2]), int(cols[3]), int(cols[4]))
        left, top, width, height = (int(c) for c in cols[6:10])
        grouped.setdefault(key, []).append((left, top, width, height, cols[11].strip()))

    segs: list[Seg] = []
    for words in grouped.values():
        words.sort(key=lambda w: w[0])
        heights = sorted(w[3] for w in words)
        gap_limit = max(heights[len(heights) // 2], 12) * 2.2
        current = [words[0]]
        for prev, word in zip(words, words[1:]):
            if word[0] - (prev[0] + prev[2]) > gap_limit:
                segs.append(_to_seg(current))
                current = []
            current.append(word)
        segs.append(_to_seg(current))
    segs.sort(key=lambda s: (s.top, s.left))
    return _merge_split_markers(segs)


def _to_seg(words: list[tuple[int, int, int, int, str]]) -> Seg:
    return Seg(
        text=" ".join(w[4] for w in words),
        left=min(w[0] for w in words),
        top=min(w[1] for w in words),
        bottom=max(w[1] + w[3] for w in words),
    )


def _merge_split_markers(segs: list[Seg]) -> list[Seg]:
    """Glue a lone marker ('B', 'D', '8') to the text segment on the same row."""
    lone = re.compile(r"^\W{0,2}[A-Za-zÐĐ8öÖ]{1,2}\W{0,2}$")
    used: set[int] = set()
    out: list[Seg] = []
    for i, s in enumerate(segs):
        if i in used:
            continue
        if lone.match(s.text.strip()):
            height = max(s.bottom - s.top, 10)
            partner = None
            for j, t in enumerate(segs):
                if j == i or j in used or t.left <= s.left:
                    continue
                if abs(t.top - s.top) < height * 0.8 and t.left - s.left < height * 12:
                    if partner is None or t.left < segs[partner].left:
                        partner = j
            if partner is not None:
                t = segs[partner]
                used.add(partner)
                letter = s.text.strip().strip(".,:")
                out.append(Seg(f"{letter}. {t.text.lstrip('.,: ')}", s.left, min(s.top, t.top), max(s.bottom, t.bottom)))
                continue
        out.append(s)
    out.sort(key=lambda x: (x.top, x.left))
    return out


def marker_of(text: str) -> tuple[str, str] | None:
    """Return (letter-guess, rest) if text looks like an option start."""
    m = MARKER_RE.match(text)
    if m and m.group(3).strip():
        token = re.sub(r"[^A-Za-zÀ-ỹĐđÐ0-9]", "", m.group(1))
        if 1 <= len(token) <= 2:
            for ch in reversed(token):
                up = ch.upper()
                if up in "ABCD":
                    return up, m.group(3)
                if ch in LETTER_ALIASES:
                    return LETTER_ALIASES[ch], m.group(3)
            if token.lower() in {"c", "cc"}:
                return "C", m.group(3)
            return "?", m.group(3)
    m = BARE_MARKER_RE.match(text)
    if m:
        return m.group(1), m.group(2)
    return None


def parse(segs: list[Seg], need: int = 4) -> tuple[str, dict[str, str]]:
    line_h = int(np.median([s.bottom - s.top for s in segs])) if segs else 20
    tol = max(line_h * 1.5, 30)

    marked = [(i, marker_of(s.text)) for i, s in enumerate(segs)]
    candidates = [i for i, mk in marked if mk and mk[0] == "A"]
    if need == 4:
        candidates += [i for i, mk in marked if mk and mk[0] != "A"]
    # candidate A marker: needs need-1 more markers aligned on the same column
    for a_idx in candidates:
        mk = marked[a_idx][1]
        assert mk is not None
        col = segs[a_idx].left
        starts = [(a_idx, "A", mk[1])]
        for j in range(a_idx + 1, len(segs)):
            if len(starts) == need:
                break
            m2 = marked[j][1]
            if m2 and abs(segs[j].left - col) <= tol:
                starts.append((j, "ABCD"[len(starts)], m2[1]))
        if len(starts) == need:
            return _assemble(segs, starts, col, tol, line_h)
    return "", {}


def _assemble(
    segs: list[Seg], starts: list[tuple[int, str, str]], col: int, tol: float, line_h: int
) -> tuple[str, dict[str, str]]:
    def in_column(s: Seg) -> bool:
        return s.left >= col - tol

    a_idx = starts[0][0]
    q_parts: list[str] = []
    prev_top = segs[a_idx].top
    for s in reversed(segs[:a_idx]):
        if not in_column(s):
            continue
        if prev_top - s.bottom > line_h * 2.6:
            break
        if NOISE_RE.search(s.text) and len(s.text) < 60:
            break
        q_parts.insert(0, s.text)
        prev_top = s.top

    options: dict[str, str] = {}
    for k, (idx, letter, first) in enumerate(starts):
        end = starts[k + 1][0] if k + 1 < len(starts) else len(segs)
        parts = [first]
        prev_bottom = segs[idx].bottom
        for s in segs[idx + 1 : end]:
            if not in_column(s):
                continue
            if s.top - prev_bottom > line_h * 1.8 or (NOISE_RE.search(s.text) and len(s.text) < 40):
                break
            if s.text.strip() not in " ".join(parts):  # some layouts render a line twice
                parts.append(s.text)
            prev_bottom = s.bottom
        options[letter] = " ".join(parts).strip()
    return " ".join(q_parts).strip(), options


def process(job: tuple[str, int, str, str, str]) -> OcrResult:
    exam, number, path, tesseract, tessdata = job
    res = OcrResult(exam=exam, number=number, image=Path(path).name)
    try:
        # retry with other page-segmentation modes / scales when lines go missing
        # some questions really have only 3 options: accept that only after
        # every 4-option attempt failed
        attempts = [
            (4, 2, "3", True), (4, 2, "6", True), (4, 2, "3", False), (4, 2, "6", False), (4, 3, "4", False),
            (4, 2, "11", False), (4, 1, "3", False), (3, 2, "3", True), (3, 2, "3", False), (3, 2, "6", False),
        ]
        for need, scale, psm, crop in attempts:
            segs = run_tesseract(preprocess(Path(path), scale, crop), tesseract, tessdata, psm)
            raw = "\n".join(f"{s.left}:{s.text}" for s in segs)
            res.raw = res.raw or raw
            question, options = parse(segs, need)
            if options and all(len(v) > 0 for v in options.values()):
                res.question, res.options, res.raw = question, options, raw
                break
        if not res.options:
            res.error = "options-not-found"
    except Exception as exc:  # report per-image, keep the batch going
        res.error = f"{type(exc).__name__}: {exc}"
    return res


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("out")
    ap.add_argument("--tesseract", default="tesseract")
    ap.add_argument("--tessdata", required=True)
    ap.add_argument("--only", default="", help="substring filter on image filename")
    ap.add_argument("--workers", type=int, default=max((os.cpu_count() or 4) - 2, 2))
    args = ap.parse_args()

    jobs: list[tuple[str, int, str, str, str]] = []
    for exam_dir in sorted(Path(args.source).iterdir()):
        img_dir = exam_dir / "anh_cau_hoi"
        if not img_dir.is_dir():
            continue
        for img in sorted(img_dir.iterdir()):
            if args.only and args.only not in img.name:
                continue
            m = re.search(r"_(\d+)\.\w+$", img.name)
            if m:
                jobs.append((exam_dir.name, int(m.group(1)), str(img), args.tesseract, args.tessdata))

    results: list[OcrResult] = []
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        for i, res in enumerate(pool.map(process, jobs, chunksize=4), 1):
            results.append(res)
            if i % 100 == 0:
                print(f"{i}/{len(jobs)}", file=sys.stderr, flush=True)

    failed = [r for r in results if r.error]
    print(f"done: {len(results)} images, {len(failed)} failed", file=sys.stderr)
    Path(args.out).write_text(
        json.dumps([asdict(r) for r in results], ensure_ascii=False, indent=1), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
