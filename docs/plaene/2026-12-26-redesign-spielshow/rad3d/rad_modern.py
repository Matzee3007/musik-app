"""Zwei moderne Fassungen des matten Rads: Kacheln mit runden Ecken, dunkle Teile statt Metall. Aufruf wie rad.py, danach kacheln und/oder ring."""
import bpy, sys, os, math
from math import sin, cos, asin, radians, pi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rad as R
from rad import neu, welt, studio, stoff, koerper, gedreht, rund, kreis, bild, faenger, FONT, ARGS
NAMEN = ["Jahr ±3", "Titel", "Interpret", "Jahrzehnt", "Jahr"]; FARBEN = ["f0503f", "22b573", "ee5596", "f5c22f", "3b92ec"]
STILE = {"kacheln": dict(ri=.155, ra=.998, fuge=.009, ecke=.045, nabe=.125, rand=False, text=.87), "ring": dict(ri=.345, ra=.955, fuge=.006, ecke=.028, nabe=.322, rand=True, text=.865)}
DUNKEL, TOP = "14191a", .026
# Kacheln mit Aussenrahmen: gleiche Felder, nur der Rahmen unterscheidet sich (Felder einmal rendern, dann kopieren)
for name in ("graphit", "stahl", "lichtkante"): STILE[name] = dict(ri=.14, ra=.888, fuge=.0085, ecke=.04, nabe=.113, rand=False, text=.785, boden=.892, schrift=.16, zeiger=-.055, rahmen=name)
def rahmen(art):
    teil = lambda p, m, r=.006: gedreht(bpy.context.scene, rund(p, n=14, r=r), m)
    stahl = lambda: stoff("b9c0c2", .3, 1)
    koerperstoff = stahl() if art == "stahl" else stoff("454e52", .42, .6)
    innen = .912 if art == "lichtkante" else .905
    if art == "lichtkante":
        m = stoff("ffffff"); b = m.node_tree.nodes["Principled BSDF"].inputs; b["Emission Color"].default_value = (1, .95, .86, 1); b["Emission Strength"].default_value = 1.6
        teil([(.893, -.03), (.893, .022), (.913, .022), (.913, -.03)], m, .003)
    else: teil([(.892, -.03), (.892, .046), (.906, .046), (.906, .0)], stahl() if art == "graphit" else stoff("23292b", .38, .85), .003)
    # Rahmenkoerper: innen steile Fase, breite leicht fallende Flaeche, aussen runde Kante
    teil([(innen, -.03), (innen, .04), (innen + .012, .056), (.984, .05), (1, .034), (1, -.09)], koerperstoff, .007)
def kachel(s, w, st, m):
    r0, r1, g, c = st["ri"], st["ra"], st["fuge"], st["ecke"]; h = radians(36)
    seite = lambda r, k: w + k * (h - asin(g / r)); pt = lambda r, a: (r * cos(a), r * sin(a))
    def ecke(a, b, d): return [tuple((1 - t) ** 2 * a[j] + 2 * t * (1 - t) * b[j] + t * t * d[j] for j in (0, 1)) for t in (i / 12 for i in range(1, 12))]
    def bogen(r, von, bis, n): return [pt(r, von + (bis - von) * i / n) for i in range(n + 1)]
    c0 = min(c, r0 * h * .3); a1, a0 = c / r1, c0 / r0
    aussen = bogen(r1, seite(r1, -1) + a1, seite(r1, 1) - a1, 60); innen = bogen(r0, seite(r0, 1) - a0, seite(r0, -1) + a0, 30)
    p1, p2, p3, p4 = pt(r1 - c, seite(r1 - c, 1)), pt(r0 + c0, seite(r0 + c0, 1)), pt(r0 + c0, seite(r0 + c0, -1)), pt(r1 - c, seite(r1 - c, -1))
    koerper(s, aussen + ecke(aussen[-1], pt(r1, seite(r1, 1)), p1) + [p1, p2] + ecke(p2, pt(r0, seite(r0, 1)), innen[0]) + innen + ecke(innen[-1], pt(r0, seite(r0, -1)), p3) + [p3, p4] + ecke(p4, pt(r1, seite(r1, -1)), aussen[0]), 0, TOP, m, .004)
