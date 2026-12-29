"""The game's nine cast members, sculpted as vinyl toys.

game.py turns them into board pieces, photo.py into portraits and photographs.
"""
from math import cos, pi, sin, tau

import numpy as np
from sculpt import Piece, cone, dome, ell, frame, lin, on, spline, step, to_mesh, tube

HY, HR = 218, (108, 90, 94)
CREAM, SNOW, INK, GOLD, RED, JADE = "fff0cf", "fffaf2", "1b0d14", "ffb629", "e8402c", "17907f"


# -- Materials ---------------------------------------------------------------
def coated(name, rough, coat=.0, sss=.0, uneven=.05, grain=.0, scale=300, **more):
    from kit3d import bump, mat, wear  # The game build needs no studio materials.
    m, t, b = mat(name, Roughness=rough, **more)
    n = t.nodes.new("ShaderNodeVertexColor")
    n.layer_name = "Paint"
    t.links.new(n.outputs[0], b.inputs["Base Color"])
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = .12
    b.inputs["Subsurface Weight"].default_value = sss
    b.inputs["Subsurface Radius"].default_value = (1, .6, .45)
    b.inputs["Subsurface Scale"].default_value = .04
    if uneven:
        wear(m, rough, uneven, 1.7, 0)
    if grain:
        bump(m, scale, grain, .004)
    return m


def materials():
    return {
        "vinyl": coated("vinyl", .40, .25, .04, .07, .05, 170),
        "gloss": coated("gloss", .16, .7, .02, .04),
        "eye": coated("eye", .05, 1, 0, 0),
        "horn": coated("horn", .46, .12, .08, .1, .16, 26),
        "gold": coated("gold", .24, 0, 0, .1, .04, 240, Metallic=1.0),
        "cloth": coated("cloth", .82, 0, 0, .05, .5, 120, Sheen_Weight=.35),
        "hair": coated("hair", .34, .35, 0, .08, .1, 60),
    }


class Toy:
    def __init__(self, mats):
        self.mats, self.pieces, self.domes, self.raw = mats, [], [], []

    def piece(self, name, material="vinyl"):
        p = Piece(name, self.mats[material])
        self.pieces.append(p)
        return p

    def build(self, h, root):
        for p in self.pieces:
            if p.ops:
                p.mesh(h if p.name in ("skin", "mane", "scarf") else h * .6, root)
        for args in self.domes:
            to_mesh("eye", *dome(*args), self.mats["eye"], root)
        for args in self.raw:
            to_mesh(*args, parent=root)


def oval(x, y, rx, ry, soft=.12, front=True):
    def f(v):
        d = np.sqrt(((v[:, 0] - x) / rx) ** 2 + ((v[:, 1] - y) / ry) ** 2)
        return (1 - step(1 - soft, 1 + soft, d)) * ((v[:, 2] > 0) if front else 1)
    return f


def fade(a, b, lo, hi, axis=1):
    ca, cb = lin(a), lin(b)
    return lambda v: ca + (cb - ca) * step(lo, hi, v[:, axis])[:, None]


def pair(f):
    for s in (-1, 1):
        f(s)


# -- Shared anatomy ----------------------------------------------------------
ARMS = {
    "down": ([(46, 116, 0), (66, 94, 8), (71, 66, 18)], [16, 17, 19]),
    "out": ([(44, 114, 0), (76, 102, 10), (102, 88, 20)], [16, 17, 20]),
    "up": ([(44, 108, 2), (84, 108, 14), (112, 146, 28)], [16, 17, 21]),
    "chin": ([(46, 108, 4), (74, 84, 30), (48, 88, 62)], [16, 17, 18]),
}


def body(skin, fur, left="down", right="down", hand=None, foot=None, toe=None):
    skin.add(ell(fur, (0, 78, 0), (62, 62, 54)), ell(fur, (0, 110, 0), (48, 40, 44), k=22))
    for s, pose in ((-1, left), (1, right)):
        path, r = ARMS[pose]
        P, side = [(s * x, y, z) for x, y, z in path], "LR"[s > 0]
        skin.add(*on("arm" + side, tube(fur, P, r, k=7)))
        if hand:
            skin.add(*on("arm" + side, ell(hand, P[-1], (r[-1] + 1.2,) * 3, k=1.5)))
        skin.add(*on("leg" + side, tube(fur, [(s * 31, 54, 0), (s * 32, 24, 4)], [30, 28], k=9),
                     ell(foot or fur, (s * 33, 16, 12), (30, 19, 36), k=8, clip=((0, 0, 0), (0, -1, 0)))))
        for j in (-1, 0, 1):
            skin.add(*on("leg" + side, ell(toe or fur, (s * 33 + j * 16, 11, 40 - abs(j) * 4), (9.5, 10, 10), k=3,
                                           clip=((0, 0, 0), (0, -1, 0)))))


