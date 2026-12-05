"""Render the app icons (PWA, Apple touch, favicon) from the three-leaf logo in src/app/Logo.tsx.

Run: python scripts/make_icons.py   (needs Pillow)
Writes into public/art/. The PNG names differ from the old cat icons on purpose:
installed apps only refresh their launcher/desktop icon when the manifest icon URLs change.
 The SVG favicon is written as text, the PNGs are drawn at 4x and
downscaled for smooth edges.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "art"

INK = (14, 42, 30)  # --ink
ACCENT_FROM = (155, 227, 111)  # --accent-from
ACCENT_TO = (60, 207, 180)  # --accent-to
STEM = (255, 255, 255)

Point = tuple[float, float]

# Logo.tsx paths, in its 32x32 viewBox: (start, [cubic segments], opacity)
LEAVES: list[tuple[Point, list[tuple[Point, Point, Point]], float]] = [
    ((16, 15), [((16, 9), (19.5, 4.5), (25, 3.5)), ((25.5, 9.5), (22, 14), (16, 15))], 1.0),
    ((16, 15), [((16, 9), (12.5, 4.5), (7, 3.5)), ((6.5, 9.5), (10, 14), (16, 15))], 0.75),
    ((16, 16), [((10.5, 16.5), (7, 20.5), (6.5, 26)), ((12, 26), (16, 22), (16, 16))], 0.9),
]
STEM_LINE: tuple[Point, Point] = ((16, 15), (16, 29))
STEM_WIDTH = 2.0


def cubic(p0: Point, p1: Point, p2: Point, p3: Point, steps: int = 48) -> list[Point]:
    pts = []
    for i in range(1, steps + 1):
        t = i / steps
        u = 1 - t
        pts.append(
            (
                u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
            )
        )
    return pts


def gradient(size: int) -> Image.Image:
    """Diagonal accent gradient, top-left to bottom-right, like the logo's linearGradient."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(ACCENT_FROM, ACCENT_TO))
    return img


def draw_logo(canvas: Image.Image, box: float, offset: tuple[float, float]) -> None:
    """Paint the logo so its 32-unit viewBox covers `box` pixels starting at `offset`."""
    s = box / 32
    ox, oy = offset

    def tr(p: Point) -> Point:
        return (ox + p[0] * s, oy + p[1] * s)

    grad = gradient(canvas.width)
    for start, segments, opacity in LEAVES:
        pts = [tr(start)]
        cur = start
        for c1, c2, end in segments:
            pts += [tr(p) for p in cubic(cur, c1, c2, end)]
            cur = end
        mask = Image.new("L", canvas.size, 0)
        ImageDraw.Draw(mask).polygon(pts, fill=round(255 * opacity))
        canvas.paste(grad, (0, 0), mask)

    (x0, y0), (x1, y1) = tr(STEM_LINE[0]), tr(STEM_LINE[1])
    w = STEM_WIDTH * s
    # a vertical stroke with round caps is a pill
    ImageDraw.Draw(canvas).rounded_rectangle([x0 - w / 2, y0 - w / 2, x1 + w / 2, y1 + w / 2], radius=w / 2, fill=STEM)


def render(size: int, *, logo_ratio: float, rounded: bool) -> Image.Image:
    big = size * 4
    bg = Image.new("RGB", (big, big), INK)
    box = big * logo_ratio
    # the glyph sits a little low in its viewBox (y 3.5…29); nudge it up to look centred
    draw_logo(bg, box, ((big - box) / 2, (big - box) / 2 - box * 0.008))
    if not rounded:
        return bg.resize((size, size), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, big - 1, big - 1], radius=round(big * 0.22), fill=255)
    out = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    out.paste(bg, (0, 0), mask)
    return out.resize((size, size), Image.LANCZOS)


FAVICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9be36f"/>
      <stop offset="1" stop-color="#3ccfb4"/>
    </linearGradient>
  </defs>
  <rect width="32" height="32" rx="7" fill="#0e2a1e"/>
  <g transform="translate(3.2 3.2) scale(0.8)">
    <path d="M16 15C16 9 19.5 4.5 25 3.5 25.5 9.5 22 14 16 15Z" fill="url(#g)"/>
    <path d="M16 15C16 9 12.5 4.5 7 3.5 6.5 9.5 10 14 16 15Z" fill="url(#g)" opacity=".75"/>
    <path d="M16 16C10.5 16.5 7 20.5 6.5 26 12 26 16 22 16 16Z" fill="url(#g)" opacity=".9"/>
    <path d="M16 15V29" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
  </g>
</svg>
"""


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    targets = {
        # "any" icons: rounded tile, as shown in launchers that do not mask
        "leaf-icon-192.png": render(192, logo_ratio=0.72, rounded=True),
        "leaf-icon-512.png": render(512, logo_ratio=0.72, rounded=True),
        # maskable: full bleed, logo inside the 80% safe zone
        "leaf-icon-maskable-512.png": render(512, logo_ratio=0.56, rounded=False),
        # iOS rounds the corners itself and dislikes transparency
        "leaf-apple-touch-icon.png": render(180, logo_ratio=0.66, rounded=False).convert("RGB"),
        "leaf-favicon-32.png": render(32, logo_ratio=0.86, rounded=True),
    }
    for name, img in targets.items():
        img.save(OUT / name, optimize=True)
        print(f"wrote {name} {img.size}")
    (OUT / "favicon.svg").write_text(FAVICON_SVG, encoding="utf-8")
    print("wrote favicon.svg")


if __name__ == "__main__":
    main()