def felder(st, links):
    s = neu(); welt(s, (1, 1, 1, 1), 1); s.view_settings.exposure = -.05
    font = bpy.data.fonts.load(FONT); tinte = stoff("12171a", .6, 0, 0, .1)
    koerper(s, kreis(.988 if not st["rand"] else .96) if "boden" not in st else kreis(st["boden"]), -.03, 0, stoff("0b0f0f", .8, 0, 0, .1), 0)
    for i, name in enumerate(NAMEN):
        w = radians(-72 * i); kachel(s, w, st, stoff(FARBEN[i], .6, 0, 0, .15))
        c = bpy.data.curves.new("t", "FONT"); c.body = name; c.font = font; c.size = st.get("schrift", .176 if not st["rand"] else .162); c.extrude = .0006; c.align_x = "LEFT" if links else "RIGHT"; c.align_y = "CENTER"; c.materials.append(tinte)
        o = bpy.data.objects.new("t", c); s.collection.objects.link(o); o.location = (st["text"] * cos(w), st["text"] * sin(w), TOP + .0008); o.rotation_euler = (0, 0, w + (pi if links else 0))
    bild(s, "felder-links" if links else "felder")
def ruhend(st):
    s = neu(); studio(s); m = stoff(DUNKEL, .45, 0, 0, .5)
    if st["rand"]: gedreht(s, rund([(.9, -.03), (.963, -.03), (.963, .03), (1, .03), (1, -.09)], r=.006), m)
    if "rahmen" in st: rahmen(st["rahmen"])
    bild(s, "fassung")
    s = neu(); studio(s, .9); faenger(s, TOP); n = st["nabe"]; m = stoff(DUNKEL, .45, 0, 0, .5)
    gedreht(s, rund([(n, TOP), (n, .05), (n - .012, .0504)], r=.006) + [((n - .012) * (1 - i / 24) + .0001, .0504 + .02 * n * (1 - (1 - i / 24) ** 2)) for i in range(1, 25)], m); bild(s, "nabe")
    s = neu(); studio(s); faenger(s, .03)   # Zeiger: Dreieck mit runden Ecken
    v = st.get("zeiger", 0); d = [(.935 + v, 0), (1.062 + v, -.05), (1.062 + v, .05)]; u = []
    for i in range(3):
        a, b, c = d[i - 1], d[i], d[(i + 1) % 3]; r = .012 if i == 0 else .022
        hin = lambda q: tuple(b[j] + (q[j] - b[j]) * r / math.dist(b, q) for j in (0, 1)); x, y = hin(a), hin(c)
        u += [tuple((1 - t) ** 2 * x[j] + 2 * t * (1 - t) * b[j] + t * t * y[j] for j in (0, 1)) for t in (k / 10 for k in range(11))]
    h = .03 if "rahmen" in st else 0; koerper(s, u, .04 + h, .06 + h, stoff("f6f6f3", .5, 0, 0, .3), .004); bild(s, "zeiger")
def licht(st):
    radius = st["ra"]
    for name, m in [("licht", ("ffffff", 1, 0, 0, 0)), ("glanz", ("000000", .5, 0, 0, .4))]:
        s = neu(); studio(s); s.view_settings.view_transform = "Standard"
        gedreht(s, [(radius * i / 60, .11 * (1 - (i / 60) ** 2)) for i in range(60, 0, -1)] + [(.0001, .11)], stoff(*m))
        if "rahmen" in st:   # Rahmen wirft Schatten auf die Felder, bleibt selbst unsichtbar
            vorher = set(s.objects); rahmen("graphit")
            for o in set(s.objects) - vorher: o.is_holdout = True
        bild(s, name)
BASIS = R.OUT
for t in ARGS[4:]:
    R.OUT = f"{BASIS}/{t}"; os.makedirs(R.OUT, exist_ok=True); st = STILE[t]
    if "nur-felder" not in os.environ.get("RAD", ""): ruhend(st)
    if "nur-ruhend" in os.environ.get("RAD", ""): continue   # nur Fassung, Nabe und Zeiger neu
    if "nur-felder" not in os.environ.get("RAD", ""): licht(st)
    felder(st, False); felder(st, True)
