"""Build PWA icons from the pixel logo (cream background so iOS/Android
don't fill transparency with black).

Usage: python scripts/make_icons.py <logo.png|webp> <out_dir>
"""

import sys
from pathlib import Path

from PIL import Image

CREAM = (250, 247, 240, 255)


def trimmed(path: Path) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    bbox = im.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
    return im.crop(bbox) if bbox else im


def compose(logo: Image.Image, size: int, fill: float) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), CREAM)
    side = round(size * fill)
    scaled = logo.resize((side, side), Image.LANCZOS)
    canvas.alpha_composite(scaled, ((size - side) // 2, (size - side) // 2))
    return canvas


def main() -> None:
    logo = trimmed(Path(sys.argv[1]))
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    compose(logo, 192, 0.86).save(out / "icon-192.png")
    compose(logo, 512, 0.86).save(out / "icon-512.png")
    # maskable: keep the logo inside the 80% safe zone
    compose(logo, 512, 0.66).save(out / "icon-maskable-512.png")
    compose(logo, 180, 0.84).convert("RGB").save(out / "apple-touch-icon.png")
    print("icons written to", out)


if __name__ == "__main__":
    main()