def head(skin, fur, r=HR, z=0, e=2.35):
    skin.add(ell(fur, (0, HY, z), r, k=5, e=e))


def belly(skin, color, bands=True, y=80, ry=46):
    skin.add(ell(color, (0, y, 15), (43, ry, 46), k=1.6, e=2.3))
    if bands:
        for yy in (62, 80, 98):
            pts = [skin.front(x, yy)[0] for x in np.linspace(-39, 39, 11)]
            skin.cut(tube(None, pts, 1.5, k=2.6, n=2))


def eyes(toy, skin, x=43, y=224, r=(20, 23), iris=("3a1712", "a4562c"), rim="24100f", spark=True, star=None):
    lo, hi = lin(iris[0]), lin(iris[1])
    white = toy.piece("spark", "eye")
    for s in (-1, 1):
        p, n = skin.front(s * x, y)
        n = n * .55 + np.array([0, 0, .45])
        n /= np.linalg.norm(n)
        c, F = p - n * 1.5, frame(n)

        def shade(u, a):
            low = step(.2, -1, sin(a)) * step(.42, .8, u)
            return lo + (hi - lo) * low
        bands = [(.50, INK), (.83, shade), (.90, rim), (1, SNOW)]
        toy.domes.append((c, n, (*r, 8.5), bands))

        def at(u, v, lift=.2):
            z = 8.5 * max(0, 1 - np.hypot(u, v) ** 2.6) ** .5 + lift
            return c + F @ np.array([u * r[0], v * r[1], z])
        if star:
            for i in range(4):
                a = i * pi / 2 + pi / 4 * 0
                white.add(tube(star, [at(0, .05, .6), at(.34 * cos(a), .05 + .34 * sin(a), .4)], [3.6, .7], k=1.5, n=3))
        if spark:
            white.add(ell("ffffff", at(-.36, .42), (5, 5.6, 2.2)), ell("ffffff", at(.36, -.38), (2.4, 2.6, 1.4)))


def blush(skin, color="ff8f7a", x=74, y=196, r=(15, 9)):
    pair(lambda s: skin.paint(oval(s * x, y, *r, soft=.55), color))


def nose(toy, skin, color, y=208, r=(9.5, 7, 6.5)):
    p, _ = skin.front(0, y)
    toy.piece("nose", "gloss").add(ell(color, p, r, e=2.2))


def mouth(toy, skin, y=184, w=37, h=22, teeth=True):
    z = skin.front(0, y)[0][2]
    if teeth:
        t = toy.piece("teeth", "gloss")
        for s in (-1, 1):
            p, _ = skin.front(s * w * .64, y + h * .52)
            t.add(tube(SNOW, [p + (0, 3, -4), p + (0, -5, -1.5), p + (0, -13, -2.5)], [6, 5.2, 1.2], n=5))
    skin.cut(ell("4c0f1f", (0, y, z - 4), (w, h, 27), k=5, e=2.3, clip=((0, y + h * .5, 0), (0, 1, 0))))
    toy.piece("tongue", "gloss").add(ell("ff7f7c", (0, y - h * .74, z - 13), (w * .74, h * .5, min(17, w * .45))))


def spiral(cx, cy, r, s=1, turns=1.35, start=0.0, n=16):
    return [(cx + s * cos(start + i / n * turns * tau) * r * (.12 + .88 * i / n),
             cy + sin(start + i / n * turns * tau) * r * (.12 + .88 * i / n)) for i in range(n + 1)]


def curls(toy, skin, color, x=33, y=276, r=13, brow=None):
    p = toy.piece("brows")
    for s in (-1, 1):
        p.add(skin.trace(color, spiral(s * x, y, r, s, start=-.6), np.linspace(2.3, 3.6, 17), 1.2))
        if brow:
            p.add(skin.trace(brow, [(s * 27, 252), (s * 38, 257), (s * 54, 254), (s * 60, 250)], [2.5, 5.5, 5.5, 2], 1))


def beads(toy, color, material="gloss", n=22):
    p = toy.piece("beads", material)
    for i in range(n):
        a = tau * i / n
        p.add(ell(color, (59 * sin(a), 126 - 3 * cos(a), 55 * cos(a)), (9.6, 9.8, 9.2), k=1))


def bell(toy, x, y, z, r=17):
    toy.piece("bell", "gold").add(
        ell("ffbd3c", (x, y, z), (r, r, r)), tube("ffbd3c", [(x + (r + .6) * cos(a), y + 1, z + (r + .6) * sin(a))
        for a in np.linspace(0, tau, 24, endpoint=False)], 1.7, k=1.5, n=2, closed=True)
    ).cut(ell("1a0c06", (x, y - 6, z + r), (3.6, 3.6, 7), k=1), cone("1a0c06", (x, y - 7, z + r), (x, y - 16, z + r * .72), 1.5, 1.5, k=1))


