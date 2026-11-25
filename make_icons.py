"""Generates the ¡Hola! icons (same style as the Labas! icons: speech bubble on the flag colours)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
OUT = Path(__file__).parent / "icons/es"; OUT.mkdir(parents=True, exist_ok=True)
FONTS = ["/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/Helvetica.ttc"]
def icon(n):
    s = 1024; im = Image.new("RGB", (s, s), "#c60b1e"); d = ImageDraw.Draw(im)
    d.rectangle([0, int(s * .70), s, int(s * .86)], fill="#ffc400")
    bx = [int(s * .16), int(s * .18), int(s * .84), int(s * .56)]
    d.rounded_rectangle(bx, radius=int(s * .09), fill="white")
    d.polygon([(int(s * .30), bx[3] - 2), (int(s * .26), int(s * .68)), (int(s * .44), bx[3] - 2)], fill="white")
    f = next((ImageFont.truetype(p, int(s * .19)) for p in FONTS if Path(p).exists()), ImageFont.load_default())
    t = "¡Hola!"; w = d.textbbox((0, 0), t, font=f)
    d.text(((bx[0] + bx[2] - (w[2] - w[0])) / 2 - w[0], (bx[1] + bx[3] - (w[3] - w[1])) / 2 - w[1]), t, font=f, fill="#c60b1e")
    return im.resize((n, n), Image.LANCZOS)
for name, n in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
    icon(n).save(OUT / name)
print("ok")
