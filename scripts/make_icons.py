"""生成《音记》的 PWA 图标。

画面：墨绿色底上，一个奶油色的衬线小写 a，右侧是两道回声弧——一个字母开口说话。
运行：python scripts/make_icons.py（需要 Pillow）
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)

BASE = 1024
SS = 2  # 超采样倍率，缩小时更干净

TOP = (31, 74, 63)
BOTTOM = (15, 44, 36)
CREAM = (255, 246, 229, 255)
CORAL = (232, 140, 108, 255)
GOLD = (240, 207, 141, 255)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def find_font():
    candidates = [
        "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/georgia.ttf",
        "C:/Windows/Fonts/timesbd.ttf",
        "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
        "/Library/Fonts/Georgia Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            return candidate
    return None


def make_font(path, target_height):
    """按实际字面高度挑字号，而不是靠猜。"""
    if path is None:
        return ImageFont.load_default()
    size = target_height
    for _ in range(12):
        font = ImageFont.truetype(path, size=size)
        box = font.getbbox("a")
        height = box[3] - box[1]
        if abs(height - target_height) <= max(2, target_height // 60):
            return font
        size = max(20, round(size * target_height / max(1, height)))
    return ImageFont.truetype(path, size=size)


def background():
    width = BASE * SS
    gradient = Image.new("RGB", (1, width))
    pixels = gradient.load()
    for y in range(width):
        pixels[0, y] = lerp(TOP, BOTTOM, y / max(1, width - 1))
    gradient = gradient.resize((width, width))
    base = gradient.convert("RGBA")

    # 右上角的一点暖光，像纸张被灯光照着。
    glow = Image.new("RGBA", (width, width), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    cx, cy = int(width * 0.83), int(width * 0.12)
    for radius, alpha in [(int(width * 0.34), 10), (int(width * 0.24), 14), (int(width * 0.14), 18)]:
        glow_draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(240, 207, 141, alpha))
    base.alpha_composite(glow)
    return base


def draw_mark(image):
    width = BASE * SS
    draw = ImageDraw.Draw(image, "RGBA")
    font_path = find_font()
    font = make_font(font_path, int(width * 0.352))

    bbox = draw.textbbox((0, 0), "a", font=font)
    text_width = bbox[2] - bbox[0]
    text_height = bbox[3] - bbox[1]
    x = int(width * 0.405) - text_width / 2 - bbox[0]
    y = int(width * 0.51) - text_height / 2 - bbox[1]
    draw.text((x, y), "a", font=font, fill=CREAM)

    letter_right = x + bbox[2]
    center_y = int(width * 0.51)
    arc_center_x = letter_right - int(width * 0.02)

    # 两道向右张开的回声弧。内弧珊瑚色，外弧浅金色。
    for radius_ratio, spread, color, stroke_ratio in [
        (0.145, 56, CORAL, 0.032),
        (0.235, 50, GOLD, 0.028),
    ]:
        radius = int(width * radius_ratio)
        stroke = max(8, int(width * stroke_ratio))
        box = (
            arc_center_x - radius,
            center_y - radius,
            arc_center_x + radius,
            center_y + radius,
        )
        draw.arc(box, start=-spread, end=spread, fill=color, width=stroke)

    # 一个很小的高光点，让图标在小尺寸下也有呼吸感。
    dot_r = int(width * 0.012)
    dot_x = int(width * 0.262)
    dot_y = int(width * 0.705)
    draw.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=(240, 207, 141, 165))


def icon(rounded=True):
    image = background()
    draw_mark(image)
    if rounded:
        mask = Image.new("L", image.size, 0)
        mask_draw = ImageDraw.Draw(mask)
        radius = int(BASE * SS * 0.215)
        mask_draw.rounded_rectangle((0, 0, image.size[0] - 1, image.size[1] - 1), radius=radius, fill=255)
        image.putalpha(mask)
    return image.resize((BASE, BASE), Image.LANCZOS)


def save(image, name, size):
    image.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)


def main():
    rounded = icon(rounded=True)
    bleed = icon(rounded=False)

    save(rounded, "icon-192.png", 192)
    save(rounded, "icon-512.png", 512)
    save(bleed, "icon-maskable-512.png", 512)
    save(bleed, "apple-touch-icon.png", 180)
    save(rounded, "icon-32.png", 32)

    print("已生成：")
    for name in ["icon-32.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"]:
        print(" -", OUT / name)


if __name__ == "__main__":
    main()
