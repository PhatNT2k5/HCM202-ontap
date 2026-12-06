"""Render the app icons (PWA, Apple touch, favicon) from the book-and-leaf artwork.

Run: python scripts/make_icons.py   (needs Pillow)
Reads scripts/assets/app-icon-source.webp and writes into public/art/.
The logo is cut out of the source and re-centred on a clean mint tile, drawn at 4x
and downscaled for smooth edges.
Installed apps only refresh their launcher/desktop icon when the manifest icon URLs
change, so give the files a new prefix whenever the artwork changes.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "scripts" / "assets" / "app-icon-source.webp"
OUT = ROOT / "public" / "art"
PREFIX = "book-leaf"

TILE = (228, 251, 236)  # the source's own pale-green tile colour
LOGO_BOX = (184, 242, 1071, 939)  # logo bounds in the 1254px source, plus a 10px margin


def render(logo: Image.Image, size: int, *, logo_ratio: float, rounded: bool) -> Image.Image:
    """Centre the logo on a tile, spanning `logo_ratio` of its width."""
    big = size * 4
    tile = Image.new("RGB", (big, big), TILE)
    w = round(big * logo_ratio)
    h = round(w * logo.height / logo.width)
    tile.paste(logo.resize((w, h), Image.LANCZOS), ((big - w) // 2, (big - h) // 2))
    if not rounded:
        return tile.resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, big - 1, big - 1], radius=round(big * 0.2), fill=255)
    out = tile.convert("RGBA")
    out.putalpha(mask)
    return out.resize((size, size), Image.LANCZOS)


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"missing source artwork: {SOURCE}")
    logo = Image.open(SOURCE).convert("RGB").crop(LOGO_BOX)
    OUT.mkdir(parents=True, exist_ok=True)
    targets = {
        # tab favicons: the logo fills nearly the whole tile so it reads at 16-32px
        "favicon-32.png": render(logo, 32, logo_ratio=0.92, rounded=True),
        "favicon-64.png": render(logo, 64, logo_ratio=0.92, rounded=True),
        # "any" icons: rounded tile, as shown in launchers that do not mask
        "icon-192.png": render(logo, 192, logo_ratio=0.78, rounded=True),
        "icon-512.png": render(logo, 512, logo_ratio=0.78, rounded=True),
        # maskable: full bleed, logo inside the central safe zone
        "icon-maskable-512.png": render(logo, 512, logo_ratio=0.62, rounded=False),
        # iOS rounds the corners itself and dislikes transparency
        "apple-touch-icon.png": render(logo, 180, logo_ratio=0.74, rounded=False),
    }
    for name, img in targets.items():
        img.save(OUT / f"{PREFIX}-{name}", optimize=True)
        print(f"wrote {PREFIX}-{name} {img.size}")


if __name__ == "__main__":
    main()