def ears(skin, fur, inner, x=62, tall=1.0, left=None):
    for s in (-1, 1):
        c = left if s < 0 and left else fur
        a, b = (s * x, 272, -4), (s * (x + 27), 272 + 66 * tall, -6)
        skin.add(tube(c, [a, (s * (x + 15), 272 + 36 * tall, -5), b], [40, 24, 6], k=9, flat=(-4, .62)))
        skin.cut(tube(inner, [(s * (x + 3), 284, 24), (s * (x + 15), 280 + 28 * tall, 17), (s * (x + 24), 276 + 52 * tall, 8)],
                      [19, 12, 3], k=3, flat=(24, .5)))


def antlers(toy, low, high, branch=True, x=56):
    p = toy.piece("horn", "horn")
    c = fade(low, high, 292, 352)
    for s in (-1, 1):
        p.add(tube(c, [(s * x, 286, -4), (s * (x + 5), 318, -8), (s * (x + 15), 350, -14)], [19, 15.5, 10.5], k=5))
        if branch:
            p.add(tube(c, [(s * (x + 5), 314, -8), (s * (x + 24), 325, -8), (s * (x + 37), 342, -10)], [12, 10, 7.5], k=6))


def frills(skin, color, x=100):
    for s in (-1, 1):
        for j in range(3):
            y = 196 + j * 24
            skin.add(tube(color, [(s * (x - 10), y, -8), (s * (x + 14), y + 6 + j * 3, -14), (s * (x + 36 - abs(j - 1) * 6), y + 16 + j * 4, -20)],
                          [15, 11, 2.5], k=5, flat=(-8, .8)))


def tail(skin, color, spikes=None, tuft=None):
    path = [(0, 48, -38), (38, 28, -66), (80, 24, -66), (110, 42, -52), (118, 64, -46)]
    skin.add(*on("tail", tube(color, path, [30, 24, 17, 11, 4 if not tuft else 9], k=12)))
    if spikes:
        for (x, y, z), r in ((path[1], 13), (path[2], 11), (path[3], 8)):
            skin.add(*on("tail", tube(spikes, [(x, y + r, z), (x + 5, y + r + 14, z), (x + 10, y + r + 25, z)], [r, r * .7, 1.5], k=3)))
    if tuft:
        for dx, h in ((-13, 30), (2, 42), (15, 28)):
            skin.add(*on("tail", tube(tuft, [(118, 62, -46), (118 + dx * .8, 62 + h * .6, -46), (118 + dx * 1.3, 62 + h, -46)], [11, 10, 1.5], k=5)))


def whiskers(skin, color):
    for s in (-1, 1):
        for i in range(3):
            skin.cut(skin.trace(color, [(s * 82, 204 - i * 9), (s * 97, 208 - i * 11)], 1.5))


# -- The cast ----------------------------------------------------------------
def calico(toy):
    fur, patch = "fff0d0", "ffa02e"
    skin = toy.piece("skin")
    body(skin, fur, right="up")
    belly(skin, "ffdf9a", False)
    head(skin, fur)
    ears(skin, patch, "ffa596", left=fur)
    skin.paint(lambda v: (1 - step(-2, 2, np.hypot(v[:, 0] - 84, v[:, 1] - 300) - 74)) * (v[:, 1] > 150), patch)
    path = [(0, 50, -42), (42, 34, -66), (84, 42, -60), (100, 74, -50), (92, 100, -46)]
    skin.add(*on("tail", tube(fade(fur, patch, 66, 74), path, [16, 14, 13, 13, 13], k=8)))
    muzzle, _ = skin.front(0, 186)
    skin.add(ell(fur, muzzle - (0, 0, 7), (34, 19, 14), k=10))
    eyes(toy, skin, y=222, r=(20, 20), iris=("4a1f12", "c77a35"))
    lids = toy.piece("lids")
    for s in (-1, 1):
        p, n = skin.front(s * 43, 222)
        n = (n * .55 + np.array([0, 0, .45]))
        a = (0, s * .3, 0)
        lids.add(ell(patch if s > 0 else fur, p - n * 1.5, (22.4, 22.4, 11), a, e=2.1, clip=(tuple(p + (0, 1.5, 0)), (s * .12, -.99, 0))))
        lids.add(tube("5a2a1a", [p + (s * dx, 2 + s * dx * s * .12, 9.6 - abs(dx) ** 2 * .017 - s * dx * s * .28) for dx in (-21, -11, 0, 11, 21)], [1.2, 2, 2.2, 2, 1.2], k=1))
    skin.paint(oval(-40, 262, 9, 10, .08), "f07f5c")
    skin.paint(oval(40, 262, 9, 10, .08), "f07f5c")
    whiskers(skin, "b5552f")
    blush(skin, y=190, x=68, r=(11, 7))
    m = toy.piece("snout", "gloss")
    q, _ = skin.front(0, 188)
    m.add(ell("ff8a26", q + (-14, 0, -1), (17, 12, 9), (0, 0, .25), k=5), ell("ff8a26", q + (14, 0, -1), (17, 12, 9), (0, 0, -.25), k=5))
    m.add(tube("ff9b33", [q + (14 * cos(a), -13 + 14 * sin(a), 9) for a in np.linspace(0, tau, 20, endpoint=False)], 4, k=1.5, n=2, closed=True))
    nose(toy, skin, "e2603f", 203)
    shell = toy.piece("shell", "gloss")
    shell.add(ell("2f8f5f", (0, 92, -44), (72, 58, 44), e=2.3))
    for x, y in ((0, 100), (44, 112), (-44, 112), (34, 68), (-34, 68)):
        shell.add(ell("ffca4a", (x, y, -44 - 43 * (1 - (x / 72) ** 2 - ((y - 92) / 58) ** 2) ** .5), (13, 13, 5)))
    beads(toy, RED)
    for s in (-1, 1):
        bell(toy, s * 18.5, 106, 62, 17)
    pads = [(ARMS["up"][0][-1], 1)]
    for (x, y, z), s in pads:
        skin.paint(lambda v, x=x, y=y: oval(x, y - 1, 8.5, 7.5, .1)(v) * (v[:, 2] > 40), "ff9c86")
        for j in (-1, 0, 1):
            skin.paint(lambda v, x=x + j * 10, y=y + 11 - abs(j) * 3: oval(x, y, 3.8, 4, .15)(v) * (v[:, 2] > 36), "ff9c86")


