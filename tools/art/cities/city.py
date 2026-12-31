import land as LD; from land import *; from scene import TH, plant, pk, shrub, AC, BH
RA, RB = 6.25, 7.65; FAR = 11.6; OUT = 12.7; GAME = False; GL2 = "#6fa9c4:glass"
WALL = dict(th=["#f3d9a6", "#e8a07a", "#f5efe2", "#d9b36a", "#c9785a"], sg=["#f4ead8", "#8fc4b7", "#f0b48a", "#e8d08a", "#d98f8a"], au=["#e3b26a", "#c98a62", "#f2e2c4", "#b5694a", "#9db39a"], ae=["#ecd3a6", "#e0c08c", "#f5e8cf", "#d9b07a", "#e8dcc6"], gr=["#fbf6ea", "#f3e2c0", "#fdfbf5", "#efd3a8", "#e6ecef"],
    br=["#f2b84a", "#6fb6a0", "#e8805a", "#f4ecd9", "#6aa6d0"], no=["#b5443a", "#d9a03c", "#f1ece0", "#3f6f86", "#8a4a3a"], mx=["#e8784a", "#e0508a", "#f0b83f", "#4aa39a", "#f3dcae"], tr=["#f1dcb8", "#d98f6c", "#e8c48a", "#c9705a", "#dfe3dc"], **{"in": ["#e8a878", "#f2cfa0", "#d9806a", "#f4e6cc", "#d99a4a"]})
ROOF = dict(th="#c9402f", sg="#d9764a", au="#6f7f8c", ae="#0f9384", gr="#d9764a", br="#d8693f", no="#55606e", mx="#d9572f", tr="#c9583c", **{"in": "#d9631a"})
def tops(k, g, w, d, y, c, v):
    """what makes a block belong to its country"""
    R = ROOF[k]+":gloss"
    if k == "th" and v % 2 == 0: [g.roof(0, 0, w*a, d*b, h, y+o, R if i else "#3f9a5a:gloss", "z", wall=GOLD, sag=.07, ridge=GOLD, trim=GOLD, th=.03) for i, (a, b, h, o) in enumerate(((1.0, 1.08, .34, 0), (.66, .92, .42, .2)))]
    elif k == "in" and v % 3 != 1:
        g.crenel(0, 0, w, d, y, lit(c, .2), 9, .09, .06); g.cyl(0, 0, min(w, d)*.26, min(w, d)*.26, .12, y, IV, 28); g.onion(0, 0, min(w, d)*.27, y+.12, ["#d9631a:gloss", "#3f8f9f:gloss"][v % 2], 1.6, (14, .05)); [(g.cyl(a*(w/2-.13), b*(d/2-.13), .09, .09, .16, y, IV, 12), g.onion(a*(w/2-.13), b*(d/2-.13), .1, y+.16, IV, 1.6, n=16)) for a in (-1, 1) for b in (-1, 1)]
    elif k in ("gr", "tr", "sg", "au") and v % 3 != 1: g.roof(0, 0, w+.12, d+.12, .36, y, R, "x" if w >= d else "z", hip=min(w, d)*.45, sag=.02, th=.03, ridge=dim(ROOF[k], .12)+":gloss"); g.box(w*.22, -d*.15, .16, .16, .3, y+.12, dim(c, .1))
    elif k == "no":
        ax = "z"; g.roof(0, 0, w+.12, d+.12, .62, y, R, ax, wall=c, th=.03, trim=IV); [g.snow((q*(w/2+.06), y, d/2+.06), (q*(w/2+.06), y, -d/2-.06), (0, y+.62, -d/2-.06), (0, y+.62, d/2+.06), .06, v+q, .045) for q in (-1, 1)]; g.opening("z", d/2+.01, 0, y+.1, .2, .24, "#ffd98a:glow", IV, 0, t=.02)
    elif k == "ae" and v % 2 == 0:
        g.crenel(0, 0, w, d, y, c, 9, .09, .06)
        with g.at(-w*.2, -d*.2, y): g.box(0, 0, .42, .42, .62, 0, c); [g.box(o, .205, .07, .03, .34, .2, "#6d4a34", 0) or g.box(.205, o, .03, .07, .34, .2, "#6d4a34", 0) for o in (-.12, 0, .12)]; g.box(0, 0, .5, .5, .06, .62, R)
    elif k == "mx" and v % 2 == 0: g.crenel(0, 0, w, d, y, IV, 8, .07, .07); g.ext([(-.3, y), (.3, y), (.3, y+.2), (.18, y+.28), (.12, y+.46), (-.12, y+.46), (-.18, y+.28), (-.3, y+.2)], d/2-.08, d/2+.01, c, "xy", .01); g.opening("z", d/2+.012, 0, y+.1, .15, .22, "#6d3b2c", IV, 1, t=.018, sill=False, mull=False); g.box(-w*.25, -d*.2, .3, .3, .22, y, lit(c, .25)); g.dome(-w*.25, -d*.2, .15, y+.22, "#ffb02e:gloss", .9, None, 24)
    else:
        g.box(0, 0, w-.12, d-.12, .012, y+.03, "#a9aca8"); g.box(w*.18, -d*.16, .3, .26, .16, y+.03, "#8a98a0"); [g.rod((w*.18, y+.19, -d*.16), (w*.18, y+.21, -d*.16), .09, "#5f6c74", 16)]
        if v % 2: g.cyl(-w*.22, -d*.12, .15, .15, .26, y+.14, "#a9743f:wood", 20); g.cone(-w*.22, -d*.12, .17, .12, y+.4, "#7a5a42", 20); [g.cyl(-w*.22+a, -d*.12+b, .014, .014, .12, y+.03, "#5f6c74", 6) for a in (-.09, .09) for b in (-.09, .09)]
        else: [g.put(bush("#5fa04c", "#e58bb0", i), -w*.3+i*.2, d*.24, y+.03, 1.4) for i in range(int(w*2.2))]
