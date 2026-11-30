"""Resize/crop the hand-made pixel assets into web-ready files.

Usage: python scripts/prepare_assets.py <input_dir_with_1..12> <out_dir>
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

CATS = {
    "1.png": "cat-sit",
    "2.webp": "cat-happy",
    "3.png": "cat-sad",
    "4.webp": "cat-read",
    "5.png": "cat-sleep",
    "6.webp": "cat-trophy",
    "10.webp": "logo",
    "11.webp": "cat-mailbox",
}
ICON_NAMES = [
    ["flower", "sprout", "sparkle", "crystal", "tulip", "branch"],
    ["flower-2", "flower-3", "flower-4", "pot", "cloud", "cloud-2"],
    ["mushroom", "mushroom-2", "mushroom-3", "mushroom-4", "cloud-3", "cloud-4"],
    ["cloud-5", "cloud-6", "cloud-7", "cloud-8", "mushroom-5", "mushroom-6"],
    ["heart", "heart-2", "heart-3", "berries", "star", "leaf"],
    ["book", "watering-can", "star-2", "sparkles", "acorn", "leaf-2"],
]


def trim(im: Image.Image, pad: int = 4) -> Image.Image:
    bbox = im.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    return im.crop((max(l - pad, 0), max(t - pad, 0), min(r + pad, im.width), min(b + pad, im.height)))


def fit(im: Image.Image, max_side: int) -> Image.Image:
    scale = max_side / max(im.size)
    if scale >= 1:
        return im
    return im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)


def main() -> None:
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    (out / "icons").mkdir(parents=True, exist_ok=True)

    for name, slug in CATS.items():
        im = trim(Image.open(src / name).convert("RGBA"))
        fit(im, 420).save(out / f"{slug}.webp", quality=92, method=6)

    scene = trim(Image.open(src / "7.webp").convert("RGBA"))
    fit(scene, 1200).save(out / "scene.webp", quality=90, method=6)

    ground = trim(Image.open(src / "8.webp").convert("RGBA"), pad=0)
    fit(ground, 1400).save(out / "ground.webp", quality=90, method=6)

    sheet = Image.open(src / "9.webp").convert("RGBA")
    cell = sheet.width / 6
    for r, row in enumerate(ICON_NAMES):
        for c, slug in enumerate(row):
            box = (round(c * cell), round(r * cell), round((c + 1) * cell), round((r + 1) * cell))
            icon = trim(sheet.crop(box), pad=2)
            fit(icon, 96).save(out / "icons" / f"{slug}.webp", quality=92, method=6)

    logo = trim(Image.open(src / "10.webp").convert("RGBA"))
    logo.resize((32, 32), Image.LANCZOS).save(out / "favicon-32.png")
    # app icons (192/512/maskable/apple-touch) come from scripts/make_icons.py
    print("assets written to", out)


if __name__ == "__main__":
    main()