def tangerine(toy):
    fur = "ff7f22"
    skin = toy.piece("skin")
    body(skin, fur)
    belly(skin, "ffe0a0")
    head(skin, fade("f4691a", "ff8a2a", 140, 250))
    frills(skin, "f7662a")
    tail(skin, fur, spikes=RED)
    skin.add(ell("e93e26", (0, 210, 76), (80, 27, 44), k=7, e=2.4))
    z = skin.front(0, 176)[0][2]
    skin.cut(ell("4a0f12", (0, 176, z - 2), (68, 25, 22), k=5, e=2.6, clip=((0, 190, 0), (0, 1, 0))))
    t = toy.piece("teeth", "gloss")
    t.add(ell(SNOW, (0, 177, z - 11), (66, 24, 20), e=2.7, clip=((0, 192, 0), (0, 1, 0))))
    for x in (-48, -32, -16, 0, 16, 32, 48):
        t.cut(cone("d9c9bd", (x, 150, z + 9.4 - (x / 66) ** 2 * 9), (x, 192, z + 9.4 - (x / 66) ** 2 * 9), .9, .9, k=1.6))
    n = toy.piece("nostril")
    for s in (-1, 1):
        n.add(skin.trace("b32a18", spiral(s * 42, 213, 11, s, 1.2), np.linspace(1.8, 3, 17), .6))
    e = toy.piece("smile", "gloss")
    for s in (-1, 1):
        e.add(skin.trace("5e1f18", [(s * 43 + x, 243 + 13 * (1 - (x / 20) ** 2)) for x in np.linspace(-20, 20, 9)], [2, 3.6, 4.4, 4.6, 4.6, 4.6, 4.4, 3.6, 2], 1))
    antlers(toy, "6d2f1d", "a65535", False)
    crest = toy.piece("crest")
    for a, h in ((.05, 40), (-.42, 34), (-.86, 30)):
        y, z = HY + 86 * cos(a), 92 * sin(a)
        crest.add(tube(RED, [(0, y, z), (0, y + h * .6 * cos(a), z + h * .6 * sin(a)), (0, y + h * cos(a - .3), z + h * sin(a - .3))], [19, 13, 2], k=4))


def scholar(toy):
    fur = "63c2f5"
    skin = toy.piece("skin")
    body(skin, fur, left="out", right="out", hand=SNOW, toe=SNOW)
    belly(skin, "fff2d4")
    head(skin, fade("4fb3ee", "74cdf9", 140, 260))
    frills(skin, "3f9fe0")
    tail(skin, fur, spikes="1f86b4")
    eyes(toy, skin, x=42, y=220, r=(19, 22), iris=("0f2c40", "3f8fb0"))
    blush(skin, "4a9fdc", y=190)
    g = toy.piece("glasses", "gloss")
    for s in (-1, 1):
        p, _ = skin.front(s * 42, 218)
        g.add(tube("1c3270", [(s * 43 + 31 * cos(a), 221 + 31 * sin(a), p[2] + 5 - 9 * s * cos(a) - abs(sin(a)) * 3) for a in np.linspace(0, tau, 28, endpoint=False)], 3.4, k=1.5, n=2, closed=True))
        g.add(tube("1c3270", [(s * 74, 224, p[2] - 3), (s * 98, 224, 57), (s * 111, 223, 24), (s * 113, 222, -14)], 2.8, k=2))
    p, _ = skin.front(0, 218)
    g.add(tube("1c3270", [(-12, 226, p[2] + 6), (0, 230, p[2] + 7), (12, 226, p[2] + 6)], 3, k=2))
    nose(toy, skin, "2f86c4", 200, (8, 6, 6))
    mouth(toy, skin, 174, 33, 19)
    b = toy.piece("brows")
    pair(lambda s: b.add(skin.trace(SNOW, [(s * 24, 262), (s * 36, 269), (s * 52, 266), (s * 62, 259)], [2.5, 6.5, 6.5, 2.5], 1)))
    antlers(toy, "e8900f", "ffc53d")
    beads(toy, "ffb93a", "gold")
    z = skin.front(0, 106)[0][2] + 4
    m = toy.piece("medal", "gold")
    m.add(ell("ffbd3c", (0, 106, z), (18, 18, 7), e=2.4))
    toy.piece("gem", "eye").add(ell("16408f", (0, 106, z + 4), (13, 13, 7)))


