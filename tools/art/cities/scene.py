import sys, json, time, pathlib; HERE = pathlib.Path(__file__).parent; sys.path.insert(0, str(HERE)); from kit import *; import heroes1, heroes2, land as LD; from land import *
D = json.load(open(HERE/"themes.json")); TH, TILE = D["themes"], D["tile"]; BH, LW = 5.05, 10.1/9.72; LDp = LW*1.36; IN = BH-LDp; Lw = 3.017; band = .607; nm = lambda k: {"in": "ind"}.get(k, k)
PL = dict(th=("palm", "tree"), sg=("tree", "palm"), **{"in": ("tree", "palm")}, au=("tree", "tree"), ae=("palm", "palm"), gr=("cypress", "tree"), br=("palm", "tree"), no=("pine", "pine"), mx=("cactus", "palm"), tr=("cypress", "tree"))
AC = dict(th="#e58bb0", sg="#e58bb0", au="#e3b22e", ae="#8fae4a", gr="#a9b45a", br="#e9b52b", mx="#a97fcf", tr="#e07fa0", **{"in": "#e8813a"})
def plant(k, i):
    t = TH[k]; c = t["trees"][i % 3]; ty = PL[k][i % 2]; c = AC.get(k, c) if ty == "tree" and i % 5 in (1, 2) else c; return pine(c, k == "no", i) if ty == "pine" else cactus() if ty == "cactus" else {"palm": palm, "tree": tree, "cypress": cypress}[ty](c, i)