def flat(k, w, d, fl, v):
    """chunky corner building: shop floor with awnings, tall windows, fat cornice, country top"""
    def f(g):
        W = WALL[k]; c = W[v % 5]; tr_ = IV if v % 5 != 2 else lit(W[(v+1) % 5], .1); sh = dim(W[(v+2) % 5], .25); ac = [TH[k]["accent"], "#e2574c", "#3d7fc4", "#4c9a63"][v % 4]; GF, FH = .56, .46
        g.box(0, 0, w+.06, d+.06, .07, 0, "#9aa5a8"); g.box(0, 0, w, d, GF, .05, sh); n1, n2 = max(2, round(w/.55)), max(2, round(d/.55))
        for face, n, L, o in (("z", n1, w, d/2), ("x", n2, d, w/2)):
            st = L/n
            for i in range(n):
                u = -L/2+st*(i+.5); dr = i == (n-1)//2 and face == "z"; g.opening(face, o, u, .07 if dr else .15, st*(.46 if dr else .72), .42 if dr else .32, "#6d4a3a:wood" if dr else GL2, tr_, 0, t=.022, sill=not dr, mull=dr is False)
            m = round(L/.13); q = L/m
            for i in range(m):  # awning
                u = -L/2+q*i; P = lambda a, y, z: (a, y, z) if face == "z" else (z, y, a); V = [P(u, .50, o+.24), P(u+q, .50, o+.24), P(u+q, .60, o), P(u, .60, o), P(u, .53, o+.24), P(u+q, .53, o+.24), P(u+q, .63, o), P(u, .63, o)]; g.hexa(V, ac if i % 2 else "#fff6e6"); g.hexa([P(u, .455, o+.235), P(u+q, .455, o+.235), P(u+q, .455, o+.25), P(u, .455, o+.25), P(u, .53, o+.235), P(u+q, .53, o+.235), P(u+q, .53, o+.25), P(u, .53, o+.25)], ac if i % 2 else "#fff6e6")
        y = GF+.05; g.box(0, 0, w+.05, d+.05, .07, y, tr_); y += .07; H = fl*FH; g.box(0, 0, w-.02, d-.02, H, y, c); [g.box(a*(w/2-.03), b*(d/2-.03), .1, .1, H, y, lit(c, .22)) for a, b in ((-1, 1), (1, 1), (1, -1))]
        for r in range(fl):
            yy = y+r*FH
            for face, n, L, o in (("z", n1, w-.2, d/2-.01), ("x", n2, d-.2, w/2-.01)):
                st = L/n; [g.opening(face, o, -L/2+st*(i+.5), yy+.11, st*.5, FH*.6, GL2 if (i*3+r*5+v) % 7 else "#ffe2a0:glow", tr_, 1 if k in ("mx", "tr", "in", "sg") and r == fl-1 else 0, t=.02) for i in range(n)]
            if r: g.box(0, 0, w+.02, d+.02, .035, yy-.012, tr_)
        y += H; g.box(0, 0, w+.10, d+.10, .07, y-.02, tr_); g.box(0, 0, w+.18, d+.18, .06, y+.05, tr_); [g.box(-w/2+.06+i*(w-.12)/(n1*3), d/2+.05, .05, .06, .06, y-.06, tr_) for i in range(n1*3+1)]; [g.box(w/2+.05, -d/2+.06+i*(d-.12)/(n2*3), .06, .05, .06, y-.06, tr_) for i in range(n2*3+1)]; y += .11
        if v % 3 == 1 and k not in ("no",): 
            for q, L, ax in ((d/2+.06, w+.12, 0), (-d/2-.06, w+.12, 0), (w/2+.06, d+.12, 1), (-w/2-.06, d+.12, 1)): g.box(0, q, L, .06, .1, y, tr_) if not ax else g.box(q, 0, .06, L, .1, y, tr_)
        tops(k, g, w, d, y, c, v)
    return proto(("flat", k, w, d, fl, v), f)
