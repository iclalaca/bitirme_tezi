#!/usr/bin/env python3
"""Rasterize the BI mark into favicon.ico and apple-icon.png."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

APP_DIR = Path(__file__).resolve().parents[1] / "app"

BLUE = (59, 130, 246)
INDIGO = (67, 56, 202)
WHITE = (255, 255, 255, 255)
EMERALD = (52, 211, 153, 255)


def lerp(a, b, t):
    return int(a + (b - a) * t)


def rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, size - 1, size - 1], radius=radius, fill=255
    )
    return mask


def paint_background(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size))
    px = img.load()
    denom = max(size - 1, 1)
    for y in range(size):
        for x in range(size):
            t = min(max((0.2 * x + 0.8 * y) / denom, 0.0), 1.0)
            px[x, y] = (
                lerp(BLUE[0], INDIGO[0], t),
                lerp(BLUE[1], INDIGO[1], t),
                lerp(BLUE[2], INDIGO[2], t),
                255,
            )
    img.putalpha(rounded_mask(size, max(int(size * 0.25), 2)))
    return img


def draw_mark(size: int) -> Image.Image:
    img = paint_background(size)
    draw = ImageDraw.Draw(img)
    s = size / 32.0

    def box(*vals):
        return [v * s for v in vals]

    inset = max(s * 1.15, 0.7)
    draw.rounded_rectangle(
        [inset, inset, size - 1 - inset, size - 1 - inset],
        radius=max(int(size * 0.21), 2),
        outline=(255, 255, 255, 56),
        width=max(int(round(s)), 1),
    )

    # Database platter — skip at 16px where it becomes noise
    if size >= 24:
        cx, cy, rx, ry = 16 * s, 8.4 * s, 9 * s, 2.8 * s
        draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=WHITE)

    bars = [
        (7.0, 18.2, 5.0, 7.8),
        (13.5, 14.2, 5.0, 11.8),
        (20.0, 10.8, 5.0, 15.2),
    ]
    radius = max(s * 1.45, 1.2)
    for x, y, w, h in bars:
        draw.rounded_rectangle(box(x, y, x + w, y + h), radius=radius, fill=WHITE)

    ax, ay, ar = 25.4 * s, 6.6 * s, max(2.35 * s, 1.6)
    draw.ellipse([ax - ar, ay - ar, ax + ar, ay + ar], fill=EMERALD)

    if size >= 64:
        img = img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=80, threshold=2))
    return img


def main() -> None:
    APP_DIR.mkdir(parents=True, exist_ok=True)
    master = draw_mark(256)
    ico_path = APP_DIR / "favicon.ico"
    master.save(ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
    apple_path = APP_DIR / "apple-icon.png"
    draw_mark(180).save(apple_path, format="PNG")
    print(f"Wrote {ico_path} ({ico_path.stat().st_size} bytes)")
    print(f"Wrote {apple_path} ({apple_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