SC = dict(palm=.95, tree=.92, cypress=.85, pine=.8, cactus=.75)
def pk(k, i): return SC[PL[k][i % 2]]
def shrub(k, i): t = TH[k]; return bush("#dfeaf0" if k == "no" else t["trees"][i % 3], t["flowers"][i % 4] if i % 3 else None, i)
def tileXZ(i): s = i//8; j = i % 8-.5; return [(IN-j*LW, 0, 0), (0, IN-j*LW, 1), (-IN+j*LW, 0, 2), (0, -IN+j*LW, 3)][s]
def bandC(i): x, z, s = tileXZ(i); return [(x, IN+band/2, False), (-BH+band/2, z, True), (x, -BH+band/2, False), (IN+band/2, z, True)][s]
def surround(k):
    t = TH[k]; g = G(); cen = [scr(318, 232, -.3), scr(1602, 232, -.3), scr(268, 880, -.62), scr(1652, 880, -.62)]; wet = k in ("th", "au"); R = random.Random(3)
    main = [(cos(a)*r, sin(a)*r) for a in [TAU*i/40 for i in range(40)] for r in [6.12/(abs(cos(a))**5+abs(sin(a))**5)**.2*(1+.017*sin(a*7+1)+.012*sin(a*13))]]
    I = [blob(*cen[0], 1.95, 1.95, 21), blob(*cen[1], 1.95, 1.95, 25), blob(*cen[2], 1.7, 1.7, 29), blob(*cen[3], 1.7, 1.7, 31)]; gr = ground(t["land"]); bk = dict(seed=3, beach=t["beach"]); shores = []
    for P, y, s in ((I[0], -.3, 3), (I[1], W+.1 if wet else -.3, 5), (main, GY, 7), (I[2], -.62, 11), (I[3], -.62, 13)):
        if wet and s == 5: Q = smooth([(cen[1][0]+(p[0]-cen[1][0])*.95, cen[1][1]+(p[1]-cen[1][1])*.95) for p in P], 100); LD.land(g, P, W-.02, y, t["beach"]+":rough", t["beach"], t["beach"], .3, s, 100, lip=False, rug=.2)
        else: Q = LD.land(g, P, W, y, gr, t["cliff"], t["beach"], .34, s, 220 if s == 7 else 130)
        shores.append(offset(Q, .36)[::2])
        if k != "no" and not (wet and s == 5): scatter(g, offset(Q, -.15), y, 60 if s == 7 else 14, lambda i: tuft(t["trees"][i % 3] if green(t["land"]) else "#b9b060", i), s, (1.2, 2.2), (lambda x, z: max(abs(x), abs(z)) < 5.3) if s == 7 else (lambda x, z: False))
    water(t["water"], shores)
    for q, (n, wt) in enumerate((("0", False), ("1", wet))):
        with g.at(*cen[q], W+.1 if wt else -.3, 1.2 if wt else 1.08): getattr(B, k+n)(g)
    for i, (x, z) in enumerate(((-1.55, .35), (-.15, 1.7), (1.62, .55), (.55, -1.72), (1.6, -.7), (-1.1, 1.35), (-1.2, -1.3))):
        g.put(plant(k, i), cen[0][0]+x, cen[0][1]+z, -.3, 1.35*pk(k, i), i*50)
        if not wet: g.put(plant(k, i+1), cen[1][0]+z, cen[1][1]+x, -.3, 1.35*pk(k, i+1), i*50)
    for i in range(9):
        a = .2+i*.68; g.put(shrub(k, i), cen[0][0]+cos(a)*1.72, cen[0][1]+sin(a)*1.72, -.3, 1.5, i*40)
        if not wet: g.put(shrub(k, i+2), cen[1][0]+cos(a)*1.72, cen[1][1]+sin(a)*1.72, -.3, 1.5, i*40)
    for i in range(15):  # tree belt behind the board
        q = -5.0+i*.7; j = R.uniform(-.16, .16); a = i % 3
        g.put(plant(k, i), -5.66+j, q, GY, (1.15+.25*R.random())*pk(k, i), i*70); g.put(plant(k, i+1), q+.2, -5.66+j, GY, (1.15+.25*R.random())*pk(k, i+1), i*50); g.put(shrub(k, i), -5.52+j, q+.35, GY, 1.3); g.put(shrub(k, i+1), q+.5, -5.52-j, GY, 1.3)
    for i in range(16):  # low planting in front so the board edge stays readable
        q = -5.0+i*.66; j = R.uniform(-.1, .12); f = [shrub(k, i), rock(mix(t["cliff"], "#ffffff", .25), i), shrub(k, i+1)][i % 3]; s = 1.35 if i % 3 != 1 else 1.0; g.put(f, q, 5.62+j, GY, s, i*40); g.put([shrub(k, i+2), shrub(k, i), rock(mix(t["cliff"], "#ffffff", .25), i+1)][i % 3], 5.62-j, q+.2, GY, 1.25, i*70)
        if i % 4 == 2: g.put(plant(k, 1 if k == "mx" else i), q+.3, 5.92, GY, .8*pk(k, i), i*30); g.put(plant(k, i+1), 5.92, q-.2, GY, .8*pk(k, i+1), i*30)
    # board plinth
    h = 5.17; rm, rl = t["rimLight"]+":gloss", lit(t["rimLight"], .22)+":gloss"; g.box(0, 0, 2*h, 2*h, -GY-.07, GY, rm, .02); g.box(0, 0, 2*h+.05, 2*h+.05, .05, GY, dim(t["rimLight"], .12), .01); g.box(0, 0, 2*h+.05, 2*h+.05, .07, -.071, "#fffaf0", .02)
    for i in range(20): o = -h+.26+i*(2*h-.52)/19; g.box(o, h+.004, .10, .03, .22, GY+.08, rl, .012); g.box(h+.004, o, .03, .10, .22, GY+.08, rl, .012)
    with g.at(*cen[2], -.62): getattr(C, nm(k))(g)
    for i, (x, z) in enumerate(((-1.42, -.55), (-1.25, .85), (1.4, .55), (.35, -1.5), (1.2, -.95))): g.put(plant(k, i), cen[2][0]+x, cen[2][1]+z, -.62, 1.2*pk(k, i), i*60) if not (k == "ae" and i > 9) else None
    bx, bz = cen[3]
    for i, (x, z, v) in enumerate(((-.62, -.78, 0), (.08, -.9, 1), (.76, -.55, 0), (-.86, -.08, 1), (-.08, -.12, 0), (.62, .16, 1), (-.45, .62, 0))): g.put(house(k, t["region"]["ABCFGHI"[i]], v), bx+x, bz+z, -.62, 1.45)
    g.ext([(bx+a, bz+b) for a, b in ((-.6, -.46), (.95, -.3), (.95, -.18), (-.6, -.34))], -.62, -.612, "#e9d9b4:stone", bev=0); pier(g, bx+.3, bz+.95, -.74, 1.3); [g.put(lamp(), bx+x, bz+z, -.62, 1.4) for x, z in ((.1, .75), (.5, .75), (-.5, .15))]
    for i, (x, z) in enumerate(((1.35, -1.0), (-1.4, -.5), (1.4, .35), (-1.2, .8), (-.2, 1.25), (1.0, .85))): g.put(plant(k, i+1), bx+x, bz+z, -.62, 1.15*pk(k, i+1), i*60); g.put(shrub(k, i), bx+x*.86+.1, bz+z*.86, -.62, 1.2)
    sl = dict(th=("#a5502f", "#ffd166"), sg=("#e0384a", "#ffffff"), au=("#2f82d6", IV), ae=("#8a5a34", "#fff6e2"), gr=("#2f7fd0", IV), br=("#12874a", "#ffd45a"), no=("#c23b46", IV), mx=("#c92a6c", "#ffb02e"), tr=("#8a4a30", IV), **{"in": ("#d9631a", "#fff3cf")})[k]
    for X, Y, s, r in ((92, 480, 1.15, 40), (690, 122, .95, -20), (1240, 112, .85, 30), (1840, 520, 1.15, -40), (640, 1035, 1.1, 20), (1330, 1045, 1.0, -25)): boat(g, *scr(X, Y, W), W-.02, s, *sl, r)
    for X, Y in ((60, 90), (140, 40), (620, 60), (770, 36), (1150, 45), (1345, 78), (1800, 60), (1880, 130), (40, 400), (70, 640), (1870, 420), (1850, 650), (60, 1010), (430, 1050), (545, 985), (740, 1055), (1200, 1055), (1395, 985), (1500, 1050), (1870, 1010), (30, 250), (1895, 270)):
        x, z = scr(X, Y, W); w = R.uniform(.16, .3); g.tube([(x+(q*w)*.7071, W+.012, z-(q*w)*.7071) if 0 else (x+q*w*.7071-.05*cos(q*3.1)*.7071, W+.006, z-q*w*.7071-.05*cos(q*3.1)*.7071) for q in [i/8-1 for i in range(17)]], .014, "#ffffff", 6)
    if k == "tr": [balloon(g, *scr(X, Y, y), y, s, a, b) for X, Y, y, s, a, b in ((566, 200, 2.4, 1.0, "#e0394f", "#ffe08a"), (110, 330, 2.4, .85, "#2f9fa8", IV), (1812, 300, 2.4, .95, "#f2a93b", "#e0394f"))]
    return g