def mint(toy):
    fur, jade = "fffaf5", "5fd9bc"
    skin = toy.piece("skin")
    body(skin, fur, left="out", right="out", toe=jade)
    head(skin, fur)
    ears(skin, fur, jade)
    path = [(0, 50, -42), (42, 34, -66), (84, 40, -60), (102, 70, -50), (96, 96, -46)]
    skin.add(*on("tail", tube(fade(fur, jade, 60, 70), path, [15, 13, 12, 12, 12], k=8), ell(jade, path[-1], (17, 17, 17), k=3)))
    for s in (-1, 1):
        x, y, z = ARMS["out"][0][-1]
        for j in (-1, 0, 1):
            skin.add(*on("arm" + "LR"[s > 0], ell(jade, (s * (x + 11 + (1 - abs(j)) * 4), y - 7 + j * 10, z + 9), (8, 7.5, 8), k=3)))
        skin.paint(lambda v, s=s: oval(s * (x - 7), y + 1, 8.5, 8, .1)(v) * (v[:, 2] > z), jade)
    eyes(toy, skin, y=222, r=(21, 24), iris=("06302b", "2fa58e"), rim="0c4a41", star="ffffff", spark=False)
    pair(lambda s: skin.paint(oval(s * 38, 264, 8, 9, .08), "f2805f"))
    blush(skin, y=194, x=72)
    whiskers(skin, "ff8f82")
    m, _ = skin.front(0, 196)
    pair(lambda s: skin.add(ell(fur, m + (s * 11, 2, -2), (15, 11, 10), k=4)))
    mouth(toy, skin, 178, 17, 19, False)
    nose(toy, skin, "e8694c", 207)
    t = toy.piece("tuft", "gloss")
    t.add(tube(fade("2fae93", "86ecd3", 300, 372), [(0, 304, 6), (-3, 326, 8), (4, 350, 4), (15, 374, -2)], [14, 25, 17, 2], k=6))
    t.add(t.trace("1f8f77", spiral(-1, 328, 13, 1, 1.4), np.linspace(1.4, 2.8, 17), .8))


def ruby(toy):
    fur = "f0402f"
    skin = toy.piece("skin")
    body(skin, fur, left="out", right="out")
    head(skin, fade("ffb78a", fur, 134, 212))
    frills(skin, "dc3526")
    tail(skin, fur, tuft="ffb93a")
    for s in (-1, 1):
        skin.add(tube(CREAM, [(s * 84, 276, -8), (s * 108, 298, -12), (s * 120, 320, -16)], [24, 15, 4], k=5, flat=(-8, .7)))
        skin.cut(tube("ff9f8c", [(s * 92, 282, 10), (s * 106, 298, 5), (s * 114, 311, 0)], [11, 7, 2], k=3, flat=(10, .5)))
        x, y, z = ARMS["out"][0][-1]
        skin.paint(lambda v, s=s: oval(s * (x - 4), y + 1, 9, 9, .1)(v) * (v[:, 2] > z), JADE)
    eyes(toy, skin, y=220, r=(20, 23), iris=("4b1408", "b5451c"), star="ffc233", spark=False)
    curls(toy, skin, JADE, y=278, brow=JADE)
    blush(skin, "ff9a6e")
    nose(toy, skin, "b9271c", 203, (9, 6.5, 6))
    mouth(toy, skin, 180, 38, 21)
    antlers(toy, "5d2a1b", "95492e")
    g, _ = skin.front(0, 290)
    toy.piece("gem", "gold").add(ell("ffbd3c", g, (13, 13, 9)))
    beads(toy, "ffb93a", "gold")
    bell(toy, 0, 106, 64, 19)