def tower(k, w, h, v):
    def f(g):
        c = mix(["#5d86a8", "#7f9db0", "#4f7391", "#8aa7a8", "#6a7fa0"][v % 5], WALL[k][v % 5] if v % 2 else TH[k]["accent"], .3); a = lit(c, .28); g.box(0, 0, w+.12, w+.12, .5, 0, lit(c, .5)); g.wins(0, 0, w+.12, w+.12, .04, .42, 4, 4, 1, GL2, IV, 0, fill=.7, hf=.72, base=.1, sill=False); g.box(0, 0, w+.2, w+.2, .06, .5, IV); g.box(0, 0, w, w, h, .5, c); n = max(3, round(h/.3))
        for i in range(n): y = .62+i*(h-.12)/n; g.box(0, 0, w+.02, w+.02, (h-.12)/n*.52, y, "#a9d3e6:glass", .006)
        for q in (-.25, .25): g.box(q*w, w/2, .08, .05, h, .5, a); g.box(w/2, q*w, .05, .08, h, .5, a)
        [g.box(x*(w/2-.02), z*(w/2-.02), .1, .1, h+.02, .5, a) for x, z in ((-1, 1), (1, 1), (1, -1))]; y = h+.5; g.box(0, 0, w+.08, w+.08, .1, y, a); m = v % 3
        if k == "no": g.box(0, 0, w, w, .06, y+.1, SN, .025)
        if m == 0: g.box(0, 0, w*.6, w*.6, .4, y+.1, c); g.box(0, 0, w*.66, w*.66, .06, y+.5, a); g.frus(0, 0, w*.4, w*.4, .03, .03, .7, y+.56, lit(c, .4))
        elif m == 1: g.box(-.1*w, -.1*w, w*.5, w*.4, .22, y+.1, "#8a98a0"); g.box(.2*w, .2*w, w*.3, w*.26, .12, y+.1, "#6f7d86"); g.cyl(-.25*w, .2*w, .02, .015, .6, y+.1, IV, 8); g.ball(-.25*w, .2*w, .035, y+.72, "#e2574c:glow", 1, 10)
        else: g.cyl(0, 0, w*.42, w*.42, .06, y+.1, "#6f7d86", 28); g.ring(0, 0, w*.3, w*.35, y+.155, "#ffcf3f", .012); g.box(0, 0, w*.3, .05, .01, y+.158, "#ffcf3f", 0); [g.box(q*w*.13, 0, .05, w*.34, .01, y+.158, "#ffcf3f", 0) for q in (-1, 1)]
    return proto(("tower", k, w, h, v), f)
def rrect(x0, x1, z0, z1, r, n=7): return [(cx+cos(a+pi/2*i/n)*r, cz+sin(a+pi/2*i/n)*r) for cx, cz, a in ((x1-r, z1-r, 0), (x0+r, z1-r, pi/2), (x0+r, z0+r, pi), (x1-r, z0+r, 1.5*pi)) for i in range(n+1)]
def fence(g, a, b, y, h=.34, c="#39434d"):
    A, B_ = Vector((a[0], y, a[1])), Vector((b[0], y, b[1])); L = (B_-A).length; n = max(2, round(L/.16)); [g.rod(A+Vector((0, q, 0)), B_+Vector((0, q, 0)), .014, c, 6) for q in (h*.22, h*.86)]
    for i in range(n+1): p = A.lerp(B_, i/n); big = i % 6 == 0; g.cyl(p.x, p.z, .026 if big else .012, .022 if big else .011, h*1.12 if big else h, y, c, 8); big and g.ball(p.x, p.z, .034, y+h*1.18, c, 1, 8)
def lawn(g, k, P, y):
    t = TH[k]; g.ext(P, y-.01, y+.055, "#c7d2d4", bev=.012); g.ext(inset(P, .06), y+.03, y+.075, (t["lawnBase"]+":grass") if k != "no" else SN, bev=.012)
def path(g, C_, w, y, c="#e0b684"):
    Q = [Vector((p[0], 0, p[1])) for p in C_]; m = 40; S = []
    for i in range(m+1): u = i/m*(len(Q)-1); a = min(int(u), len(Q)-2); f = u-a; p0, p1, p2, p3 = Q[max(a-1, 0)], Q[a], Q[a+1], Q[min(a+2, len(Q)-1)]; S.append(.5*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f**3))
    N = [(S[min(i+1, m)]-S[max(i-1, 0)]).cross(Vector((0, 1, 0))).normalized() for i in range(m+1)]; V = [p+n*q*w/2+Vector((0, y, 0)) for p, n in zip(S, N) for q in (-1, 1)]; g.add(V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(m)], c+":nobev")
    for q in (-1, 1): [g.box(0, 0, 0, 0, 0, 0, c) for _ in ()]; g.tube([p+n*q*w/2+Vector((0, y+.004, 0)) for p, n in zip(S, N)], .028, lit(c, .35), 6)
    return S
def subway(g, x, z, y, sw=False, c="#2f7f6c"):
    with g.at(x, z, y, 1, swap=sw):
        g.box(0, 0, 1.0, .5, .012, 0, "#2f3a40", 0); [g.box(-.38+i*.13, 0, .125, .44, .012+.018*(6-i), .006, "#9aa8ae", 0) for i in range(3)]
        for a, b in (((-.5, -.27), (.5, -.27)), ((.5, -.27), (.5, .27)), ((-.5, .27), (.5, .27))): [g.rod((a[0], h, a[1]), (b[0], h, b[1]), .022, c, 8) for h in (.08, .36)]; L = math.hypot(b[0]-a[0], b[1]-a[1]); m = round(L/.1); [g.rod((a[0]+(b[0]-a[0])*i/m, .06, a[1]+(b[1]-a[1])*i/m), (a[0]+(b[0]-a[0])*i/m, .36, a[1]+(b[1]-a[1])*i/m), .010, c, 6) for i in range(m+1)]
        for q in (-1, 1): g.box(-.5, q*.27, .08, .08, .46, 0, c); g.cyl(-.5, q*.27, .016, .016, .2, .46, c, 8); g.ball(-.5, q*.27, .075, .73, "#fbf3cf:glow", 1, 18)
