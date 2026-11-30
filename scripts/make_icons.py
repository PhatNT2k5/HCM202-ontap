"""Build the app icons: the reading pixel cat on a brand-blue rounded tile.

Usage: python scripts/make_icons.py <cat.webp> <out_dir>

Outputs (in out_dir):
  app-icon-192.png, app-icon-512.png  rounded tile, transparent corners (purpose "any")
  app-icon-maskable-512.png     full-bleed square, cat inside the 80% safe zone
  apple-touch-icon.png          full-bleed 180px, no transparency (iOS rounds it)
  favicon-32.png, mark.png      head-only crop, readable at tiny sizes
"""

from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

TOP = (86, 122, 226)  # lighter brand blue
BOTTOM = (38, 64, 156)  # darker brand blue (#2F4FB5 sits in between)


def main_blob(path: Path) -> Image.Image:
    """Crop to the largest opaque blob, dropping the loose sparkles around the cat."""
    im = Image.open(path).convert("RGBA")
    alpha = im.getchannel("A")
    w, h = im.size
    solid = [[alpha.getpixel((x, y)) > 16 for x in range(w)] for y in range(h)]
    seen = [[False] * w for _ in range(h)]
    best: list[tuple[int, int]] = []
    for sy in range(h):
        for sx in range(w):
            if not solid[sy][sx] or seen[sy][sx]:
                continue
            blob, queue = [], deque([(sx, sy)])
            seen[sy][sx] = True
            while queue:
                x, y = queue.popleft()
                blob.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and solid[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        queue.append((nx, ny))
            if len(blob) > len(best):
                best = blob
    keep = Image.new("L", im.size, 0)
    for x, y in best:
        keep.putpixel((x, y), 255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), keep)
    return out.crop(keep.getbbox())


def gradient(size: int) -> Image.Image:
    base = Image.new("RGBA", (size, size))
    draw = ImageDraw.Draw(base)
    for y in range(size):
        f = y / max(size - 1, 1)
        draw.line([(0, y), (size, y)], fill=tuple(round(TOP[i] * (1 - f) + BOTTOM[i] * f) for i in range(3)) + (255,))
    return base


def tile(art: Image.Image, size: int, fill: float, rounded: bool, dy: float = 0.03) -> Image.Image:
    canvas = gradient(size)
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=round(size * 0.22), fill=255)
        clear = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        clear.paste(canvas, (0, 0), mask)
        canvas = clear
    h = round(size * fill)
    w = round(art.width * h / art.height)
    if w > size * fill:
        w = round(size * fill)
        h = round(art.height * w / art.width)
    scaled = art.resize((w, h), Image.LANCZOS)
    canvas.alpha_composite(scaled, ((size - w) // 2, (size - h) // 2 + round(size * dy)))
    return canvas


def main() -> None:
    cat = main_blob(Path(sys.argv[1]))
    head = cat.crop((0, 0, cat.width, round(cat.height * 0.6)))
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    tile(cat, 512, 0.78, rounded=True).save(out / "app-icon-512.png")
    tile(cat, 192, 0.78, rounded=True).save(out / "app-icon-192.png")
    tile(cat, 512, 0.62, rounded=False, dy=0.02).save(out / "app-icon-maskable-512.png")
    tile(cat, 180, 0.76, rounded=False).convert("RGB").save(out / "apple-touch-icon.png")
    tile(head, 32, 0.86, rounded=True, dy=0.02).save(out / "favicon-32.png")
    tile(head, 96, 0.84, rounded=True, dy=0.02).save(out / "mark.png")
    print("icons written to", out)


if __name__ == "__main__":
    main()