def wedge(R0, w, L=Lw):
    """one lawn quarter between two avenues"""
    b = (w+(2*R0*R0-w*w)**.5)/2; a0 = math.atan2(b, b-w); arc = [(cos(a)*R0, sin(a)*R0) for a in [a0+(pi-2*a0)*i/20 for i in range(21)]]; e = L-w
    return [(-e, L), (e, L)]+arc
def pieces(k):
    """what stands on the special tiles, each drawn around its own middle"""
    t = TH[k]; ac = t["accent"]
    def wheel(q):
        q.box(0, 0, .3, .2, .05, 0, "#8a5a36:wood"); [q.rod((a, .05, 0), (a*.3, .36, -.02), .022, "#fffaf0", 10) for a in (-.12, .12)]; cs = ["#e0503f", "#ffcf3f", "#3fae6a", "#2f82d6", "#8d5bb0", "#ff8a3c", "#2fb8c9", "#f0569c"]
        for i in range(8): q.ext([(0, .38)]+[(cos(TAU*(i+j/6)/8)*.24, .38+sin(TAU*(i+j/6)/8)*.24) for j in range(7)], 0, .05, cs[i]+":gloss", "xy", .003)
        q.tube([(cos(TAU*i/40)*.25, .38+sin(TAU*i/40)*.25, .03) for i in range(40)], .024, GOLD, 8, closed=True); [q.ball(cos(TAU*i/16)*.25, .055, .011, .38+sin(TAU*i/16)*.25, "#fff6cf:glow", 1, 8) for i in range(16)]; q.rod((0, .38, .04), (0, .38, .08), .05, GOLD, 20); q.ext([(-.035, .70), (.035, .70), (0, .60)], .03, .075, "#e0503f:gloss", "xy", .004)
    def chest(q):
        Wd, Bl = "#a5653a:wood", "#3f7fd0"; q.box(0, 0, .44, .28, .2, 0, Wd); [q.box(a, 0, .035, .3, .21, 0, GOLD, .005) for a in (-.17, .17)]; q.box(0, 0, .46, .3, .03, .18, GOLD); R = random.Random(1)
        for i in range(46): a, b = R.uniform(-.18, .18), R.uniform(-.1, .1); q.put(proto("coin", lambda p: p.cyl(0, 0, .03, .03, .01, 0, GOLD, 16)), a, b, .2+.07*(1-(a/.2)**2)*(1-(b/.12)**2)*R.random(), 1, 0, RX(R.uniform(-40, 40)))
        with q.at(0, -.14, .2, tilt=RX(-62)): q.ext([(.28*0+.14+.14*cos(pi*i/12), .02+.13*sin(pi*i/12)) for i in range(13)], -.22, .22, Wd, "zy", .006); [q.ext([(.14+.15*cos(pi*i/12), .01+.14*sin(pi*i/12)) for i in range(13)], a-.018, a+.018, GOLD, "zy", .004) for a in (-.17, .17)]
        q.box(0, .15, .07, .02, .08, .13, GOLD, .006); [q.ball(a, b, .035, .28, c+":gloss", 1, 8) for a, b, c in ((-.1, .05, "#e0384a"), (.08, .04, "#3fae8a"), (.0, -.03, Bl))]
    def safe(q):
        S = "#7f93a6:metal"; q.box(0, 0, .36, .3, .4, .03, S, .02); [q.box(a, b, .06, .06, .035, 0, "#4a5866") for a in (-.13, .13) for b in (-.1, .1)]; q.box(0, .15, .29, .02, .32, .07, lit(S, .25), .008); q.rod((.02, .24, .15), (.02, .24, .185), .06, GOLD, 24); [q.rod((.02, .24, .185), (.02+cos(a)*.075, .24+sin(a)*.075, .19), .009, "#4a5866", 6) for a in (.5, 2.6, 4.7)]; q.box(-.1, .165, .02, .03, .1, .19, "#4a5866", .004)
        for x, z, n in ((.27, .12, 6), (.3, .02, 4), (.25, .22, 3)): [q.cyl(x+.004*(i % 2), z, .04, .04, .016, i*.018, GOLD, 18) for i in range(n)]
    def spa(q):
        q.box(0, 0, .92, .44, .03, 0, "#f3e0b5:rough" if k != "no" else "#edf4f8:snow", .012)
        if k == "no": q.put(house("no", "#8a5a3a", 0), -.22, 0, .02, 1.1); q.cyl(.2, .06, .15, .15, .09, .02, "#a5713f:wood", 24, fl=(24, .05)); q.cyl(.2, .06, .13, .13, .004, .105, "#7fd0e6:pool", 24); [q.ball(.2+.04*i, .04, .03+.01*i, .2+.05*i, "#f7fbfd", 1, 8) for i in range(3)]; q.put(pine(t["trees"][0], True, 0), .4, -.12, .02, .55)
        else:
            q.box(.2, .06, .34, .22, .02, .02, IV); q.box(.2, .06, .29, .17, .012, .032, "#22b7e6:pool", .004); q.box(-.24, 0, .3, .3, .03, .03, "#c99a6a:wood"); [q.cyl(-.24+a, b, .012, .012, .19, .05, "#a5713f:wood", 8) for a in (-.12, .12) for b in (-.12, .12)]; q.pyr(-.24, 0, .42, .42, .22, .23, "#d8b26a:wood" if k in ("th", "br", "ae", "au", "mx") else ac+":gloss", rib=.018, row=.045, amp=.006); q.ball(-.24, 0, .022, .455, GOLD, 1.2, 10); q.box(-.24, .02, .16, .1, .05, .06, IV); parasol(q, .06, .17, ac, IV, .8, .03); q.put(palm(t["trees"][0], 0), .4, -.12, .02, .85); [q.box(x, .17, .05, .1, .02, .045, c, .003) for x, c in ((.3, ac), (.38, "#ffcf5c"))]
    def island(g):
        q = smooth(blob(0, -.02, .56, .5, 5, 10, .08), 60); r_ = [(x*1.14, z*1.16) for x, z in q]; g.ext(r_, 0, .012, "#39bcd8:pool" if k != "no" else "#3f8fb8:pool", bev=.004, smooth=True); g.ext(q, .0, .06, "#f7e3b0:rough" if k != "no" else SN, bev=.045, smooth=True)
        if k == "no": g.put(pine(t["trees"][0], True, 0), -.3, -.02, .06, 1.1); g.put(pine(t["trees"][1], True, 1), -.22, -.3, .06, .85); g.put(rock("#8b99ab", 1), .26, .1, .05, 1); [g.box(-.14+i*.0, .16+i*.05, .3, .05, .04, .06, "#8a5a36:wood", .01) for i in range(2)]
        else: g.put(palm(t["trees"][0], 0), -.32, .02, .05, 1.2, 30); g.put(palm(t["trees"][1], 1), -.3, -.26, .05, .95, 160); parasol(g, .24, .1, ac, IV, 1.15, .05); g.box(.12, .22, .11, .24, .01, .06, ac, .003); g.box(.12, .31, .11, .05, .02, .065, IV, .006); g.put(rock("#c9b48f", 1), .02, -.3, .04, .8); [g.tube([(-.2+cos(TAU*i/5)*.012, .064, .2+sin(TAU*i/5)*.012), (-.2+cos(TAU*i/5)*.045, .062, .2+sin(TAU*i/5)*.045)], .014, "#ff8a3c", 6, r1=.006) for i in range(5)]
    def arena(g):
        g.cyl(0, 0, .56, .56, .05, 0, lit(ac, .15)+":stone", 56); g.lathe(0, 0, [(.52, .05), (.54, .24), (.5, .25), (.36, .1), (.36, .05)], IV, 56, (28, .02), close=False); [g.lathe(0, 0, [(r0+.035, y), (r0+.035, y+.03), (r0, y+.03), (r0, y)], cc, 56, close=False) for r0, y, cc in ((.36, .08, ac), (.4, .12, "#ffcf3f"), (.44, .16, ac))]; g.disc(0, 0, .37, .056, "#62bf55:grass"); g.cyl(0, 0, .2, .2, .06, .056, IV, 32); g.cyl(0, 0, .15, .15, .05, .116, "#ffcf3f", 32)
        g.lathe(0, 0, [(.1, .166), (.1, .2), (.05, .22), (.028, .3), (.045, .34), (.14, .42), (.17, .56), (.165, .62), (.145, .62), (.12, .46), (.002, .4)], GOLD, 40); [g.tube([(q*.155, .58, 0), (q*.25, .57, 0), (q*.25, .46, 0), (q*.12, .41, 0)], .015, GOLD, 8) for q in (-1, 1)]
        with g.at(0, 0, 0, r=45): g.ext([(cos(pi/2+pi*i/5)*(.06 if i % 2 == 0 else .026), .52+sin(pi/2+pi*i/5)*(.06 if i % 2 == 0 else .026)) for i in range(10)], .15, .175, IV, "xy", .003)
        for i in range(6): a = TAU*i/6+.5; g.flag(cos(a)*.52, sin(a)*.52, .24, .24, ["#e0503f", "#ffcf3f", "#2f82d6"][i % 3], None, .12)
    def airport(g):
        g.box(0, 0, 1.16, 1.16, .012, 0, "#8fcf6a:grass" if k not in ("no", "ae") else "#e9eef2" if k == "no" else "#efd9a8:rough", .004); g.M = g.M @ RY(45); g.box(0, 0, 1.36, .42, .012, .01, "#5f6873:rough", .004); [g.box(-.55+i*.157, 0, .08, .018, .003, .022, "#ffffff", 0) for i in range(8)]; [g.box(-.6, -.15+i*.06, .1, .028, .003, .022, "#ffffff", 0) for i in range(6)]; [g.ball(-.6+i*.17, q*.225, .012, .03, "#ffe08a:glow", 1, 8) for i in range(8) for q in (-1, 1)]
        with g.at(.04, 0, .15, 1.0, 180, tilt=RZ(7)):
            n = 20; S = [[(x, cos(b)*r+dy, sin(b)*r) for b in [TAU*j/n for j in range(n)]] for x, r, dy in ((-.42, .012, .045), (-.34, .04, .025), (-.2, .068, .004), (0, .075, 0), (.2, .073, 0), (.32, .055, -.008), (.385, .025, -.014), (.4, .004, -.016))]; g.loft([s[::-1] for s in S], "#ffffff:gloss", smooth) if 0 else g.loft([s for s in S], "#ffffff:gloss")
            for q in (-1, 1): g.hexa([(.12, -.03, q*.05), (-.06, -.03, q*.05), (-.17, .01, q*.42), (-.1, .01, q*.42), (.12, -.012, q*.05), (-.06, -.012, q*.05), (-.17, .02, q*.42), (-.1, .02, q*.42)], lit(ac, .1)+":gloss"); g.hexa([(-.3, .03, q*.02), (-.38, .03, q*.02), (-.42, .045, q*.16), (-.375, .045, q*.16), (-.3, .042, q*.02), (-.38, .042, q*.02), (-.42, .053, q*.16), (-.375, .053, q*.16)], lit(ac, .1)+":gloss"); g.rod((.08, -.05, q*.19), (-.03, -.05, q*.19), .028, "#dfe6ea", 14); g.rod((.082, -.05, q*.19), (.085, -.05, q*.19), .02, "#33475c", 12); [g.box(.2-i*.05, q*.0715, .022, .006, .022, .012, "#2f5f86", .002) for i in range(8)]
            g.ext([(-.26, .06), (-.42, .06), (-.46, .24), (-.39, .24)], -.008, .008, ac+":gloss", "xy", .003); g.box(.32, 0, .05, .07, .02, .022, GLASS, .004)
    def start(g):
        for x, z in ((-.56, -.56),): g.cyl(x, z, .014, .011, .5, 0, IV, 10); g.ball(x, z, .022, .51, GOLD, 1, 10); [g.box(x+.02+a*.045+.0225, z, .045, .006, .045, .32+b*.045, ["#1d3a46", "#ffffff"][(a+b) % 2], 0) for a in range(4) for b in range(4)]
    return dict(wheel=wheel, chest=chest, safe=safe, spa=spa, island=island, arena=arena, airport=airport, start=start)