def stall(c1):
    return proto(("stall", c1), lambda q: (q.box(0, 0, .2, .12, .09, .02, c1), q.box(0, 0, .22, .14, .014, .11, "#fff6e6"), [q.cyl(a, b, .006, .006, .14, .12, "#fff6e6", 8) for a in (-.09, .09) for b in (-.05, .05)], [q.ext([(-.095, .25), (.095, .25), (.06, .285), (0, .3), (-.06, .285)], -.12+.04*i, -.08+.04*i, c1 if i % 2 else "#fff6e6", "zy", .003) for i in range(6)], [q.ball(-.06+.04*i, .02, .017, .13, ["#e2574c", "#f0b33a", "#7cb342", "#e07a9c"][i], .9, 10) for i in range(4)], [q.rod((a, .025, -.065), (a, .025, .065), .025, "#39424d", 14) for a in (-.06, .06)]))
def slamp(c="#46525c"):
    return proto(("slamp", c), lambda g: (g.lathe(0, 0, [(.06, 0), (.055, .05), (.028, .08), (.02, .12), (.017, .9), (.03, .92), (.03, .94), (.006, .95)], c, 14), g.ball(0, 0, .085, 1.02, "#fbf3cf:glow", 1, 20)))
def bench(): return proto("bench2", lambda q: (q.box(0, 0, .5, .17, .03, .12, "#b5764a:wood"), q.box(0, -.09, .5, .03, .14, .17, "#b5764a:wood"), [q.box(a, 0, .035, .18, .13, 0, "#39434d") for a in (-.2, .2)]))
def fountain(g, x, z, y, s=1, top=GOLD):
    with g.at(x, z, y, s): g.ring(0, 0, .52, .64, 0, "#e9e2d2:stone", .14); g.cyl(0, 0, .53, .53, .012, .08, "#39a9d0:pool", 48); g.lathe(0, 0, [(.12, .08), (.07, .2), (.06, .34), (.3, .42), (.31, .46), (.05, .44)], "#e9e2d2:stone", 32); g.lathe(0, 0, [(.05, .44), (.04, .6), (.14, .66), (.15, .69), (.02, .68)], "#e9e2d2:stone", 28); g.ball(0, 0, .06, .76, top, 1, 16); [g.tube([(cos(a)*r, h, sin(a)*r) for r, h in ((.14, .7), (.24, .74), (.33, .6), (.38, .3), (.4, .1))], .016, "#dff5fc", 6) for a in [TAU*i/8 for i in range(8)]]
def bus(c, c2):
    def f(q): q.ext([(-.34, .05), (.34, .05), (.35, .13), (.34, .32), (.32, .35), (-.32, .35), (-.34, .33)], -.11, .11, c+":gloss", "xy", .02); q.box(-.01, 0, .62, .226, .1, .2, "#3f5f78:glass", .01); [q.box(-.26+i*.105, 0, .016, .232, .1, .2, c, 0) for i in range(6)]; q.box(0, 0, .70, .225, .03, .15, c2, .004); q.box(.345, 0, .012, .18, .13, .17, "#3f5f78:glass", .004); [q.rod((a, .055, b-.02), (a, .055, b+.02), .055, "#39424d", 16) for a in (-.2, .2) for b in (-.1, .1)]; [q.ball(.35, w, .02, .1, "#fff3cf:glow", 1, 8) for w in (-.07, .07)]
    return proto(("bus", c), f)
CARS = ["#d9534a", "#4a7fc0", "#f4f1ea", "#4c9a78", "#8a63b0"]
RIDES = []; YARDS = []
def sedan(c): return proto(("car2", c), lambda q: car(q, 0, 0, 0, c))
def taxi():
    def f(q): t = G(); car(q, 0, 0, 0, "#f2b230"); q.box(-.02, 0, .035, .05, .016, .127, "#fff6cf:glow", .004); [q.box(-.06+i*.024, z, .012, .003, .01, .056, "#2b3440", 0) for i in range(8) for z in (-.0565, .0565)]
    return proto("taxi", f)
def station(g):
    c, gn = "#e3b26a", "#5f9a86:gloss"; g.box(0, 0, 2.7, 1.1, .74, 0, c); g.wins(0, 0, 2.7, 1.1, .1, .3, 11, 4, 1, GL2, IV, 1, fill=.6, hf=.86, base=.02, sill=False); g.wins(0, 0, 2.7, 1.1, .44, .28, 11, 4, 1, GL2, IV, 1, fill=.44, hf=.7, base=.1); g.box(0, 0, 2.78, 1.18, .06, .74, IV); g.box(0, .3, 1.0, .74, 1.0, 0, "#e9be7c"); g.opening("z", .67, 0, .0, .62, .58, "#6d4a3a", IV, 1, t=.05, sill=False, mull=False); g.box(0, .3, 1.08, .82, .06, 1.0, IV); g.cyl(0, .3, .36, .36, .22, 1.06, c, 40); g.ringwin(0, .3, .36, 1.09, 10, .1, .15, GL2, IV, 1); g.ring(0, .3, .3, .41, 1.28, IV, .03, 44); g.dome(0, .3, .38, 1.3, gn, 1.05, (12, .03), 56); g.cyl(0, .3, .08, .07, .16, 1.68, IV, 16); g.dome(0, .3, .09, 1.84, gn, 1, None, 18); g.finial(0, .3, 1.92, .22); g.rod((0, .78, .66), (0, .78, .70), .12, IV, 28); g.rod((0, .78, .69), (0, .78, .705), .1, "#fffdf5", 28); [g.rod((0, .78, .71), (a, .78+b, .71), .009, "#2b3440", 6) for a, b in ((.0, .08), (.055, .02))]
    for x in (-1.2, 1.2): g.box(x, 0, .42, 1.2, .95, 0, "#e9be7c"); g.wins(x, 0, .42, 1.2, .1, .8, 1, 4, 2, GL2, IV, 1, fill=.4, hf=.66, base=.12); g.box(x, 0, .5, 1.28, .05, .95, IV); g.dome(x, .2, .19, 1.0, gn, 1.1, (10, .03), 36); g.finial(x, .2, 1.2, .16)
