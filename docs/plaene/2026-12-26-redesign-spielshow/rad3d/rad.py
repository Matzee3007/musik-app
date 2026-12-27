"""Rendert das Rad in Ebenen. Aufruf: blender -b -P rad.py -- <schrift.ttf> <ausgabeordner> <pixel> <proben> [teile …]
felder/felder-links drehen sich (gleichmaessiges Licht), alles andere steht still (Studiolicht von links oben)."""
import bpy, sys, math
from math import sin, cos, asin, radians, pi
ARGS = sys.argv[sys.argv.index("--") + 1:]
FONT, OUT, PX, PROBEN = ARGS[:4]
NAMEN = [("Jahr ±3", "b5301f"), ("Titel", "0d7a4a"), ("Interpret", "c03573"), ("Jahrzehnt", "b67c06"), ("Jahr", "1b57a3")]
lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))) + (1,)

def neu():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = int(PROBEN); s.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices()
        for d in p.devices: d.use = True
        s.cycles.device = "GPU"
    except Exception as e: print("CPU:", e)
    s.render.resolution_x = s.render.resolution_y = int(PX); s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "Khronos PBR Neutral"
    c = bpy.data.cameras.new("k"); c.type = "ORTHO"; c.ortho_scale = 2.2; k = bpy.data.objects.new("k", c); k.location = (0, 0, 6); s.collection.objects.link(k); s.camera = k
    s.world = bpy.data.worlds.new("w"); s.world.use_nodes = True
    return s
def welt(s, farbe, staerke):
    n = s.world.node_tree.nodes.get("Background"); n.inputs[0].default_value = farbe; n.inputs[1].default_value = staerke
def studio(s, faktor=1):
    welt(s, (.85, .9, 1, 1), .18)
    for ort, groesse, watt in [((-2.3, 2.6, 3.2), (2.6, 1.6), 190), ((3.4, -.6, 2.2), (.5, 3), 45), ((.2, -3.4, 2.4), (3, .4), 22)]:
        l = bpy.data.lights.new("l", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = groesse; l.energy = watt * faktor
        o = bpy.data.objects.new("l", l); o.location = ort; s.collection.objects.link(o)
        from mathutils import Vector
        o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat("-Z", "Y").to_euler()
def stoff(farbe, rau=.4, metall=0, lack=0, spec=.5):
    m = bpy.data.materials.new("m"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"].inputs
    b["Base Color"].default_value = lin(farbe) if isinstance(farbe, str) else farbe; b["Roughness"].default_value = rau; b["Metallic"].default_value = metall
    b["Coat Weight"].default_value = lack; b["Coat Roughness"].default_value = .12; b["Specular IOR Level"].default_value = spec
    return m
MESSING = lambda rau=.28: stoff("d6b26a", rau, 1)
LACK = lambda: stoff("0a2417", .35, 0, 1)
def objekt(s, me, m, kante=0, glatt=True):
    o = bpy.data.objects.new("o", me); s.collection.objects.link(o); me.materials.append(m)
    if glatt:
        for f in me.polygons: f.use_smooth = True
    if kante:
        b = o.modifiers.new("b", "BEVEL"); b.width = kante; b.segments = 4; b.limit_method = "ANGLE"; b.angle_limit = radians(40); b.harden_normals = True
    return o
def koerper(s, umriss, z0, z1, m, kante):
    n = len(umriss); me = bpy.data.meshes.new("k")
    me.from_pydata([(x, y, z0) for x, y in umriss] + [(x, y, z1) for x, y in umriss], [], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    return objekt(s, me, m, kante)
def gedreht(s, profil, m, n=256): # Drehteil aus einem Profil (Radius, Hoehe)
    v = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z) for r, z in profil for i in range(n)]; k = len(profil)
    me = bpy.data.meshes.new("d"); me.from_pydata(v, [], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)]); me.update()
    o = objekt(s, me, m); return o
def rund(punkte, n=6, r=.006): # Profil mit gerundeten Ecken
    aus = [punkte[0]]
    for a, b, c in zip(punkte, punkte[1:], punkte[2:]):
        def hin(p, q): d = math.dist(p, q); t = min(r / d, .45); return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        p, q = hin(b, a), hin(b, c)
        for i in range(n + 1): t = i / n; aus.append(tuple((1 - t) ** 2 * p[j] + 2 * t * (1 - t) * b[j] + t * t * q[j] for j in (0, 1)))
    return aus + [punkte[-1]]
def bild(s, name): s.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
def kreis(r, n=256): return [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n)) for i in range(n)]