def sun(toy):
    fur = "ffb81c"
    skin = toy.piece("skin")
    body(skin, fur, left="out", right="up", hand="ff9130", toe="ff9130")
    belly(skin, "fff0c4")
    head(skin, fade("ffa413", "ffc62e", 140, 250))
    tail(skin, fur, tuft=RED)
    for s in (-1, 1):
        for j, (l, y) in enumerate(((40, 232), (30, 206))):
            skin.add(tube("ff9d1c", [(s * 94, y - 8, -4), (s * 116, y + 2, -10), (s * (104 + l), y + 26, -18)], [18, 13, 2.5], k=5, flat=(-4, .8)))
    eyes(toy, skin, y=220, r=(20, 23), iris=("4a1d0c", "b8632a"))
    curls(toy, skin, "ee6a1f", y=274, brow="ee6a1f")
    blush(skin, "ff8a5c")
    nose(toy, skin, "e0592c", 203, (9, 6.5, 6))
    mouth(toy, skin, 180, 38, 21)
    antlers(toy, "5d2a1b", "95492e")
    f = toy.piece("flame", "vinyl")
    for i in range(-3, 4):
        h = 100 - abs(i) * 19
        f.add(tube(fade("ffa81a", "ffdc4a", 290, 390), [(i * 25, 280 - i * i * 4, -14), (i * 28 + 3, 280 - i * i * 4 + h * .55, -20), (i * 33 + 14, 280 - i * i * 4 + h, -30)], [27, 19, 2], k=6))


def guardian(toy):
    fur, mane_c = "ffe3ae", "ff8f28"
    skin = toy.piece("skin")
    skin.add(ell(fur, (0, 86, -30), (62, 54, 84)), ell(fur, (0, 104, 10), (54, 44, 46), k=20))
    for s in (-1, 1):
        for x, z in ((40, 32), (46, -84)):
            part = ("arm" if z > 0 else "leg") + "LR"[s > 0]
            skin.add(*on(part, tube(fur, [(s * x, 84, z - 6), (s * (x + 1), 26, z)], [30, 27], k=10),
                         ell(fur, (s * (x + 1), 16, z + 9), (30, 19, 34), k=7, clip=((0, 0, 0), (0, -1, 0)))))
            for j in (-1, 0, 1):
                skin.add(*on(part, ell(fur, (s * (x + 1) + j * 16, 11, z + 36 - abs(j) * 4), (9.5, 10, 10), k=3, clip=((0, 0, 0), (0, -1, 0)))))
    skin.add(*on("tail", tube(fur, [(20, 92, -100), (70, 96, -118), (108, 116, -100)], [13, 11, 10], k=8)))
    for dx, h in ((-14, 36), (2, 52), (16, 34)):
        skin.add(*on("tail", tube(RED, [(108, 112, -100), (110 + dx, 112 + h * .6, -100), (112 + dx * 1.4, 112 + h, -100)], [13, 13, 2], k=5)))
    head(skin, fade("ffd59a", "ffe9c0", 140, 240), (96, 86, 90), 14)
    m = toy.piece("mane")
    for i in range(13):
        a = tau * i / 13
        m.add(ell(fade("ff7d1c", "ffa23c", 130, 320), (92 * sin(a), HY + 88 * cos(a), -8), (31, 46, 44), (0, 0, -a), k=5))
    e = toy.piece("ears")
    for s in (-1, 1):
        e.add(tube(CREAM, [(s * 74, 270, 22), (s * 98, 292, 24), (s * 108, 312, 22)], [21, 14, 4], k=5, flat=(22, .7)))
        e.cut(tube("ff9f8c", [(s * 80, 274, 40), (s * 95, 290, 36), (s * 102, 302, 32)], [10, 7, 2], k=3, flat=(40, .5)))
    eyes(toy, skin, x=38, y=222, r=(19, 22), iris=("431a12", "a4562c"))
    curls(toy, skin, GOLD, x=28, y=276, r=12, brow=JADE)
    blush(skin, x=66)
    nose(toy, skin, "d9583a", 204)
    mouth(toy, skin, 181, 34, 20)
    b = toy.piece("bib", "gloss")
    for i in range(18):
        a = tau * i / 18
        b.add(ell("12897b", (66 * sin(a), 116, 2 + 62 * cos(a)), (17, 25, 11), (0, a, 0), k=4))
    trim = toy.piece("trim", "gold")
    for i in range(18):
        a = tau * i / 18
        trim.add(ell("ffbd3c", (71 * sin(a), 97, 2 + 69 * cos(a)), (4.4, 4.4, 4.4)))
    bell(toy, 0, 92, 82, 16)