def marks(k):
    """two civic landmarks per city: (draw, scale)"""
    P_ = lambda i, s: (lambda g: g.put(park(k, i), 0, 0, 0, 1), s); Bn = lambda n, s: (getattr(B, k+n), s)
    def moat(n, s): return (lambda g: (g.ring(0, 0, 1.45, 1.58, 0, "#e9e2d2:stone", .1), g.cyl(0, 0, 1.46, 1.46, .02, .03, "#39a9d0:pool", 64), getattr(B, k+n)(g)), s)
    def river(g): g.box(0, 0, 1.5, 3.4, .02, .0, "#39a9d0:pool", 0); [g.box(q*.8, 0, .12, 3.4, .12, 0, "#e9e2d2:stone") for q in (-1, 1)]; g.M = g.M @ T(0, .22, 0); B.au0(g)
    return dict(th=(Bn("0", 1.12), P_(0, 2.3)), sg=(Bn("0", 1.05), P_(0, 2.0)), au=((station, 1.05), P_(1, 1.9)), ae=(Bn("0", .98), P_(0, 1.9)), gr=(Bn("1", 1.12), P_(2, 2.0)), br=(P_(1, 2.3), P_(3, 2.0)), no=(P_(1, 2.2), P_(2, 2.3)), mx=(Bn("0", 1.12), P_(1, 1.9)), tr=(moat("1", .98), P_(0, 2.1)), **{"in": (Bn("0", 1.0), Bn("1", 1.02))})[k]
def plinth(g, t, h, Y):
    """the board body: brick courses under an ivory cap"""
    rm, rl = t["rimLight"]+":gloss", lit(t["rimLight"], .22)+":gloss"; g.ext(rrect(-h, h, -h, h, .16), Y, -.07, rm, bev=.02); g.ext(rrect(-h-.03, h+.03, -h-.03, h+.03, .18), Y, Y+.07, dim(t["rimLight"], .12), bev=.015); g.ext(rrect(-h-.03, h+.03, -h-.03, h+.03, .18), -.08, 0, "#fffaf0", bev=.02)
    for i in range(26):
        o = -h+.3+i*(2*h-.6)/25; [(g.box(o+(j % 2)*.1, h+.002, .17, .012, .075, Y+.085+j*.088, [rl, rm][(i+j) % 2], .008), g.box(h+.002, o+(j % 2)*.1, .012, .17, .075, Y+.085+j*.088, [rl, rm][(i+j) % 2], .008)) for j in range(3)]
def taken(x, z):
    """the seat whose cash pile and kept cards stand here (`reserveAnchor` in board-layout.ts)"""
    return next((i for i, (u, v) in enumerate(((1.45, 5.78), (-5.78, 1.45), (1.45, -5.78), (5.78, 1.45), (-4.3, 5.78), (-5.78, 4.3), (4.3, -5.78), (5.78, -4.3))) if abs(x-u) < (1.0 if i % 2 == 0 else .62) and abs(z-v) < (.62 if i % 2 == 0 else 1.0)), None)
