"""生成《折月》的 PWA 图标。

画面：夜空底、金色新月、云上两块等距石板和一盏小灯。
运行：python scripts/make_icons.py
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)

SIZE = 1024


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def background():
    top = np.array([11, 17, 44], dtype=np.float32)
    mid = np.array([33, 34, 76], dtype=np.float32)
    bottom = np.array([78, 55, 98], dtype=np.float32)
    ys = np.linspace(0, 1, SIZE, dtype=np.float32)[:, None]
    colors = np.where(
        ys[:, :, None] < 0.6,
        top[None, None, :] + (mid - top)[None, None, :] * (ys[:, :, None] / 0.6),
        mid[None, None, :] + (bottom - mid)[None, None, :] * ((ys[:, :, None] - 0.6) / 0.4),
    )
    colors = np.repeat(colors, SIZE, axis=1)
    return Image.fromarray(colors.astype("uint8"), "RGB").convert("RGBA")


def draw_glow(image, center, radius, color, alpha=70):
    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)
    steps = 18
    for i in range(steps, 0, -1):
        r = radius * i / steps
        a = int(alpha * (1 - i / steps) ** 1.7)
        draw.ellipse((center[0] - r, center[1] - r, center[0] + r, center[1] + r), fill=(*color, a))
    image.alpha_composite(glow)


def draw_art(image, maskable: bool):
    art = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(art, "RGBA")
    cx, cy = 438, 430
    r = 238
    # 月晕
    halo = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    hdraw = ImageDraw.Draw(halo)
    for i in range(26, 0, -1):
        rr = r + i * 11
        hdraw.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(255, 224, 160, int(2.4 * (26 - i))))
    art.alpha_composite(halo)

    # 新月：完整圆减去右上方的圆
    moon = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    mdraw = ImageDraw.Draw(moon)
    mdraw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(250, 231, 184, 255))
    cut_x, cut_y, cut_r = cx + 92, cy - 78, r - 14
    mdraw.ellipse((cut_x - cut_r, cut_y - cut_r, cut_x + cut_r, cut_y + cut_r), fill=(0, 0, 0, 0))
    # 月面的一点暖色纹理
    face = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    fdraw = ImageDraw.Draw(face)
    fdraw.ellipse((cx - 170, cy + 55, cx - 90, cy + 135), fill=(212, 172, 117, 55))
    fdraw.ellipse((cx - 140, cy - 60, cx - 80, cy - 10), fill=(212, 172, 117, 40))
    face = Image.composite(face, Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0)), moon.getchannel("A"))
    moon.alpha_composite(face)
    art.alpha_composite(moon)

    # 等距石板
    def slab(x, y, half_w, half_h, thickness, top, left, right):
        pts_top = [(x, y - half_h), (x + half_w, y), (x, y + half_h), (x - half_w, y)]
        left_face = [
            (x - half_w, y),
            (x, y + half_h),
            (x, y + half_h + thickness),
            (x - half_w, y + thickness),
        ]
        right_face = [
            (x, y + half_h),
            (x + half_w, y),
            (x + half_w, y + thickness),
            (x, y + half_h + thickness),
        ]
        draw.polygon(left_face, fill=left)
        draw.polygon(right_face, fill=right)
        draw.polygon(pts_top, fill=top)
        draw.line(pts_top + [pts_top[0]], fill=(255, 246, 225, 90), width=5)

    slab(568, 760, 235, 118, 92, (247, 235, 214, 255), (169, 148, 192, 255), (211, 188, 196, 255))
    slab(758, 632, 126, 63, 58, (240, 200, 188, 255), (174, 119, 139, 255), (207, 154, 159, 255))
    # 顶面的一点高光
    draw.polygon(
        [(568, 648), (760, 744), (568, 839), (386, 748)],
        fill=None,
        outline=(255, 250, 235, 80),
    )
    # 小灯
    lamp_x, lamp_y = 760, 520
    draw_glow_local = [
        (lamp_x, lamp_y, 96, (255, 211, 124, 95)),
        (lamp_x, lamp_y, 58, (255, 226, 163, 140)),
    ]
    for gx, gy, gr, gcolor in draw_glow_local:
        for i in range(9, 0, -1):
            rr = gr * i / 9
            draw.ellipse((gx - rr, gy - rr, gx + rr, gy + rr), fill=(*gcolor[:3], int(gcolor[3] * (1 - i / 9) ** 1.5)))
    draw.ellipse((lamp_x - 24, lamp_y - 24, lamp_x + 24, lamp_y + 24), fill=(246, 205, 126, 255))
    draw.ellipse((lamp_x - 11, lamp_y - 11, lamp_x + 11, lamp_y + 11), fill=(255, 247, 220, 255))

    if maskable:
        scale = 0.82
        art = art.resize((round(SIZE * scale), round(SIZE * scale)), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        canvas.alpha_composite(art, ((SIZE - art.width) // 2, (SIZE - art.height) // 2))
        return canvas
    return art


def make_icon(path: Path, size: int, maskable: bool = False):
    image = background()
    # 星点
    stars = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(stars)
    rng = np.random.default_rng(20261216)
    for _ in range(70):
        x = int(rng.uniform(40, SIZE - 40))
        y = int(rng.uniform(40, SIZE - 280))
        r = float(rng.uniform(1.5, 4.5))
        alpha = int(rng.uniform(70, 190))
        if 180 < x < 760 and 150 < y < 650:
            continue
        sdraw.ellipse((x - r, y - r, x + r, y + r), fill=(255, 246, 220, alpha))
    image.alpha_composite(stars)
    draw_glow(image, (470, 430), 420, (255, 219, 153), 38)
    image.alpha_composite(draw_art(image, maskable))
    # 暗角
    vignette = Image.new("L", (SIZE, SIZE), 0)
    vdraw = ImageDraw.Draw(vignette)
    vdraw.ellipse((-SIZE * 0.25, -SIZE * 0.25, SIZE * 1.25, SIZE * 1.25), fill=255)
    vmask = Image.new("L", (SIZE, SIZE), 255)
    vmask = Image.composite(Image.new("L", (SIZE, SIZE), 0), Image.new("L", (SIZE, SIZE), 255), vignette)
    dark = Image.new("RGBA", (SIZE, SIZE), (4, 7, 20, 255))
    dark.putalpha(vmask.point(lambda value: int(value * 0.34)))
    image.alpha_composite(dark)

    image = image.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    image.save(path, "PNG", optimize=True)


def main():
    make_icon(OUT / "icon-512.png", 512)
    make_icon(OUT / "icon-192.png", 192)
    make_icon(OUT / "icon-maskable-512.png", 512, maskable=True)
    print("icons written")


if __name__ == "__main__":
    main()
