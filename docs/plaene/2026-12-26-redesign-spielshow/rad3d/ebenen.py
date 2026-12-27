"""Setzt aus den Renderings die Ebenen fuer die Seite zusammen. Aufruf: python3 ebenen.py <render> <ausgabe>"""
import sys, numpy as np
from PIL import Image
R, A = sys.argv[1:3]; lade = lambda n: np.asarray(Image.open(f"{R}/{n}.png").convert("RGBA")).astype(float) / 255
def sichern(a, n): Image.fromarray((a.clip(0, 1) * 255).round().astype("uint8"), "RGBA").save(f"{A}/{n}.webp", quality=90, method=6)
for n in ("felder", "felder-links", "fassung", "nabe", "zeiger"): sichern(lade(n), n)
# Licht und Glanz als eine Ebene: Schatten = Schwarz mit Deckkraft, Glanz = Weiss mit Deckkraft
l, g = lade("licht"), lade("glanz"); maske = l[..., 3]
hell = l[..., :3].mean(-1); hell = hell / np.percentile(hell[maske > .99], 98); dunkel = (1 - hell).clip(0, 1) * .9
gl = g[..., :3].mean(-1); gl = .2 * gl / (gl + .16)   # weich begrenzt, damit die Namen ueberall lesbar bleiben
alpha = gl + dunkel * (1 - gl); weiss = np.where(alpha > 0, gl / np.maximum(alpha, 1e-6), 0)
sichern(np.dstack([weiss, weiss, weiss, alpha * maske]), "licht"); print("Glanz max", gl.max().round(3), "Schatten max", dunkel[maske > .99].max().round(3))
s = None
for n in ("fassung", "felder", "licht", "nabe", "zeiger"):
    b = Image.open(f"{A}/{n}.webp").convert("RGBA"); s = s or Image.new("RGBA", b.size, (14, 34, 24, 255)); s.alpha_composite(b)
s.convert("RGB").save(f"{R}/probe.png")