def city(k):
    t = TH[k]; g = G(); R = random.Random(k+"7"); warm = {"ae": .55, "in": .35, "mx": .4, "au": .25, "gr": .35, "tr": .25, "th": .2}.get(k, .0); SW = mix("#a9bac1", t["plazaFill"], warm) if k != "no" else "#c3cfd6"; KB = lit(SW, .35); RD = "#75787a"; Y = GY; YR = GY-.09; PW, PD = .012, .16; E = 24 if GAME else 18
    g.box(0, 0, 2*E-2+GAME*12, 2*E-2+GAME*12, .02, YR-.02, RD+":nobev", 0)
    # blocks: paved, round-cornered, kerbed
    u0 = dict(L=(.8, 1.8), T=(1.0, 2.0), F=(-.6, .4), R=(-.4, .6)); BL = [("mid", -RA, RA, -RA, RA)]
    for n, (a, b) in u0.items():
        for lo, hi in ((-RA, a), (b, RA)): BL.append((n, *{"L": (-FAR, -RB, lo, hi), "T": (lo, hi, -FAR, -RB), "F": (lo, hi, RB, FAR), "R": (RB, FAR, lo, hi)}[n]))
    for q in (-1, 1): BL += [("x", (-E if q < 0 else OUT), (-OUT if q < 0 else E), -RA, RA), ("x", -RA, RA, (-E if q < 0 else OUT), (-OUT if q < 0 else E))]; BL += [("x", *sorted((q*a, q*b)), *sorted((r*c, r*d))) for r in (-1, 1) for a, b in (((RB, FAR), (OUT, E)) if GAME else ((RB, E),)) for c, d in (((RB, FAR), (OUT, E)) if GAME else ((RB, E),))]
    for n, x0, x1, z0, z1 in BL:
        r = 1.0 if n == "mid" else .5; P = rrect(x0, x1, z0, z1, r); g.ext(P, YR, Y, KB, bev=.03); g.ext(inset(P, .1), Y-.02, Y+.006, SW+":stone", bev=.004)
        for i in range(1, int((x1-x0)/.62)+1):
            x = x0+i*.62; e = .14+(r*.5 if min(x-x0, x1-x) < r*.7 else 0); x1-x > .12 and g.box(x, (z0+z1)/2, PW, z1-z0-2*e, .002, Y+.006, dim(SW, PD), 0)
        for i in range(1, int((z1-z0)/.62)+1):
            z = z0+i*.62; e = .14+(r*.5 if min(z-z0, z1-z) < r*.7 else 0); z1-z > .12 and g.box((x0+x1)/2, z, x1-x0-2*e, PW, .002, Y+.006, dim(SW, PD), 0)
    # road paint
    M = (RA+RB)/2; W_ = "#f3f4ef:nobev"
    for q in (-1, 1):
        for i in range(-22, 23):
            u = i*.62
            if abs(abs(u)-M) > 1.0: g.box(u, q*M, .34, .045, .003, YR, W_, 0); g.box(q*M, u, .045, .34, .003, YR, W_, 0)
        for s_ in (-1, 1):
            for j in range(6): o = -.55+j*.22; [g.box(q*M+o, s_*c, .12, .42, .003, YR, W_, 0) for c in (RA-.42, RB+.42)]; [g.box(s_*c, q*M+o, .42, .12, .003, YR, W_, 0) for c in (RA-.42, RB+.42)]
    for n, (a, b) in u0.items():
        for j in range(4): u = a+.17+j*.22; w = 8.1; g.box(*{"L": (-w, u, .42, .11), "T": (u, -w, .11, .42), "F": (u, w, .11, .42), "R": (w, u, .42, .11)}[n], .003, YR, W_, 0)
    S = lambda n, u, v: {"L": (-(RB+v), u), "T": (u, -(RB+v)), "F": (u, RB+v), "R": (RB+v, u)}[n]; sw = lambda n: n in "LR"
    def bld(n, u, v, w, d, fl, i): x, z = S(n, u, v); g.put(flat(k, d if sw(n) else w, w if sw(n) else d, fl, i), x, z, Y, 1)
    def tw(n, u, v, w, h, i): g.put(tower(k, w, h, i), *S(n, u, v), Y, 1)
    def put(n, u, v, m, s=1, r=0, y=0): g.put(m, *S(n, u, v), Y+y, s, r)
    def tr_(n, u, v, i, s=2.2, pit=True): x, z = S(n, u, v); pit and g.box(x, z, .36, .36, .02, Y, t["lawnBase"] if k != "no" else SN, .008); g.put(plant(k, i), x, z, Y+(.015 if pit else .07), s*pk(k, i), i*53)
    native = lambda n, u, v, hot, c, i, s: (lambda x, z: g.inst.append(((hotel(k, c) if hot else house(k, c, i)), T(x, Y, z) @ (SW_M if sw(n) else Matrix.Identity(4)) @ Matrix.Scale(s, 4))))(*S(n, u, v))
    reg = [t["region"][q] for q in "HAFBGCID"]; (L1, s1), (L2, s2) = marks(k)
    # --- back left: main street of country buildings, then a civic garden
    for i, (u, v, w, d, fl) in enumerate(((-.05, 1.75, 1.35, 1.3, 2), (-1.62, 1.8, 1.45, 1.35, 3), (-3.2, 1.75, 1.4, 1.3, 2), (-4.75, 1.8, 1.4, 1.35, 3), (-.5, 3.3, 1.3, 1.1, 4))): bld("L", u, v, w, d, fl, i)
    [tr_("L", u, .45, i) for i, u in enumerate((.35, -1.0, -2.4, -3.9, -5.3))]; [put("L", u, .3, slamp()) for u in (-.3, -3.1)]
    x0, z0 = S("L", 1.95, .55); x1, z1 = S("L", 5.9, 3.7); lawn(g, k, rrect(x1, x0, z0, z1, .4), Y); fence(g, (x0-.12, z0+.3), (x0-.12, z1-1.1), Y+.07); fence(g, (x0-.4, z0+.12), (x1+.4, z0+.12), Y+.07)
    with g.at(*S("L", 3.35, 1.95), Y+.075, s2): L2(g)
    for i, (u, v) in enumerate(((2.25, .95), (2.3, 3.0), (4.75, .95), (4.9, 1.9), (4.3, 3.2))): tr_("L", u, v, i+2, 2.1, False)
    for i in range(9): put("L", 2.25+i*.36, .82, shrub(k, i), 2.0, i*40, .07)
    # --- back right: landmark square, then the big park
    x0, z0 = S("T", -3.4, .75); x1, z1 = S("T", .75, 3.85); g.ext(rrect(x0, x1, z1, z0, .35), Y, Y+.05, t["plazaFill"]+":stone", bev=.015); [g.box(x0+.3+i*.42, z0-.02+0, .2, .1, .03, Y+.05, t["plazaRing"], .01) for i in range(9)]
    with g.at(*S("T", -.42, 1.9), Y+.05, s1*.78): L1(g)
    a0, b0 = S("T", -3.1, 1.15); a1, b1 = S("T", -1.75, 3.5); lawn(g, k, rrect(a0, a1, b1, b0, .25), Y+.05); [g.put(plant(k, i), a0+x, b0-z, Y+.12, 2.0*pk(k, i), i*61) for i, (x, z) in enumerate(((.35, .4), (.95, 1.0), (.4, 1.6)))]; [g.put(shrub(k, i), a1-.16, b0-.2-i*.26, Y+.11, 1.8) for i in range(6)]
    bld("T", -4.35, 1.75, 1.3, 1.3, 3, 6); [tr_("T", u, .42, i+1) for i, u in enumerate((-4.9, -3.7, .55))]; [put("T", u, .35, slamp()) for u in (-2.9, .1)]
    x0, z0 = S("T", 2.15, .55); x1, z1 = S("T", 6.1, 3.8); lawn(g, k, rrect(x0, x1, z1, z0, .4), Y); fence(g, (x0+.35, z0-.12), (x0+1.15, z0-.12), Y+.07); fence(g, (x0+1.95, z0-.12), (x1-.3, z0-.12), Y+.07); fence(g, (x0+.12, z0-.35), (x0+.12, z1+.4), Y+.07); path(g, [(x0+1.55, z0+.02), (x0+1.5, z0-.7), (x0+2.1, z0-1.4), (x0+1.7, z0-2.3), (x0+2.3, z1)], .46, Y+.078)
    for q in (1.2, 1.9): g.box(x0+q, z0-.12, .13, .13, .62, Y+.06, "#39434d"); g.ball(x0+q, z0-.12, .075, Y+.76, "#fbf3cf:glow", 1, 16)
    g.tube([(x0+1.2+.35-.35*cos(a), Y+.6+.3*sin(a), z0-.12) for a in [pi*i/12 for i in range(13)]], .025, "#39434d", 8)
    for i, (a, b) in enumerate(((.5, .55), (.55, 1.6), (.95, 2.4), (2.75, .6), (3.2, 1.4), (2.85, 2.2), (3.6, .55), (.45, 3.0))): g.put(plant(k, i), x0+a, z0-b, Y+.07, R.uniform(2.0, 2.6)*pk(k, i), i*61)
    for i in range(12): g.put(shrub(k, i), x0+(.42+i*.0 if i < 5 else 2.35+(i-5)*.24), z0-(.45+i*.42 if i < 5 else .36), Y+.06, 2.0, i*40)
    g.put(bench(), x0+2.45, z0-1.05, Y+.075, .9); g.put(bench(), x0+1.05, z0-1.35, Y+.075, .9, 90)
    # --- front left: high-rises, then market square with the metro
    for i, (u, v, w, h) in enumerate(((-3.75, 1.05, 1.05, 2.0), (-2.15, .95, .95, 1.35), (-2.9, 2.6, 1.05, 2.5), (-1.35, 2.7, 1.1, 2.0))): tw("F", u, v, w, h, i+len(k)+"thsginauaegrbrnomxtr".index(k)//2)
    bld("F", -4.95, 1.1, 1.0, 1.1, 2, 3); [tr_("F", u, .34, i, 1.9) for i, u in enumerate((-4.55, -2.95, -1.35))]; put("F", -.95, .95, slamp()); bld("F", 1.05, 2.75, 1.25, 1.1, 1, 2)
    x, z = S("F", 1.35, .8); subway(g, x, z, Y); fountain(g, *S("F", 3.05, 1.05), Y, .95)
    for i, (u, v) in enumerate(((2.05, .32), (3.0, .3), (2.35, 1.75), (3.45, 1.95))): put("F", u, v, stall([t["accent"], "#e2574c", "#3d7fc4", "#f0a93a"][i]), 2.4)
    [tr_("F", u, v, i+3, 2.0) for i, (u, v) in enumerate(((.65, .4), (4.2, .45), (2.75, 2.35)))]; [put("F", u, v, slamp()) for u, v in ((2.3, .85), (4.0, 1.0))]
    # --- front right: promenade, then a street of the country's own houses
    for i, (u, v) in enumerate(((-.95, 1.25), (-2.2, 1.2), (-3.45, 1.25))): native("R", u, v, i % 2 == 1, reg[i], i, 2.6 if i % 2 == 0 else 1.75)
    bld("R", -4.75, 1.2, 1.2, 1.2, 3, 5); bld("R", -1.3, 2.95, 1.3, 1.2, 3, 8); bld("R", -2.9, 2.95, 1.35, 1.2, 4, 10); [tr_("R", u, .36, i+1, 1.9) for i, u in enumerate((-.6, -1.65, -2.8, -4.0))]
    x1, z1 = S("R", 1.0, 1.05); x0, z0 = S("R", 2.55, 2.4); lawn(g, k, rrect(x1, x0, z1, z0, .25), Y); [g.put(plant(k, i), x1+a, z1+b, Y+.07, 2.1*pk(k, i), i*70) for i, (a, b) in enumerate(((.35, .35), (.95, .95), (.35, 1.15)))]; [g.put(shrub(k, i), x1+.25+i*.25, z1+.2, Y+.06, 1.8) for i in range(5)]; fence(g, (x1+.08, z1+.15), (x1+.08, z0-.15), Y+.07)
    x, z = S("R", 3.45, .85); subway(g, x, z, Y, True, "#a8483c" if k in ("sg", "gr", "no") else "#2f7f6c"); put("R", 1.55, .42, stall("#e2574c"), 2.4, 90); put("R", 2.35, .42, stall(t["accent"]), 2.4, 90); [put("R", u, v, slamp()) for u, v in ((.85, .5), (2.8, .5), (4.3, .7))]; tr_("R", 4.05, .4, 2, 1.9); put("R", 2.9, 1.7, bench(), .9, 90)
    # --- board block: planting pockets, steps, plinth
    YARDS[:] = [G() for _ in range(8)]; yard = lambda x, z: g if taken(x, z) is None else YARDS[taken(x, z)]  # the game clears these where a player keeps cash
    for q in range(12):
        u = -5.2+q*.95
        for a, b in ((u, 5.74), (5.74, u), (u, -5.74), (-5.74, u)):
            if q % 3 == 1 and max(a, b) > 0 and abs(min(a, b)) < 5: continue
            tall = min(a, b) < -5.5; o = yard(a, b); o.put(plant(k, q) if tall and q % 2 == 0 else shrub(k, q), a, b, Y+.005, (1.9*pk(k, q) if tall and q % 2 == 0 else 1.7), q*50); o.box(a, b, .4, .4, .025, Y, t["lawnBase"] if k != "no" else SN, .01)
    h = 5.17
    plinth(g, t, h, Y)
    for a in (0, 1):
        with g.at(0, 0, Y, swap=bool(a)): g.steps(-1.2, h, .9, .5, .40, 0, lit(SW, .3), 5); [g.box(-1.2+q*.5, h+.24, .09, .52, .44, 0, lit(SW, .45)) for q in (-1, 1)]
    # --- traffic and people
    ride = lambda m, c: (taxi(), 2.5) if m == "t" else (bus(t["accent"], "#fff6e6"), 1.45) if m == "b" else (sedan(c), 2.5); RIDES.clear()
    for x, z, r, m in ((-2.9, M-.3, 0, "t"), (-1.95, M-.3, 0, "t"), (.9, M+.32, 180, "b"), (3.4, M-.3, 0, "c"), (M+.32, 2.2, 90, "t"), (M-.3, -2.4, -90, "c"), (M+.32, -4.3, 90, "b"), (-M-.3, -1.4, -90, "c"), (-M+.32, 3.4, 90, "t"), (2.6, -M-.3, 0, "b"), (-1.3, -M+.32, 180, "c"), (4.6, -M+.32, 180, "t"), (-.1, 9.2, 90, "c"), (9.3, .1, 0, "c"), (-9.0, 1.3, 180, "t"), (1.5, -9.2, -90, "c")):
        me, q = ride(m, R.choice(CARS) if m == "c" else None)
        if GAME and max(abs(x), abs(z)) < RB: RIDES.append((me, q, x, YR+.003, z, r))  # the ring road drives in the game
        else: g.put(me, x, z, YR+.003, q, r)
    for n, a, b in (("L", -4.8, .7), ("L", 2, 5), ("T", -4.6, .9), ("T", 2.2, 5), ("F", -4.6, -.8), ("F", .6, 4.6), ("F", .6, 4.4), ("R", -4.8, -.6), ("R", .8, 4.6), ("R", .8, 4.4)):
        for i in range(6): put(n, R.uniform(a, b), R.uniform(.14, .34) if (n, b) not in (("F", 4.4), ("R", 4.4)) else R.uniform(.45, 1.6), person(R.randrange(28)), R.uniform(2.1, 2.5), R.uniform(10, 80), .006)
    for i in range(16):
        u = R.uniform(-5, 5); p = (u, 6.02) if i % 2 else (6.02, u); who = person(R.randrange(28)); a = R.uniform(10, 80)
        yard(*p).put(who, *p, Y+.006, 2.2, a)
    for i in range(70):  # fallen leaves
        a, b = R.uniform(-5.4, 5.4), R.uniform(5.6, 6.1); x, z = R.choice([(a, b), (b, a), (a, RB+R.uniform(.1, 3)), (RB+R.uniform(.1, 3), a), (a, -RB-R.uniform(.1, 2)), (-RB-R.uniform(.1, 2), a)]); k != "no" and k != "ae" and g.put(proto(("leaf", i % 3), lambda q: q.ext([(-.03, 0), (0, .014), (.03, 0), (0, -.014)], 0, .006, ["#e8913a", "#e9b52b", "#d9673a"][i % 3], bev=0)), x, z, Y+.008, 1.3, i*47)
    if GAME: outskirts(g, k, Y)
    else: [g.merge(o, Matrix.Identity(4)) or g.inst.extend(o.inst) for o in YARDS]
    return g
def outskirts(g, k, Y):
    """quiet blocks past the design's frame, seen when the board turns or zooms out"""
    R = random.Random(k+"9"); n = 0
    for x in range(-22, 23):
        for z in range(-22, 23):
            far = max(abs(x), abs(z)) > OUT+.6; corner = min(abs(x), abs(z)) > RB+.8
            if x % 4 or z % 4 or not (far or corner) or max(abs(x), abs(z)) > 20 or (abs(x) < RA+1 and abs(z) < RA+1): continue
            if any(FAR-.9 < abs(q) < OUT+.9 or RA-.9 < abs(q) < RB+.9 for q in (x, z)): continue
            n += 1
            if n % 4 == 0: [g.put(plant(k, n+i), x+a, z+b, Y, 2.3*pk(k, n+i), i*70) for i, (a, b) in enumerate(((-.7, -.5), (.6, -.7), (.1, .7)))]
            elif n % 4 == 2 and x+z < 14: g.put(tower(k, 1.05, 2.0, n % 3), x, z, Y, 1.15)
            else: g.put(flat(k, 1.35, 1.3, 2 if x+z > 14 else 3, n % 3), x, z, Y, 1.2, 0)
SW_M = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))
