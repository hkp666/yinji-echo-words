"""从「音记」现有图标生成 Android 启动图标和启动页资源。

生成：
- mipmap-*/ic_launcher.png、ic_launcher_round.png（传统图标）
- mipmap-*/ic_launcher_foreground.png（自适应图标前景）
- drawable*/splash.png（启动页）
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android" / "app" / "src" / "main" / "res"
ICON_512 = ROOT / "assets" / "icon-512.png"
ICON_BLEED = ROOT / "assets" / "icon-maskable-512.png"

BG = (244, 239, 228)
INK = (23, 58, 49)
ACCENT = (182, 66, 40)
CREAM = (255, 246, 229, 255)
CORAL = (232, 140, 108, 255)
GOLD = (240, 207, 141, 255)
TOP = (31, 74, 63)
BOTTOM = (15, 44, 36)

DENSITIES = {
    "mdpi": 1.0,
    "hdpi": 1.5,
    "xhdpi": 2.0,
    "xxhdpi": 3.0,
    "xxxhdpi": 4.0,
}


def find_font(candidates):
    for candidate in candidates:
        if Path(candidate).exists():
            return candidate
    return None


def make_font(path, size, index=0):
    if path is None:
        return ImageFont.load_default()
    try:
        return ImageFont.truetype(path, size=size, index=index)
    except OSError:
        return ImageFont.load_default()


def make_serif_font(target_height):
    """按实际字面高度挑 a 的字号，和 PWA 图标保持一致的比例。"""
    path = find_font(
        [
            "C:/Windows/Fonts/georgiab.ttf",
            "C:/Windows/Fonts/georgia.ttf",
            "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
        ]
    )
    if path is None:
        return ImageFont.load_default()

    base = 1024
    ss = 2
    target = int(base * ss * target_height)
    size = target
    for _ in range(12):
        font = ImageFont.truetype(path, size=size)
        box = font.getbbox("a")
        height = box[3] - box[1]
        if abs(height - target) <= max(2, target // 60):
            return font
        size = max(20, round(size * target / max(1, height)))
    return ImageFont.truetype(path, size=size)


def transparent_mark():
    """与 PWA 图标同一套 a + 回声弧，但背景透明，按自适应图标安全区缩小。"""
    scale = 2
    width = 1024 * scale
    canvas = Image.new("RGBA", (width, width), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas, "RGBA")

    font = make_serif_font(0.352)
    box = draw.textbbox((0, 0), "a", font=font)
    text_width = box[2] - box[0]
    text_height = box[3] - box[1]
    x = int(width * 0.405) - text_width / 2 - box[0]
    y = int(width * 0.51) - text_height / 2 - box[1]
    draw.text((x, y), "a", font=font, fill=CREAM)

    letter_right = x + box[2]
    center_y = int(width * 0.51)
    arc_center_x = letter_right - int(width * 0.02)

    for radius_ratio, spread, color, stroke_ratio in [
        (0.145, 56, CORAL, 0.032),
        (0.235, 50, GOLD, 0.028),
    ]:
        radius = int(width * radius_ratio)
        stroke = max(8, int(width * stroke_ratio))
        draw.arc(
            (
                arc_center_x - radius,
                center_y - radius,
                arc_center_x + radius,
                center_y + radius,
            ),
            start=-spread,
            end=spread,
            fill=color,
            width=stroke,
        )

    dot_r = int(width * 0.012)
    dot_x = int(width * 0.262)
    dot_y = int(width * 0.705)
    draw.ellipse(
        (dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r),
        fill=(240, 207, 141, 165),
    )

    mark = canvas.resize((1024, 1024), Image.LANCZOS)
    # 自适应图标前景是 108dp 画布，内容放在中间约 66dp 安全区。
    safe_scale = 0.86
    inner = mark.resize((round(1024 * safe_scale), round(1024 * safe_scale)), Image.LANCZOS)
    result = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    result.alpha_composite(inner, ((1024 - inner.width) // 2, (1024 - inner.height) // 2))
    return result


def circular(image):
    mask = Image.new("L", image.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, image.size[0] - 1, image.size[1] - 1), fill=255)
    out = Image.new("RGBA", image.size, (0, 0, 0, 0))
    out.paste(image, (0, 0), mask)
    return out


def save_launcher_icons():
    icon = Image.open(ICON_512).convert("RGBA")
    bleed = Image.open(ICON_BLEED).convert("RGBA")
    foreground = transparent_mark()

    for folder, density in DENSITIES.items():
        target = RES / f"mipmap-{folder}"
        target.mkdir(parents=True, exist_ok=True)
        size = round(48 * density)
        icon.resize((size, size), Image.LANCZOS).save(target / "ic_launcher.png", optimize=True)
        circular(bleed).resize((size, size), Image.LANCZOS).save(
            target / "ic_launcher_round.png", optimize=True
        )
        fg_size = round(108 * density)
        foreground.resize((fg_size, fg_size), Image.LANCZOS).save(
            target / "ic_launcher_foreground.png", optimize=True
        )


def splash_screen(size):
    width, height = size
    canvas = Image.new("RGB", (width, height), BG)
    draw = ImageDraw.Draw(canvas)
    unit = min(width, height)

    # 一点很淡的回声环，和首页的弧线呼应。
    ring = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ring_draw = ImageDraw.Draw(ring)
    cx, cy = width / 2, height / 2
    for factor, alpha in [(0.72, 18), (0.57, 26)]:
        radius = unit * factor
        ring_draw.ellipse(
            (cx - radius, cy - radius, cx + radius, cy + radius),
            outline=(23, 58, 49, alpha),
            width=max(2, round(unit * 0.006)),
        )
    canvas = Image.alpha_composite(canvas.convert("RGBA"), ring).convert("RGB")
    draw = ImageDraw.Draw(canvas)

    icon_size = round(unit * 0.24)
    cjk_font_path = find_font(
        [
            "C:/Windows/Fonts/msyhbd.ttc",
            "C:/Windows/Fonts/simhei.ttf",
            "C:/Windows/Fonts/msyh.ttc",
            "/System/Library/Fonts/PingFang.ttc",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        ]
    )
    latin_font_path = find_font(
        [
            "C:/Windows/Fonts/georgia.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "/System/Library/Fonts/Supplemental/Georgia.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
        ]
    )
    cjk_size = max(14, round(unit * 0.075))
    latin_size = max(7, round(unit * 0.027))
    cjk_font = make_font(cjk_font_path, cjk_size)
    latin_font = make_font(latin_font_path, latin_size)

    cjk_box = draw.textbbox((0, 0), "音记", font=cjk_font, anchor="la")
    cjk_height = cjk_box[3] - cjk_box[1]
    latin_box = draw.textbbox((0, 0), "ECHO WORDS", font=latin_font, anchor="la")
    latin_height = latin_box[3] - latin_box[1]
    gap_one = round(unit * 0.028)
    gap_two = round(unit * 0.018)
    block_height = icon_size + gap_one + cjk_height + gap_two + latin_height
    top = (height - block_height) / 2

    icon = Image.open(ICON_512).convert("RGBA").resize((icon_size, icon_size), Image.LANCZOS)
    canvas_rgba = canvas.convert("RGBA")
    canvas_rgba.alpha_composite(icon, (round((width - icon_size) / 2), round(top)))
    canvas = canvas_rgba.convert("RGB")
    draw = ImageDraw.Draw(canvas)

    cjk_top = top + icon_size + gap_one
    draw.text((round(cx), round(cjk_top)), "音记", font=cjk_font, fill=INK, anchor="ma")
    latin_top = cjk_top + cjk_height + gap_two
    draw.text(
        (round(cx), round(latin_top)),
        "E C H O  W O R D S",
        font=latin_font,
        fill=ACCENT,
        anchor="ma",
    )
    return canvas


def save_splashes():
    for path in sorted((RES).glob("drawable*/splash.png")):
        with Image.open(path) as current:
            size = current.size
        splash_screen(size).save(path, optimize=True)


def main():
    if not RES.exists():
        raise SystemExit("还没有 Android 工程：请先运行 cap add android")
    save_launcher_icons()
    save_splashes()
    print("Android 启动图标与启动页已生成。")


if __name__ == "__main__":
    main()