def lion(toy):
    fur = "ffd02e"
    skin = toy.piece("skin")
    body(skin, fur)
    belly(skin, "fffbe6", False, 78, 40)
    tail(skin, fur, tuft=RED)
    head(skin, fade("ffbf1f", "ffdc45", 140, 250), (100, 84, 94), 8)
    m = toy.piece("mane")
    for i in range(14):
        a = tau * i / 14
        m.add(ell(fade("e93a1f", "ff6a28", 120, 320), (100 * sin(a), HY + 92 * cos(a), -14), (32, 32, 42), k=5))
    c = toy.piece("manecurl", "gloss")
    for i in range(14):
        a = tau * i / 14
        r = 116 if abs(i - 7) > 1 else 104
        c.add(m.trace("ffd23a", spiral(r * sin(a), HY + r * .93 * cos(a), 14, 1 if i % 2 else -1, 1.25, a), np.linspace(1.8, 3.4, 17), .8))
    eyes(toy, skin, x=39, y=224, r=(16, 19), iris=("4a1d0c", "a4562c"))
    b = toy.piece("brows")
    pair(lambda s: b.add(skin.trace("ee6a1f", [(s * 25, 252), (s * 36, 258), (s * 50, 256), (s * 57, 250)], [2.5, 6, 6, 2], 1)))
    nose(toy, skin, "e0552c", 208, (10, 7, 7))
    skin.cut(skin.trace("5a2414", [(x, 183 + 7 * cos(x * .088)) for x in np.linspace(-60, 60, 21)], 1.9))
    t = toy.piece("teeth", "gloss")
    for s in (-1, 1):
        p, _ = skin.front(s * 38, 181)
        t.add(tube(SNOW, [p + (0, 0, -3), p + (0, 6, 1.5), p + (0, 13, .5)], [5.5, 4.6, 1.2], n=5))
    blush(skin, "ff9a4c", x=70, y=200, r=(12, 7))
    beads(toy, RED)
    bell(toy, 0, 106, 64, 19)