POSE = dict(wheel=(1, 45), chest=(1.05, 25), safe=(1, 25))
spaM = lambda k, x, sw: T(.17, 0, 0) @ Matrix.Scale(.82, 4) if k == "no" and x > 0 and sw else Matrix.Identity(4)
def props(g, k):
    F = pieces(k); P = lambda n: proto((n, k), F[n])
    for i, n in ((12, "wheel"), (28, "wheel"), (20, "chest"), (30, "safe")): x, z, _ = bandC(i); g.put(P(n), x, z, .0, *POSE[n])
    for i in (4, 14, 18, 25):
        x, z, sw = bandC(i)
        with g.at(x, z, 0, swap=sw): g.inst.append((P("spa"), g.M @ spaM(k, x, sw)))
    c = BH-LDp/2
    for n, x, z in (("island", -c, c), ("arena", -c, -c), ("airport", c, -c), ("start", c, c)):
        with g.at(x, z): F[n](g)
m_ = (IN+Lw)/2
MINI = [(["#e5533d", "#ffcf3f", "#2f9fd8", "#ffffff", "#3fae6a", "#8d5bb0", "#ff8a3c"][i % 7], x, z, r) for i, (x, z, r) in enumerate(((1.3, m_-.13, 0), (-2.1, m_+.13, 180), (m_-.13, -1.5, -90), (m_+.13, 1.9, 90), (-m_+.13, .9, 90), (-1.2, -m_-.13, 0), (2.3, -m_+.13, 180), (cos(.35)*1.37, sin(.35)*1.37, 70), (cos(2.4)*1.37, sin(2.4)*1.37, -48), (1.72, 1.86, -45)))]
def town(k, live=False):
    t = TH[k]; g = G(); RD, KB, SW_ = "#77797a:rough", "#dfe6e6", "#b4c2c8:stone"; w = .3; R0, RP = 1.52, 1.22
    g.box(0, 0, 2*IN, 2*IN, .012, 0, RD, .004)
    for q in (-1, 1): g.box(0, q*(IN-.012), 2*IN, .03, .035, 0, KB, .006); g.box(q*(IN-.012), 0, .03, 2*IN, .035, 0, KB, .006)
    for i in range(16):
        o = -3.1+i*.414
        for q in (-1, 1): m = q*(IN+Lw)/2; g.box(o, m, .18, .02, .002, .012, "#ffffff", 0); g.box(m, o, .02, .18, .002, .012, "#ffffff", 0)
    P = wedge(R0, w); lawn = t["lawnBase"]+":mow"+t["lawnStripe"] if k != "no" else SN
    for a in range(4):
        with g.at(0, 0, 0, r=90*a): g.ext(P, 0, .05, KB, bev=.008, cap=SW_); 
        c, s = round(cos(-pi/2*a)), round(sin(-pi/2*a)); rt = lambda Q: [(x*c-z*s, x*s+z*c) for x, z in Q]; e = Lw-w
        for i in range(25): u = -e+.09+i*(2*e-.18)/24; g.box(*rt([(u, Lw-.10)])[0], *((.008, .16) if a % 2 == 0 else (.16, .008)), .0015, .05, "#98a8b0", 0)
        Q = wedge(R0+.15, w+.24, Lw-.19); g.ext(rt(Q), .045, .062, lawn, bev=.006); q1 = rt(wedge(R0+.17, w+.27, Lw-.21)); B_ = [Vector((p[0], .06, p[1])) for p in q1]; Ln = [(B_[0], B_[1])]
        for A_, C_ in Ln:
            for lo, hi in ((.04, .40), (.60, .96)): U_, W_ = A_.lerp(C_, lo), A_.lerp(C_, hi); [g.rod(U_+Vector((0, h_, 0)), W_+Vector((0, h_, 0)), .005, "#3a4450", 6) for h_ in (.035, .085)]; [g.cyl(*(lambda p: (p.x, p.z))(U_.lerp(W_, j/14)), .006 if j % 7 else .012, .005 if j % 7 else .011, .1 if j % 7 else .12, .06, "#3a4450", 8) for j in range(15)]
        with g.at(0, 0, 0, r=45+90*a):  # avenues: dashes and crossings
            [g.box(0, 1.85+i*.3, .02, .15, .002, .012, "#ffffff", 0) for i in range(6)]; [g.box(-.15+j*.06, z, .034, .13, .003, .012, "#ffffff", 0) for j in range(6) for z in (1.64, 3.95)]
    g.cyl(0, 0, RP, RP, .05, 0, KB, 96); g.cyl(0, 0, RP-.03, RP-.03, .012, .042, t["plazaFill"]+":stone", 96); n = 48
    for i in range(n): a, b = TAU*i/n, TAU*(i+1)/n; g.add([(cos(q)*r, .0555, sin(q)*r) for q, r in ((a, RP-.05), (b, RP-.05), (b, RP-.13), (a, RP-.13))], [[0, 1, 2, 3][::-1]], (t["plazaRing"] if i % 2 else lit(t["plazaRing"], .5)))
    with g.at(0, 0, .052, 1.02 if k not in ("ae",) else .98): getattr(heroes1 if k in ("th", "gr") else heroes2, nm(k))(g)
    pr = 2.24
    for i, (x, z) in enumerate(((0, pr), (-pr, 0), (0, -pr), (pr, 0))): g.put(park(k, i), x, z, .05, 1.0)
    T_ = [(a, b) for q in (-1, 1) for r in (-1, 1) for a, b in ((q*2.72, r*2.2), (q*2.2, r*2.72), (q*2.05, r*1.48), (q*1.48, r*2.05), (q*2.78, r*1.15), (q*1.15, r*2.78))]; R = random.Random(6)
    for i, (x, z) in enumerate(T_): g.put(plant(k, i), x, z, .05, R.uniform(.85, 1.05)*pk(k, i), i*47)
    for i, (x, z) in enumerate([(q*a, r*b) for q in (-1, 1) for r in (-1, 1) for a, b in ((2.5, 1.95), (1.95, 2.5), (2.86, 1.7), (1.7, 2.86), (1.05, 1.62), (1.62, 1.05), (2.86, .75), (.75, 2.86))]): g.put(shrub(k, i), x, z, .05, R.uniform(.75, 1.05), i*47)
    if k != "no": scatter(g, [(-2.9, -2.9), (2.9, -2.9), (2.9, 2.9), (-2.9, 2.9)], .062, 60, lambda i: tuft(t["trees"][i % 3], i), 9, (1, 1.6), lambda x, z: math.hypot(x, z) < 1.62 or abs(abs(x)-abs(z)) < .36 or min(math.hypot(x, z-pr), math.hypot(x+pr, z), math.hypot(x, z+pr), math.hypot(x-pr, z)) < .55)
    [g.put(lamp(), cos(a)*1.62, sin(a)*1.62, .045, 1.15) for a in [pi/8+pi/4*i for i in range(8)] if 1]; [g.put(lamp(), x, z, .045, 1.15) for q in (-1, 1) for x, z in ((q*2.94, 2.94*0+.45), (q*2.94, -.45), (.45, q*2.94), (-.45, q*2.94))]
    pl_ = random.Random(k)
    for i, (x, z) in enumerate([(cos(a)*1.17, sin(a)*1.17) for a in (.25, .55, 1.05, 1.35, 1.9, 5.9, 2.5, 5.2)]+[(-.9, 2.92), (.62, 2.93), (1.7, 2.92), (-1.9, 2.93), (2.92, .85), (2.93, -.7), (2.92, 1.75), (2.93, -1.8), (-2.92, .3), (.2, -2.92), (.5, 1.78), (-.62, 1.85), (1.8, .55), (1.86, -.6)]): g.put(person(pl_.randrange(28)), x+pl_.uniform(-.03, .03), z+pl_.uniform(-.03, .03), .05, 1.15, pl_.uniform(0, 90))
    bn = proto("bench", lambda q: (q.box(0, 0, .2, .07, .014, .045, "#a5653a:wood"), q.box(0, -.035, .2, .014, .05, .065, "#a5653a:wood"), [q.box(a, 0, .014, .07, .05, 0, "#3a4450") for a in (-.08, .08)])); [g.put(bn, x, z, .062, 1.15, r) for x, z, r in ((.85, 2.62, 0), (-.95, 2.6, 0), (2.62, -.9, 90), (2.6, .95, 90))]
    st_ = lambda c1: proto(("stall", c1), lambda q: (q.box(0, 0, .2, .12, .09, .02, c1), q.box(0, 0, .22, .14, .014, .11, "#fff6e6"), [q.cyl(a, b, .006, .006, .14, .12, "#fff6e6", 8) for a in (-.09, .09) for b in (-.05, .05)], [q.lathe(-.1+.04*i+.02, 0, [(.0, .3)], c1) if 0 else q.ext([(-.095, .25), (.095, .25), (.06, .285), (0, .3), (-.06, .285)], -.12+.04*i, -.08+.04*i, c1 if i % 2 else "#fff6e6", "zy", .003) for i in range(6)], [q.ball(-.06+.04*i, .02, .017, .13, ["#e2574c", "#f0b33a", "#7cb342", "#e07a9c"][i], .9, 10) for i in range(4)], [q.rod((a, .025, -.065), (a, .025, .065), .025, "#39424d", 14) for a in (-.06, .06)]))
    [g.put(st_(c1), x, z, .05, 1.25, r) for c1, x, z, r in ((t["accent"], -.35, 2.9, 0), ("#e2574c", 2.9, .25, 90))]
    if live: return g  # the game moves the cars and builds the lots
    for c, x, z, r in MINI: car(g, x, z, .012, c, 1.0, r)
    for i, r in TILE.items():
        x, z, sw = bandC(int(i)); c = t["region"][r]; i = int(i)
        with g.at(x, z, 0, swap=sw):
            if i in (3, 5, 11, 15, 19, 23, 27, 31): g.inst.append((hotel(k, c), g.M.copy()))
            else: [g.inst.append((house(k, c, i+int(o > 0)), g.M @ T(o, 0, 0))) for o in ((.02, .34) if i == 7 else (-.33, 0, .33))]
    props(g, k); return g