RI, RA, TOP = .2, .893, .03
def felder(links):
    s = neu(); welt(s, (1, 1, 1, 1), 1.0); s.view_settings.exposure = -.05
    font = bpy.data.fonts.load(FONT); creme = stoff("fbf4e2", .5, 0, 0, .2)
    koerper(s, kreis(.899), -.03, 0, MESSING(.5), 0)
    for i, (name, f) in enumerate(NAMEN):
        w, h, g = radians(-72 * i), radians(36), .0065
        au = [w + (h - asin(g / RA)) * (2 * t / 48 - 1) for t in range(49)]; inn = [w + (h - asin(g / RI)) * (1 - 2 * t / 20) for t in range(21)]
        koerper(s, [(RA * cos(a), RA * sin(a)) for a in au] + [(RI * cos(a), RI * sin(a)) for a in inn], 0, TOP, stoff(f, .55, 0, 0, .2), .007)
        c = bpy.data.curves.new("t", "FONT"); c.body = name; c.font = font; c.size = .18; c.extrude = .006; c.bevel_depth = .0016; c.bevel_resolution = 3; c.space_character = .985
        c.align_x = "LEFT" if links else "RIGHT"; c.align_y = "CENTER"; c.materials.append(creme)
        o = bpy.data.objects.new("t", c); s.collection.objects.link(o); bpy.context.view_layer.update()
        o.location = (.805 * cos(w), .805 * sin(w), TOP + .006); o.rotation_euler = (0, 0, w + (pi if links else 0))
        print(name, "Breite", round(o.dimensions.x, 3))
    for i in range(25):
        a = radians(7.2 + 14.4 * i); o = koerper(s, kreis(.0105, 32), -.02, .06, MESSING(.45), .004); o.location = (.951 * cos(a), .951 * sin(a), 0)
    bild(s, "felder-links" if links else "felder")
def fassung():
    s = neu(); studio(s)
    gedreht(s, rund([(.893, -.02), (.893, .036), (.909, .036), (.909, -.0)]), MESSING(.2))
    gedreht(s, rund([(.906, .0), (.906, .016), (.915, .022), (.985, .022), (.985, -.05)], r=.01), LACK())
    gedreht(s, rund([(.984, -.03), (.984, .03), (1, .03), (1, -.08)]), MESSING(.2))
    bild(s, "fassung")
def faenger(s, z):
    o = koerper(s, kreis(1.4), z - .01, z, stoff("ffffff", 1), 0); o.is_shadow_catcher = True
def nabe():
    s = neu(); studio(s); faenger(s, TOP)
    gedreht(s, rund([(.232, TOP), (.232, .062), (.222, .074), (.2, .074), (.196, .06)]), MESSING(.18))
    gedreht(s, [(.197, .055)] + [(.197 * cos(t), .055 + .045 * sin(t)) for t in [pi / 2 * i / 40 for i in range(1, 40)]] + [(.0001, .1)], LACK())
    gedreht(s, rund([(.052, .09), (.052, .12), (.044, .128), (.0001, .132)], r=.008), MESSING(.18))
    bild(s, "nabe")
def zeiger():
    s = neu(); studio(s); faenger(s, .03)
    u = [(.884, .0055), (.888, .009), (.975, .031), (1.04, .034)] + [(1.04 + .034 * sin(t), .034 * cos(t)) for t in [pi * i / 24 for i in range(1, 24)]] + [(1.04, -.034), (.975, -.031), (.888, -.009), (.884, -.0055)]
    koerper(s, u[::-1], .052, .074, stoff("f6efdd", .35, 0, .6), .006)
    o = gedreht(s, rund([(.018, .069), (.018, .082), (.0001, .085)], r=.005), MESSING(.18)); o.location.x = 1.04
    bild(s, "zeiger")
def licht():
    for name, m in [("licht", ("ffffff", 1, 0, 0, 0)), ("glanz", ("000000", .3, 0, 0, .5))]:
        s = neu(); studio(s); s.view_settings.view_transform = "Standard"
        gedreht(s, [(.9 * i / 60, .16 * (1 - (i / 60) ** 2)) for i in range(60, 0, -1)] + [(.0001, .16)], stoff(*m)); bild(s, name)
TEILE = {"fassung": fassung, "nabe": nabe, "zeiger": zeiger, "licht": licht, "felder": lambda: felder(False), "felder-links": lambda: felder(True)}
if __name__ == "__main__":
    for t in ARGS[4:] or TEILE: TEILE[t]()
