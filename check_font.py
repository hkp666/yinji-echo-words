from PIL import ImageFont
chars = "/æmˈbɪʃn"
cands = [
    "C:\\Windows\\Fonts\\segoeui.ttf",
    "C:\\Windows\\Fonts\\arial.ttf",
    "C:\\Windows\\Fonts\\cambria.ttc",
    "C:\\Windows\\Fonts\\msyh.ttc",
    "C:\\Windows\\Fonts\\simsun.ttc",
]
for p in cands:
    try:
        f = ImageFont.truetype(p, 30)
    except Exception as e:
        print(p, "ERR", e)
        continue
    # load cmap via font.getmask: compare rendering of char vs missing glyph
    # easier: use fontTools if available
    try:
        from fontTools.ttLib import TTFont
        tt = TTFont(p, fontNumber=0)
        cmap = tt.getBestCmap()
        missing = [c for c in chars if ord(c) not in cmap]
        print(p, "MISSING:", missing)
    except ImportError:
        print(p, "no fontTools")
