"""生成《四季庭院》的 PNG 图标。

不依赖外部图片素材；从 1024 像素母版缩小，边缘更平滑。
运行：python scripts/make_icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)

BASE = 1024
CREAM = "#f4eddf"
MOSS = "#6b8762"
MOSS_DEEP = "#50694c"
INK_CREAM = "#fff9ed"
GOLD = "#e4b45c"
FONT_PATH = Path("C:/Windows/Fonts/STKAITI.TTF")


def font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [
        FONT_PATH,
        Path("C:/Windows/Fonts/simkai.ttf"),
        Path("C:/Windows/Fonts/simsun.ttc"),
        Path("C:/Windows/Fonts/msyh.ttc"),
    ]
    for path in candidates:
        if path.exists():
            return ImageFont.truetype(str(path), size)
    raise RuntimeError("没有找到可用的中文字体。")


def draw_icon(path: Path, size: int, *, maskable: bool = False) -> None:
    s = BASE  # 母版尺寸
    image = Image.new("RGBA", (s, s), CREAM)
    draw = ImageDraw.Draw(image, "RGBA")

    # 纸张质感的几块浅色圆斑
    draw.ellipse((-180, -220, 420, 380), fill=(255, 250, 238, 120))
    draw.ellipse((640, 660, 1180, 1200), fill=(224, 232, 211, 150))
    draw.ellipse((-120, 700, 320, 1140), fill=(239, 221, 194, 110))

    # 中央苔藓绿圆章
    radius = s * (0.325 if maskable else 0.382)
    center = s / 2
    shadow_offset = s * 0.018
    draw.ellipse(
        (
            center - radius,
            center - radius + shadow_offset,
            center + radius,
            center + radius + shadow_offset,
        ),
        fill=(70, 82, 55, 38),
    )
    draw.ellipse(
        (center - radius, center - radius, center + radius, center + radius),
        fill=MOSS_DEEP,
    )
    inner_r = radius * 0.965
    draw.ellipse(
        (center - inner_r, center - inner_r, center + inner_r, center + inner_r),
        fill=MOSS,
    )

    # 细圆环
    ring_r = radius * 0.88
    ring_width = max(2, int(s * 0.009))
    draw.ellipse(
        (
            center - ring_r,
            center - ring_r,
            center + ring_r,
            center + ring_r,
        ),
        outline=(250, 244, 231, 205),
        width=ring_width,
    )

    # 淡淡的高光，让圆章不那么平
    highlight = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    hdraw = ImageDraw.Draw(highlight, "RGBA")
    hdraw.ellipse(
        (center - radius * 0.78, center - radius * 0.9, center + radius * 0.2, center - radius * 0.1),
        fill=(255, 255, 255, 20),
    )
    image.alpha_composite(highlight)

    draw = ImageDraw.Draw(image, "RGBA")
    glyph = "季"
    glyph_font = font(int((s * (0.46 if maskable else 0.55))))
    box = draw.textbbox((0, 0), glyph, font=glyph_font)
    glyph_w = box[2] - box[0]
    glyph_h = box[3] - box[1]
    glyph_x = center - glyph_w / 2 - box[0]
    glyph_y = center - glyph_h / 2 - box[1] - s * 0.012
    draw.text((glyph_x, glyph_y), glyph, font=glyph_font, fill=INK_CREAM)

    # 金色小太阳，像季节印章旁的一粒光
    sun_x = center + radius * 0.48
    sun_y = center - radius * 0.52
    sun_r = s * (0.032 if maskable else 0.034)
    draw.ellipse(
        (sun_x - sun_r, sun_y - sun_r, sun_x + sun_r, sun_y + sun_r),
        fill=GOLD,
    )
    draw.ellipse(
        (sun_x - sun_r * 0.36, sun_y - sun_r * 0.36, sun_x + sun_r * 0.36, sun_y + sun_r * 0.36),
        fill=(255, 239, 190, 190),
    )

    image = image.resize((size, size), Image.Resampling.LANCZOS)
    if image.mode != "RGBA":
        image = image.convert("RGBA")
    image.save(path, "PNG", optimize=True)


def main() -> None:
    draw_icon(OUT / "icon-512.png", 512)
    draw_icon(OUT / "icon-192.png", 192)
    draw_icon(OUT / "icon-maskable-512.png", 512, maskable=True)
    # 小尺寸浏览器图标也用到它
    draw_icon(OUT / "icon-32.png", 32)
    print("已生成图标：", ", ".join(p.name for p in sorted(OUT.glob("*.png"))))


if __name__ == "__main__":
    main()