def indigo(toy):
    tone, blue, azure, silk = "ffceb0", "1d4a96", "2f7fd0", "a6dcfa"
    skin = toy.piece("skin")
    y0 = 208
    skin.add(ell(tone, (0, y0, 0), (88, 80, 80), e=2.35), tube(tone, [(0, 146, 0), (0, 120, 0)], 20, k=5))
    pair(lambda s: skin.add(ell(tone, (s * 88, 196, -2), (11, 15, 9), k=4), *on("arm" + "LR"[s > 0], ell(tone, (s * 102, 70, 24), (13, 14, 12), k=2))))
    blush(skin, "ff8d7c", x=58, y=186, r=(14, 9))
    eyes(toy, skin, x=35, y=204, r=(17, 20), iris=("2b120e", "7a3d22"))
    n, _ = skin.front(0, 190)
    skin.add(ell("ffb79c", n - (0, 0, 2), (5, 4.4, 5), k=3))
    lips = toy.piece("lips", "gloss")
    lips.add(skin.trace("b8443f", [(x, 173 + .03 * x * x) for x in np.linspace(-14, 14, 9)], [1, 1.6, 2, 2.1, 2.1, 2.1, 2, 1.6, 1], .3))
    b = toy.piece("brows", "hair")
    pair(lambda s: b.add(skin.trace("3a211f", [(s * 24, 230), (s * 36, 234), (s * 49, 230)], [1.4, 2.8, 1.4], .3)))
    hair = toy.piece("hair", "hair")
    hair.add(ell("2a1a20", (0, 214, -6), (95, 88, 92)))
    hair.cut(ell(None, (-31, 190, 74), (52, 53, 60), k=4), ell(None, (31, 190, 74), (52, 53, 60), k=4))
    cloth = toy.piece("scarf", "cloth")
    k = np.array([0, -1, .28]) / np.hypot(1, .28)
    cloth.add(ell(blue, (0, 258, -16), (116, 80, 102), e=2.2, clip=((0, 252, 80), tuple(k))))
    brim = [(-111, 204, -8), (-107, 244, 24), (-74, 276, 60), (0, 290, 82), (74, 276, 60), (107, 244, 24), (111, 204, -8)]
    cloth.add(tube(azure, brim, [11, 16, 18, 19, 18, 16, 11], k=3))
    trims = toy.piece("trims", "cloth")
    def on_brim(off, lift):
        # Outward from the head, so the embroidery wraps the roll evenly.
        out = []
        for (x, y, z), r in zip(brim[1:-1], (16, 18, 19, 18, 16)):
            d = np.array([x, 0, z + 16]) / np.hypot(x, z + 16)
            out.append(np.array([x, y + off, z]) + d * ((r * r - off * off) ** .5 + lift))
        return out
    for off, c in ((10, silk), (-9, "f08fae")):
        trims.add(tube(c, on_brim(off, .6), 2.4, k=1))
    pearls = toy.piece("pearls", "gloss")
    P, _ = spline(on_brim(0, .8), 1.0, 5)
    for p in P[1:-1:2]:
        pearls.add(ell(SNOW, p, (4, 4, 3.4), k=.5))
    for s in (-1, 1):
        cloth.add(tube(blue, [(s * 104, 226, -26), (s * 116, 192, -28), (s * 128, 158, -30)], [18, 27, 34], k=8, flat=(-28, .6)))
        cloth.cut(ell(None, (s * 130, 118, -30), (90, 38, 60), k=3, e=4))
        pearls.add(ell(SNOW, (s * 92, 176, 6), (7, 7.5, 6)))
        trims.add(tube("d6394f", [(s * 93, 168, 7), (s * 94, 154, 8), (s * 95, 140, 8)], [2.5, 4.5, 6], k=1))
    dress = toy.piece("bodice", "cloth")
    dress.add(ell(blue, (0, 118, 0), (47, 32, 38)))
    for s in (-1, 1):
        A, B = np.array([s * 40, 124, 0]), np.array([s * 98, 78, 20])

        def bands(v, A=A, B=B):
            t = (v - A) @ (B - A) / ((B - A) @ (B - A))
            c = np.repeat(lin(blue)[None], len(v), 0)
            for lo, hi, col in ((.42, .47, "f08fae"), (.52, .60, silk), (.66, .74, "e2607f"), (.80, .90, silk)):
                m = (step(lo - .008, lo + .008, t) * (1 - step(hi - .008, hi + .008, t)))[:, None]
                c = c * (1 - m) + lin(col) * m
            return c
        dress.add(*on("arm" + "LR"[s > 0], tube(bands, [A, (A + B) / 2, B], [16, 21, 27], k=8)))
        dress.cut(*on("arm" + "LR"[s > 0], ell(blue, B + (s * 13, -10, 5), (22, 22, 22), k=3)))
    # Pleated skirt: a two-sided lathe with painted embroidery bands.
    n = 1800
    y, r = spline([(0, 136, 0), (0, 118, 0), (0, 92, 0), (0, 64, 0), (0, 40, 0)], [40, 50, 68, 86, 96], 110)
    y = y[:, 1]
    prof = [(a, b, 0) for a, b in zip(y, r)] + [(a, b - 3, 1) for a, b in zip(y[::-8], r[::-8])]
    th = np.linspace(0, tau, n, endpoint=False)
    V, Col = [], []
    for yy, rr, inner in prof:
        amp = .045 * step(118, 50, yy)
        R = rr * (1 + amp * np.cos(24 * th))
        V.append(np.stack([R * np.sin(th), np.full(n, yy), R * .84 * np.cos(th)], -1))
        c = np.repeat(lin(blue)[None], n, 0)
        apron = (1 - step(.30, .33, np.abs((th + pi) % tau - pi))) * step(66, 68, yy)
        c = c * (1 - apron[:, None]) + lin("3f8fd8") * apron[:, None]
        for lo, hi, col in ((43, 49, azure), (52, 56, silk), (59, 61.5, "f08fae"), (64, 67, silk), (92, 94, "f08fae")):
            m = step(lo - .5, lo + .5, yy) * (1 - step(hi - .5, hi + .5, yy))
            c = c * (1 - m) + lin(col) * m
        wave = 4 * (4 * np.abs((12 * th / pi) % 1 - .5) - 1)
        zig = (1 - step(.8, 1.4, np.abs(yy - 78 - wave) * .78)) * (1 - apron)
        Col.append(c * (1 - zig[:, None]) + lin("ffd98a") * zig[:, None])
    k = len(prof)
    i, j = np.meshgrid(np.arange(n), np.arange(k - 1))
    a, b = (j * n + i).ravel(), (j * n + (i + 1) % n).ravel()
    toy.raw.append(("skirt", np.concatenate(V).astype(np.float32), np.stack([a, a + n, b + n, b], -1), np.concatenate(Col).astype(np.float32), toy.mats["cloth"]))
    for i in range(48):
        a = tau * i / 48
        pearls.add(ell(SNOW, (99 * sin(a), 50.5, 83.5 * cos(a)), (2.6, 2.6, 2.6)))
    silver = toy.piece("silver", "gold")
    for i in range(3):
        silver.add(tube("e9edf2", [((45 + i * 4) * sin(a), 136 - i * 5 - (9 + i * 5) * cos(a), (43 + i * 4) * cos(a) + 1) for a in np.linspace(-1.35, 1.35, 11)], 2.5, k=.5, n=3))
    silver.add(ell("e9edf2", (0, 103, 56), (11, 11, 5)))
    trims.add(tube("d6394f", [(0, 94, 59), (0, 82, 64), (0, 68, 69)], [2.5, 4.5, 6], k=1))
    boots = toy.piece("boots", "gloss")
    for s in (-1, 1):
        boots.add(*on("leg" + "LR"[s > 0], tube("2c2f52", [(s * 27, 52, 0), (s * 27, 20, 4)], 18, k=6),
                      ell("2c2f52", (s * 28, 14, 13), (21, 15, 29), k=6, clip=((0, 0, 0), (0, -1, 0)))))


CAST = {f.__name__: f for f in (calico, scholar, indigo, tangerine, mint, ruby, sun, guardian, lion)}


def make(name, h, tail=True):
    import bpy
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    toy = Toy(materials())
    CAST[name](toy)
    if not tail:
        for p in toy.pieces:
            p.ops = [op for op in p.ops if op[0].part != "tail"]
    toy.build(h, root)
    return root
