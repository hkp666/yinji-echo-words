# -*- coding: utf-8 -*-
"""Render the 音记 promotional poster (900x1200, 3:4) with Pillow."""
from PIL import Image, ImageDraw, ImageFont
import os

W, H = 900, 1200
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "音记-宣传图.png")

# ---------- fonts ----------
def font(paths, size):
    for p in paths:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()

FB = ["C:\\Windows\\Fonts\\msyhbd.ttc", "C:\\Windows\\Fonts\\simhei.ttf"]
FR = ["C:\\Windows\\Fonts\\msyh.ttc", "C:\\Windows\\Fonts\\simsun.ttc", "C:\\Windows\\Fonts\\arial.ttf"]
f_brand   = font(FB, 34)
f_en      = font(FR, 15)
f_kicker  = font(FB, 18)
f_slogan  = font(FB, 60)
f_sub     = font(FR, 22)
f_word    = font(FB, 52)
f_phon    = font(["C:\\Windows\\Fonts\\segoeui.ttf", "C:\\Windows\\Fonts\\arial.ttf"], 22)
f_hooklab = font(FR, 15)
f_hook    = font(FB, 40)
f_hooknote= font(FR, 16)
f_mini    = font(FB, 18)
f_pill_t  = font(FB, 19)
f_pill_d  = font(FR, 14)
f_ver     = font(FB, 26)
f_foot    = font(FR, 16)
f_tag     = font(FB, 15)
f_caption = font(FR, 18)

# ---------- colors ----------
INK   = (23, 58, 46)
GREEN = (46, 154, 110)
DEEP  = (31, 93, 74)
ORANGE= (224, 138, 46)
GREY  = (90, 122, 110)

def lerp(a, b, t): return int(a + (b - a) * t)

# vertical gradient background
img = Image.new("RGB", (W, H))
d = ImageDraw.Draw(img)
stops = [(0, (251, 253, 249)), (0.46, (244, 248, 241)), (1, (253, 249, 241))]
for y in range(H):
    t = y / (H - 1)
    for i in range(len(stops) - 1):
        if stops[i][0] <= t <= stops[i+1][0]:
            p = (t - stops[i][0]) / (stops[i+1][0] - stops[i][0])
            c = tuple(lerp(stops[i][1][k], stops[i+1][1][k], p) for k in range(3))
            break
    d.line([(0, y), (W, y)], fill=c)

# decorative blobs
ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
od.ellipse([840, -70, 1140, 230], fill=(223, 243, 232, 170))
od.ellipse([-70, 980, 130, 1180], fill=(251, 233, 200, 150))
od.ellipse([55, 430, 145, 520], fill=(207, 234, 217, 110))
img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
d = ImageDraw.Draw(img)