if __name__ == "__main__":
    k, layer, out, px, spp = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); reset(); t0 = time.time(); full = 18.6626
    if layer in ("surround", "all"): __import__("city").city(k).build("s")
    if layer in ("town", "all"): town(k).build("t")
    if layer == "all": b = G(); b.box(0, 0, 10.1, 10.1, .008, -.008, "#fdfaf3", .003); b.build("b")
    if layer == "hero": g = G(); getattr(heroes1 if k in ("th", "gr") else heroes2, nm(k))(g); g.build("h"); catcher(-.002, 6); setup(px, px, 0, *((.92, 4.15) if k in ("ae", "tr") else (.62, 3.5)), spp, True)
    elif layer == "kit":
        g = G(); r = TH[k]["region"]
        for i, (hot, q) in enumerate(((0, "B"), (0, "F"), (1, "A"), (0, "C"), (1, "H"), (0, "D"))): o = (i-2.5)*.88; g.inst.append((hotel(k, r[q]) if hot else house(k, r[q], i), T(o*.7071, 0, -o*.7071)))
        g.build("k"); catcher(-.002, 6); setup(px, round(px*208/592), 0, .34, 5.35, spp, True)
    elif layer == "town": catcher(-.002, BH); setup(px, round(px*1020/1520), 0, -2/102.88, full*1520/1920, spp, True)
    else: setup(px, round(px*9/16), 0, 8/102.88, full, spp)
    bpy.context.scene.cycles.time_limit = float(sys.argv[6]) if len(sys.argv) > 6 else 0; print("BUILD", k, layer, round(time.time()-t0, 1)); t0 = time.time(); render(out); print("DONE", k, layer, round(time.time()-t0, 1))