# ---------- brand ----------
logo = (62, 56, 120, 114)
d.rounded_rectangle(logo, radius=18, fill=DEEP)
# sound-wave bars in logo
for cx, bh in [(79, 16), (91, 30), (103, 16)]:
    d.rounded_rectangle([cx-3, 85-bh//2, cx+3, 85+bh//2], radius=3, fill=(255, 255, 255))
d.text((140, 58), "音记", font=f_brand, fill=(27, 74, 58))
d.text((141, 108), "ECHO WORDS", font=f_en, fill=(111, 160, 138))

# ---------- hero ----------
d.text((62, 168), "谐音联想 · 背单词新顺序", font=f_kicker, fill=(62, 138, 110))
d.text((58, 206), "先让声音", font=f_slogan, fill=INK)
# second line with two colors
w1 = d.textlength("替你", font=f_slogan)
d.text((58, 292), "替你", font=f_slogan, fill=INK)
d.text((58 + w1, 292), "记住单词", font=f_slogan, fill=GREEN)
d.text((62, 392), "先记声音 · 再记词义 · 把读音、画面和词义系在一起", font=f_sub, fill=GREY)

# ---------- word card ----------
card = (86, 440, 556, 690)
d.rounded_rectangle([card[0]+3, card[1]+5, card[2]+3, card[3]+5], radius=22, fill=(214, 228, 218))
d.rounded_rectangle(card, radius=22, fill=(255, 255, 255), outline=(234, 242, 236), width=1)
d.text((116, 462), "ambition", font=f_word, fill=INK)
d.text((118, 528), "/æmˈbɪʃn/", font=f_phon, fill=(122, 154, 140))
d.line([(116, 572), (526, 572)], fill=(230, 239, 232), width=1)
d.text((116, 584), "谐音口诀", font=f_hooklab, fill=(155, 179, 167))
d.text((114, 604), "俺 必 胜", font=f_hook, fill=ORANGE)
d.text((116, 658), "喊着“俺必胜”的人，有雄心，也有野心", font=f_hooknote, fill=(110, 139, 126))

# headphones icon
hx, hy, hr = 622, 520, 58
d.ellipse([hx-hr, hy-hr, hx+hr, hy+hr], fill=(231, 245, 237))
# headband arc
d.arc([hx-30, hy-30, hx+30, hy+30], start=180, end=360, fill=DEEP, width=6)
d.rounded_rectangle([hx-34, hy-6, hx-22, hy+30], radius=6, fill=DEEP)
d.rounded_rectangle([hx+22, hy-6, hx+34, hy+30], radius=6, fill=DEEP)

# arrow (green -> orange)
for i in range(60):
    x = 568 + i
    t = i / 59
    c = tuple(lerp(GREEN[k], ORANGE[k], t) for k in range(3))
    d.line([(x, 564), (x, 566)], fill=c, width=2)
d.polygon([(630, 561), (630, 569), (640, 565)], fill=ORANGE)

# mini meaning card
d.rounded_rectangle([700, 508, 852, 622], radius=16, fill=(255, 247, 233), outline=(245, 227, 196), width=1)
d.text((724, 532), "n. 雄心；野心", font=f_mini, fill=(180, 118, 42))
d.text((740, 568), "抱负", font=f_mini, fill=(180, 118, 42))

# ---------- feature pills ----------
pills = [
    ("谐音优先", "词根兜底 · 不硬凑", GREEN),
    ("10 词一组", "四选一 · 错词回炉", (62, 127, 163)),
    ("间隔复习", "1→2→4→7→15→30 天", ORANGE),
]
px, py, pw, ph, gap = 62, 726, 232, 100, 14
for i, (t, sub, accent) in enumerate(pills):
    x = px + i * (pw + gap)
    d.rounded_rectangle([x, py, x+pw, py+ph], radius=16, fill=(255, 255, 255), outline=(228, 239, 231), width=1)
    d.rounded_rectangle([x+16, py+16, x+46, py+20], radius=2, fill=accent)
    d.text((x+16, py+34), t, font=f_pill_t, fill=(35, 88, 67))
    d.text((x+16, py+68), sub, font=f_pill_d, fill=(126, 155, 140))

# ---------- caption ----------
cap = "三款独立软件 · 同一套记忆方法"
d.text(((W - d.textlength(cap, font=f_caption)) / 2, 852), cap, font=f_caption, fill=(110, 139, 126))

# ---------- version tags ----------
vers = [
    ("四级词汇", (95, 185, 143), (47, 141, 104)),
    ("六级词汇", (111, 169, 201), (62, 127, 163)),
    ("考研词汇", (230, 168, 92), (206, 132, 51)),
]
vy, vh = 894, 74
for i, (t, c1, c2) in enumerate(vers):
    x = px + i * (pw + gap)
    for yy in range(vy, vy+vh):
        tt = (yy - vy) / (vh - 1)
        c = tuple(lerp(c1[k], c2[k], tt) for k in range(3))
        d.line([(x+18, yy), (x+pw-18, yy)], fill=c)
    d.rounded_rectangle([x, vy, x+pw, vy+vh], radius=16, outline=c2, width=2) if False else None
    tw = d.textlength(t, font=f_ver)
    d.text((x + (pw - tw)/2, vy + 18), t, font=f_ver, fill=(255, 255, 255))

# redraw version rounded background properly (gradient clipped by shape)
mask = Image.new("L", (W, H), 0)
md = ImageDraw.Draw(mask)
for i in range(3):
    x = px + i * (pw + gap)
    md.rounded_rectangle([x, vy, x+pw, vy+vh], radius=16, fill=255)
grad = Image.new("RGB", (W, H), (255, 255, 255))
gd = ImageDraw.Draw(grad)
for i, (t, c1, c2) in enumerate(vers):
    x = px + i * (pw + gap)
    for yy in range(vy, vy+vh):
        tt = (yy - vy) / (vh - 1)
        c = tuple(lerp(c1[k], c2[k], tt) for k in range(3))
        gd.line([(x, yy), (x+pw, yy)], fill=c)
img = Image.composite(grad, img, mask).convert("RGB")
d = ImageDraw.Draw(img)
for i, (t, c1, c2) in enumerate(vers):
    x = px + i * (pw + gap)
    tw = d.textlength(t, font=f_ver)
    d.text((x + (pw - tw)/2, vy + 18), t, font=f_ver, fill=(255, 255, 255))

# ---------- footer ----------
d.text((62, 1120), "每日计划 · 拼写模式 · 本地发音 · 离线可用", font=f_foot, fill=(110, 139, 126))
tag = "记录只存本机 · 隐私安全"
tw = d.textlength(tag, font=f_tag)
d.rounded_rectangle([676, 1112, 838, 1152], radius=20, outline=(191, 224, 206), width=2)
d.text((676 + (162 - tw)/2, 1122), tag, font=f_tag, fill=(62, 138, 110))

img.save(OUT)
print("SAVED", OUT, os.path.getsize(OUT))
