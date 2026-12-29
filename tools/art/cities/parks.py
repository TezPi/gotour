from kit import *
IV, GL = "#fffaf0", "#3f7fae:glass"
def pad(g, r, c="#efe4cc:stone", h=.03): g.cyl(0, 0, r, r, h, 0, c, 48); g.ring(0, 0, r*.9, r*.94, h, dim(c, .15), .003)
def pond(g, r, c="#24a9d4:pool", rim="#efe6d6:stone"): g.ring(0, 0, r, r+.045, 0, rim, .045); g.disc(0, 0, r+.01, .026, c)
def hull(g, L, W, H, c, up=.12, y=0, deck="#c99a6a:wood", n=14, band=None):
    """boat along x; W beam, sheer rising to the ends"""
    S = []
    for i in range(n+1):
        t = i/n*2-1; w = W/2*(1-abs(t)**2.6)**.8+.003; s = up*abs(t)**2.4; x = L/2*t
        S.append([(x, y+H+s, -w), (x, y+H*.45+s*.9, -w*.86), (x, y+s*.8, -w*.35), (x, y+s*.8, w*.35), (x, y+H*.45+s*.9, w*.86), (x, y+H+s, w)])
    V = [p for q in S for p in q]; F = [[i*6+j, i*6+j+1, (i+1)*6+j+1, (i+1)*6+j] for i in range(n) for j in range(5)]; g.add(V, F, c, False)
    D = [(q[0][0], q[0][1]-H*.22, q[0][2]*.93) for q in S]+[(q[5][0], q[5][1]-H*.22, q[5][2]*.93) for q in S]; m = n+1; g.add(D, [[i, i+1, m+i+1, m+i] for i in range(n)], deck)
    for q in (0, 5): g.tube([s[q] for s in S], .009, band or lit(c, .25), 6)
    if band: 
        for q in (1, 4): g.tube([s[q] for s in S], .006, band, 5)
def sail(g, x, z, y, w, h, c, c2, n=6, bulge=.09, r=0):
    with g.at(x, z, y, r=r):
        for i in range(n):
            V = []; 
            for a in (i/n, (i+1)/n):
                for k in range(9): t = k/8; V.append((bulge*sin(pi*t)**.8*(.45+.55*sin(pi*a)), h*t, w*(a-.5)*(1-.08*sin(pi*t))))
            g.add(V, [[k, k+1, 10+k, 9+k] for k in range(8)], c if i % 2 == 0 else c2, True)
def canopy(g, pts, c): g.add(pts, [list(range(len(pts)))], c)
GAME = False  # game.py: gaps a pixel wide must not glitter
class P:
    # ---------------- Thailand
    def th0(g):
        pad(g, .42); 
        for i, (r, h, c) in enumerate(((.34, .05, "#f0b83a:gold"), (.30, .05, "#e0a02c:gold"), (.26, .05, "#f0b83a:gold"))): g.ext(poly2(8, r, pi/8), .03+i*.05, .08+i*.05, c, bev=.01)
        g.lathe(0, 0, [(.24, .18), (.25, .22), (.235, .30), (.2, .40), (.13, .50), (.1, .53)], "#f5c044:gold", 48); g.box(0, 0, .15, .15, .05, .52, "#e0a02c:gold", .006)
        for i in range(8): g.lathe(0, 0, [(.075-.008*i, .575+i*.038), (.085-.009*i, .59+i*.038), (.07-.008*i, .61+i*.038)], "#f5c044:gold", 24, close=False)
        g.lathe(0, 0, [(.022, .87), (.014, 1.0), (.0008, 1.16)], "#f5c044:gold", 12, close=False); g.lathe(0, 0, [(.03, 1.0), (.004, 1.03)], GOLD, 10, close=False)
        for a in range(4):
            with g.at(0, 0, r=45*2*a+45): g.lathe(0, .34, [(.05, .03), (.055, .08), (.035, .14), (.012, .2), (.0008, .3)], "#f5c044:gold", 16, close=False)
        for a in range(2):
            with g.at(0, 0, r=90*a): g.box(0, .24, .12, .1, .15, .1, "#e0a02c:gold"); g.opening("z", .29, 0, .1, .055, .1, "#8f2f25", GOLD, 2, t=.008, sill=False, mull=False); g.roof(0, .24, .17, .15, .1, .25, "#f5c044:gold", "z", wall=GOLD, sag=.06, rib=.03, row=.035, amp=.003, th=.008)
    def th1(g):
        R, D = "#cf3526:gloss", "#a5281d:gloss"; g.box(0, 0, .74, .4, .05, 0, "#efe2c6:stone"); g.box(0, 0, .66, .33, .04, .05, IV)
        for q in (-1, 1):
            x = q*.22; g.tube([(x*1.0, .09, 0), (x*.92, .95, 0)], .032, R, 14, r1=.026); [g.tube([(x*1.06, .09, z), (x*.95, .55, z*.3)], .018, R, 10, r1=.014) for z in (-.12, .12)]
            g.box(x, 0, .09, .09, .04, .09, IV); g.ball(x*.92, 0, .036, .96, GOLD, 1.3)
        for y, w in ((.93, .56), (1.0, .66)): g.box(0, 0, w, .05, .035, y, R)
        g.ext([(-.36, 1.035), (.36, 1.035), (.42, 1.13), (.30, 1.08), (.1, 1.09), (.0, 1.16), (-.1, 1.09), (-.30, 1.08), (-.42, 1.13)], -.018, .018, D, "xy", .006); [g.box(-.24+i*.08, .026, .04, .012, .028, 1.045, GOLD, .003) for i in range(7)]; [g.rod((q*.09, .94, 0), (q*.09, .3, 0), .004, "#6b4a30", 5) for q in (-1, 1)]; g.box(0, 0, .24, .09, .02, .285, "#8a5a36:wood")
        for i in range(12): g.cyl(-.3+i*.0545, .175, .008, .008, .05, .05, IV, 6)
    def th2(g):
        pond(g, .56); 
        def lb(x, z, r, c, cc):
            with g.at(x, z, .015, r=r):
                hull(g, .56, .15, .05, "#8a4f2b:wood", .11, band="#c98f4a:wood"); [g.rod((a, .04, b), (a, .17, b), .004, "#7a4f33", 5) for a in (-.09, .09) for b in (-.05, .05)]
                g.slope((-.13, .165, .085), (.13, .165, .085), (.13, .2, 0), (-.13, .2, 0), c, rib=.04, row=.3, amp=.004, th=.004); g.slope((.13, .165, -.085), (-.13, .165, -.085), (-.13, .2, 0), (.13, .2, 0), c, rib=.04, row=.3, amp=.004, th=.004)
                R = random.Random(int(r)); [g.ball(.12+R.random()*.1, R.uniform(-.035, .035), .017, .06, R.choice(cc), .9, 8) for _ in range(12)]; [g.ball(-.13-R.random()*.09, R.uniform(-.03, .03), .016, .06, R.choice(cc), .9, 8) for _ in range(9)]
                g.lathe(-.0, 0, [(.028, .04), (.024, .09), (.012, .1)], "#2f6fc0", 12); g.ball(0, 0, .015, .115, "#f0c49a", 1.1, 10); g.lathe(0, 0, [(.045, .118), (.002, .145)], "#e9c77a", 16, close=False)
        lb(-.14, .12, 18, "#e0479c", ["#ffb02e", "#e0394f", "#7cbf4a"]); lb(.2, -.06, -30, "#2f9d93", ["#ffd84d", "#f08a3a", "#e0394f"]); lb(-.12, -.3, 5, "#f0a92e", ["#7cbf4a", "#e0589c", "#fffaf0"])
        for i in range(7): a = i*.9; x, z = cos(a)*.44, sin(a)*.44; g.cyl(x, z, .035, .035, .006, .026, "#4f9f4a:leaf", 12); g.lathe(x, z, [(.006, .03), (.02, .05), (.0008, .062)], ["#f58fb0", "#fffaf0"][i % 2], 8, (4, .3), close=False)
    def th3(g):
        W, W2 = "#f7f4f0", "#e3dcd8"; pad(g, .42); g.cyl(0, 0, .3, .28, .06, .03, "#e9dcc2:stone", 40); g.cyl(0, 0, .285, .285, .012, .085, GOLD, 40)
        with g.at(0, 0, .095, r=-25):
            S = []; 
            for i in range(13): t = i/12*2-1; k = (1-abs(t)**2.8)**.5; S.append([(.24*t, .30+cos(b)*.165*k+.01*(1-t*t), sin(b)*.135*k) for b in [TAU*j/24 for j in range(24)]])
            g.loft([s[::-1] for s in S], W)
            for x in (-.13, .13):
                for z in (-.075, .075): g.lathe(x, z, [(.062, 0), (.058, .03), (.052, .1), (.062, .26)], W, 20); [g.ball(x+.05*cos(a), z+.05*sin(a), .013, .013, W2, .8, 6) for a in (-.6, 0, .6)]
            g.ball(.26, 0, .115, .40, W, 1.08, 24); g.ball(.245, 0, .09, .47, W, .8, 20)
            for q in (-1, 1): E = [(.2, .47, q*.09), (.16, .50, q*.17), (.12, .43, q*.215), (.13, .33, q*.2), (.18, .28, q*.15), (.21, .33, q*.10)]; g.add(E+[(p[0]+.016, p[1], p[2]) for p in E], [[0, 1, 2, 3, 4, 5], [11, 10, 9, 8, 7, 6]]+[[i, (i+1) % 6, 6+(i+1) % 6, 6+i] for i in range(6)], W); g.tube([(.33, .34, q*.05), (.41, .32, q*.065), (.47, .36, q*.06)], .013, "#fff6da", 8, r1=.004); g.ball(.345, q*.065, .011, .43, "#2b2430", 1, 8)
            g.tube([(.35, .38, 0), (.415, .30, 0), (.43, .20, 0), (.45, .12, 0), (.50, .10, 0), (.525, .145, 0)], .042, W, 14, r1=.018); g.tube([(-.24, .36, 0), (-.28, .28, 0), (-.27, .18, 0)], .009, W, 7); g.ball(-.27, 0, .015, .17, W2, 1.2, 8)
            g.ext([(-.13, .0), (.12, .0), (.12, .02), (-.13, .02)], -.1, .1, "#d9304f", "xy") if 0 else None
            for j, (rr, c) in enumerate(((1.035, "#c92f4a"), (1.05, GOLD))): 
                V = []; F = []; a0 = (-1.05, -1.12)[j]
                for i in range(9): t = -.5+i/8 if j == 0 else -.5+i/8; k = (1-abs(t)**2.8)**.5; V += [(.24*t*1.0, .30+cos(b)*.165*k*rr+.01, sin(b)*.135*k*rr) for b in [(-1.5+3.0*m/14) for m in range(15)]]
                if j == 0: g.add(V, [[i*15+m, i*15+m+1, (i+1)*15+m+1, (i+1)*15+m] for i in range(8) for m in range(14)], c, True)
            for t in (-.52, .52): k = (1-abs(t)**2.8)**.5; g.tube([(.24*t, .31+cos(b)*.165*k*1.05, sin(b)*.135*k*1.05) for b in [(-1.5+3.0*m/14) for m in range(15)]], .009, GOLD, 6)
            g.box(0, 0, .15, .13, .03, .475, "#8f2f25"); [g.cyl(x, z, .007, .007, .12, .5, GOLD, 6) for x in (-.055, .055) for z in (-.045, .045)]; g.pyr(0, 0, .19, .17, .09, .62, "#c92f4a:gloss", sag=.08, rib=.03, row=.04, amp=.003, trim=GOLD); g.finial(0, 0, .70, .09); g.box(.33, 0, .02, .09, .09, .44, GOLD, .006)
    # ---------------- Singapore
    def sg0(g):
        pad(g, .5, "#cfd8c8:stone")
        for x, z, h, r in ((-.12, .06, 1.0, .25), (.24, -.1, .78, .2), (.14, .27, .6, .16)):
            g.lathe(x, z, [(.075, .03), (.055, h*.35), (.045, h*.7), (.05, h*.8)], "#7a4a9a", 20); 
            for i in range(16):
                a = TAU*i/16; d = (cos(a), sin(a)); g.tube([(x+d[0]*q*r, .03+h*y, z+d[1]*q*r) for q, y in ((.42, 0), (.3, .3), (.27, .6), (.42, .8), (.72, .93), (1.0, 1.0))], .007, "#b95fd0" if i % 2 else "#d98be0", 6); g.tube([(x+d[0]*q*r, .03+h*y, z+d[1]*q*r) for q, y in ((.7, .925), (1.0, 1.0))], .009, "#e6a8ef", 5)
            for rr, yy in ((.62, .885), (.82, .955), (1.0, 1.0)): g.tube([(x+cos(TAU*k/32)*rr*r, .03+h*yy, z+sin(TAU*k/32)*rr*r) for k in range(32)], .007, "#d98be0", 6, closed=True)
            [g.ball(x+cos(k*1.7)*.05, z+sin(k*1.7)*.05, .028, .08+h*.045*k, ["#4aa354:leaf", "#6abf5a:leaf", "#e0589c:leaf"][k % 3], .9, 8) for k in range(14)]; g.cyl(x, z, r*.42, r*.46, .02, .03+h*.8, "#8a5fae", 24); g.put(bush("#58ab50", "#ffcf5c"), x, z, .04+h*.8, .8)
        g.tube([(-.12+(.36)*t, .53, .06-.16*t+.09*sin(pi*t)) for t in [k/12 for k in range(13)]], .011, "#f2b632", 6); [g.put(bush("#4f9f4a", ["#e0589c", None, "#ffffff"][i % 3], i), cos(i*.8)*.42, sin(i*.8)*.42, .03, .7) for i in range(8)]
    def sg1(g):
        pond(g, .52); g.cyl(0, 0, .16, .13, .1, .02, IV, 32)
        for i in range(10):
            a = TAU*i/10; L = .34+.12*(.5+.5*cos(a-2.2)); H = .34+.22*(.5+.5*cos(a-2.2)); d = Vector((cos(a), 0, sin(a))); s = Vector((-sin(a), 0, cos(a))); secs = []
            for k in range(11):
                t = k/10; c = d*(.10+L*t**1.0)+Vector((0, .1+H*t**2.1, 0)); w = .095*sin(pi*(.16+.74*t))**.8; th = .035*(1-.5*t); n = Vector((-d.x*.6*t, 1-.5*t, -d.z*.6*t)).normalized()
                secs.append([c+s*w*cos(b)+n*th*(sin(b) if sin(b) < 0 else sin(b)*.35) for b in [TAU*m/14 for m in range(14)]])
            g.loft(secs, "#fdfcf8"); e = secs[-1]; ce = sum(e, Vector())/14; g.add([ce+(p-ce)*.7+Vector((0, .004, 0)) for p in e], [list(range(14))[::-1]], GL)
        g.disc(0, 0, .12, .125, "#24a9d4:pool"); [g.put(proto("lily", lambda q: (q.cyl(0, 0, .04, .04, .006, 0, "#4f9f4a:leaf", 14), q.lathe(0, 0, [(.008, .005), (.028, .03), (.0008, .05)], "#f58fb0", 10, (5, .3), close=False))), cos(i*1.05)*.46, sin(i*1.05)*.46, .026) for i in range(6)]
    def sg2(g):
        g.box(0, 0, .5, .3, .05, 0, "#dfe4e6:stone"); g.box(0, 0, .4, .2, .1, .05, "#e9eef0"); g.wins(0, 0, .4, .2, .06, .08, 6, 3, 1, GL, IV, 0, fill=.7, hf=.7, base=.1, sill=False); cy, R0 = .66, .44
        for z in (-.045, .045):
            g.tube([(cos(TAU*k/64)*R0, cy+sin(TAU*k/64)*R0, z) for k in range(64)], .014, "#d8303f", 8, closed=True); g.tube([(cos(TAU*k/48)*R0*.86, cy+sin(TAU*k/48)*R0*.86, z) for k in range(48)], .007, IV, 6, closed=True)
            [g.rod((0, cy, z*.6), (cos(TAU*k/28)*R0*.86, cy+sin(TAU*k/28)*R0*.86, z), .003, "#f5f7f8", 4) for k in range(28)]
            for q in (-1, 1): g.tube([(q*.24, .1, z*3), (q*.02, cy, z*1.4)], .02, IV, 10, r1=.014)
        [g.rod((cos(TAU*k/28)*R0, cy+sin(TAU*k/28)*R0, -.045), (cos(TAU*k/28)*R0, cy+sin(TAU*k/28)*R0, .045), .005, IV, 5) for k in range(28)]; g.rod((0, cy, -.1), (0, cy, .1), .035, "#d8303f", 16)
        for k in range(16): a = TAU*k/16; x, y = cos(a)*(R0+.045), cy+sin(a)*(R0+.045); g.box(x, 0, .055, .11, .045, y-.022, ["#ffcf5c", "#fffaf0", "#3f9fd8", "#d8303f"][k % 4], .014); g.box(x, .056, .04, .004, .022, y-.006, GL, 0)
    def sg3(g):
        pad(g, .5, "#e3ddd2:stone")
        for x, z, a, b, h in ((-.13, -.1, .27, .22, .3), (.14, .16, .24, .2, .27)):
            g.lathe(x, z, [(a*1.04, .03), (a*1.04, .07), (a*.98, .08)], IV, 40); g.dome(x, z, a*.97, .07, "#3f7fae:glass", h/a, None, 40)
            for j in range(9):
                v = pi/2*(j+.35)/9; rr, yy = a*cos(v), .07+h*sin(v); m = max(6, int(34*cos(v)))
                for i in range(m):
                    u = TAU*(i+.5*(j % 2))/m; d = Vector((cos(u)*cos(v), sin(v), sin(u)*cos(v))); p = Vector((x+cos(u)*rr, yy, z+sin(u)*rr)); s = Vector((-sin(u), 0, cos(u))); t = d.cross(s).normalized(); t = t if t.y > 0 else -t; w = pi*rr/m*.92; ht = a*.085
                    g.add([p-s*w-t*ht*.6, p+s*w-t*ht*.6, p+t*ht, p+d*.05-t*ht*.35], [[0, 3, 2], [3, 1, 2], [0, 1, 3]], ["#d9b05a:metal", "#c99c45:metal"][(i+j) % 2])
        [g.put(palm("#4a9f48", i), cos(i*1.57+.8)*.43, sin(i*1.57+.8)*.43, .03, .45) for i in range(4)]
    # ---------------- India
    def in0(g):
        S, S2 = "#e3b27a:stone", "#f0cb98:stone"; g.box(0, 0, .74, .46, .04, 0, "#d9a06a:stone"); g.box(0, 0, .66, .38, .03, .04, S2)
        for q in (-1, 1): g.box(q*.215, 0, .15, .28, .52, .07, S); g.opening("z", .14, q*.215, .1, .07, .2, "#8a5a3f", S2, 2, t=.01, sill=False, mull=False); g.opening("z", .14, q*.215, .37, .07, .15, "#8a5a3f", S2, 2, t=.01, sill=False, mull=False)
        P = [(-.14, .59), (.14, .59)]; ar = [(.14*cos(pi*i/16), .37+.16*sin(pi*i/16)) for i in range(17)]; g.ext([(.142, .6), (-.142, .6)]+[(x, y) for x, y in ar[::-1]], -.13, .13, S, "xy", 0); g.tube([(.142, .07, .14)]+[(x*1.0, y, .14) for x, y in ar]+[(-.142, .07, .14)], .012, S2, 6)
        g.opening("x", .29, 0, .1, .11, .3, "#8a5a3f", S2, 2, t=.012, sill=False, mull=False); g.box(0, 0, .62, .32, .025, .59, S2); g.box(0, 0, .58, .28, .1, .615, S); [g.box(-.25+i*.0555, .142, .03, .008, .06, .635, S2, .002) for i in range(10)]; [g.box(.292, -.11+i*.055, .008, .03, .06, .635, S2, .002) for i in range(5)]; g.box(0, 0, .62, .32, .025, .715, S2); g.box(0, 0, .5, .2, .03, .74, S)
        for x in (-.25, .25):
            for z in (-.1, .1): g.cyl(x, z, .035, .03, .1, .74, S, 14); g.onion(x, z, .04, .84, S2, 1.8, n=16)
        [g.box(q*.33, .24, .02, .02, .06, .0, IV) for q in (-1, 1)]
    def in1(g):
        c, w = "#e0806a:stone", "#fff1e0"; g.box(0, 0, .82, .34, .05, 0, "#c96a55:stone")
        for r, (n, h, y) in enumerate(((7, .22, .05), (7, .2, .27), (5, .19, .47), (3, .18, .66), (1, .17, .84))):
            W = n*.108; g.box(0, -.03, W+.01, .2, h, y, c)
            for i in range(n):
                x = (i-(n-1)/2)*.108
                with g.at(x, .07, y): g.ext([(-.048, 0), (-.034, .045), (.034, .045), (.048, 0)], .02, h-.035, lit(c, .1), bev=.003); [g.opening("z", .045, o, .045, .018, h*.45, "#8a4038", w, 1, t=.004, sill=False, mull=False, dep=.004) for o in (-.018, .018)]; g.box(0, .02, .105, .06, .008, .03, w, .002); g.box(0, .02, .105, .06, .008, h-.045, w, .002); g.dome(0, .012, .045, h-.037, w, .85, (8, .1), 16)
            for i in range(3 if n > 3 else 1): g.opening("x", W/2+.005, -.03+(i-1)*.055 if n > 3 else -.03, y+.05, .03, h*.42, "#8a4038", w, 1, t=.005, sill=False, mull=False)
        for x, yy in ((-.37, .49), (.37, .49), (-.26, .68), (.26, .68), (0, 1.02)): g.finial(x, .06, yy, .08)
    def in2(g):
        pond(g, .52); g.cyl(0, 0, .36, .36, .05, .02, "#f3eee6:stone", 45)
        for ring_, (m, L, H, o, lean) in enumerate(((9, .36, .22, 0, 1.0), (9, .26, .42, .35, .62), (9, .17, .56, 0, .28))):
            for i in range(m):
                a = TAU*i/m+o; d = Vector((cos(a), 0, sin(a))); s = Vector((-sin(a), 0, cos(a))); secs = []
                for k in range(9):
                    t = k/8; c0 = d*(.10+L*lean*(t**.8)*(1-.18*t*t))+Vector((0, .06+H*t**1.15, 0)); w = (.115-.02*ring_)*sin(pi*(.24+.75*t))**.9+.002; n = (d+Vector((0, .5, 0))).normalized()
                    secs.append([c0+s*w*x+n*(.05*(1-x*x)*(1-t*.6)+q) for x, q in ((-1, 0), (-.5, 0), (0, 0), (.5, 0), (1, 0), (.5, -.012), (0, -.012), (-.5, -.012))])
                g.loft(secs, "#fffdf9" if ring_ != 1 else "#f8f3ec")
        [g.put(proto("lily", lambda q: (q.cyl(0, 0, .04, .04, .006, 0, "#4f9f4a:leaf", 14), q.lathe(0, 0, [(.008, .005), (.028, .03), (.0008, .05)], "#f58fb0", 10, (5, .3), close=False))), cos(i*1.05+.4)*.46, sin(i*1.05+.4)*.46, .026) for i in range(6)]
    def in3(g):
        S = "#e6b27c:stone"; g.ext([(-.5, -.3), (.5, -.3), (.5, .46), (-.5, .46)], 0, .02, "#d9a06a:stone"); g.box(0, .3, .94, .3, .012, .02, "#2f9fb8:pool")
        for i in range(6): g.box(0, -.28+.0+(.40-i*.066)/2, .96-.0*i, .40-i*.066, .045, .02+i*.045, "#f0c490:stone" if i % 2 else S, .005)
        g.box(0, -.33, .96, .12, .32, 0, S)
        for x, c in ((-.36, "#e07a2c:gloss"), (0, "#d9548f:gloss"), (.36, "#e07a2c:gloss")):
            with g.at(x, -.3, .3): g.cyl(0, 0, .085, .085, .02, 0, IV, 20); [g.cyl(cos(i*pi/3)*.065, sin(i*pi/3)*.065, .01, .009, .13, .02, IV, 8) for i in range(6)]; g.lathe(0, 0, [(.07, .15), (.1, .155), (.075, .17)], IV, 20); g.onion(0, 0, .078, .17, c, 1.7, (14, .08), 28)
        with g.at(-.12, .33, .02, r=12): hull(g, .42, .13, .045, "#2f7fc0:wood", .07, band="#ffcf3f"); [g.rod((a, .03, b), (a, .12, b), .004, "#7a4f33", 5) for a in (-.07, .07) for b in (-.04, .04)]; g.box(0, 0, .18, .11, .01, .12, "#e8503f", .003)
        for i, (x, z) in enumerate(((.28, .2), (.36, .3), (.2, .38), (-.4, .24))): g.lathe(x, z, [(.006, .03), (.022, .045), (.004, .05)], "#ff9a2e", 10, (5, .2), close=False); g.ball(x, z, .006, .055, "#fff1a8:glow", 1.5, 6)
        [g.cone(x, .02, .055, .03, .32, "#f3d07a", 14) or g.cyl(x, .02, .004, .004, .2, .12, "#7a4f33", 6) for x in (-.2, .2)]
    # ---------------- Australia
    def au0(g):
        g.cyl(0, 0, .56, .56, .02, 0, "#e09a5c:rough", 48); V = []; F = []; n, m = 72, 14
        for j in range(m+1):
            t = j/m; q = (1-t**3.2)**.42 if t < 1 else 0
            for i in range(n):
                a = TAU*i/n; k = 1+.05*sin(a*3+1)+.03*noise.noise((cos(a)*4, 0, sin(a)*4)); gr = 1-.035*(abs(sin(a*17))**.6)*(1-t)*(t < .95); y = .02+.36*(t**.8)*(1+.12*cos(a*2+.6)*(1-t)); V.append((cos(a)*.46*k*q*gr, y, sin(a)*.29*k*q*gr))
        for j in range(m): F += [[j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i][::-1] for i in range(n)]
        g.add(V, F, "#c8502c:rough", True); [g.put(tuft("#c2b04a", i), cos(i*.83)*.5, sin(i*.83)*.42, .02, 1.5) for i in range(16)]; [g.put(rock("#c8603a", i), cos(i*2.1+.4)*.49, sin(i*2.1+.4)*.44, .02, .45) for i in range(5)]; [g.put(tree("#8fa64a", i), x, z, .02, .42) for i, (x, z) in enumerate(((-.43, .3), (.45, .24)))]
        # kangaroo sign
        with g.at(.3, .42, .02, r=20): g.cyl(0, 0, .007, .007, .13, 0, "#7a5236", 6); g.M = g.M @ T(0, .15, .01) @ RZ(45); g.box(0, 0, .075, .008, .075, -.037, "#ffc21f", .004)
    def au1(g):
        g.cyl(0, 0, .5, .5, .02, 0, "#e09a5c:rough", 48); L = lambda q, t: (q[0]*.15*(1-.82*t), .02+.86*t, q[1]*.15*(1-.82*t)); C = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; ST = "#c9d2d8:metal"
        for q in C: g.tube([L(q, 0), L(q, 1)], .010, ST, 6)
        for k in range(5):
            for i in range(4): a, b = C[i], C[(i+1) % 4]; t, u = k/5, (k+1)/5; g.rod(L(a, t), L(b, u), .005, ST, 4); g.rod(L(b, t), L(a, u), .005, ST, 4); g.rod(L(a, u), L(b, u), .006, ST, 4)
        with g.at(0, 0, .9, r=30):
            g.rod((0, 0, -.03), (0, 0, .07), .02, "#8a96a3", 12); 
            for i in range(18): a = TAU*i/18; s = .055; u = Vector((cos(a), sin(a), 0)); v = Vector((-sin(a), cos(a), 0)); z0 = Vector((0, 0, .06)); g.add([z0+u*.06-v*.012, z0+u*.06+v*.012+Vector((0, 0, .01)), z0+u*.25+v*.038+Vector((0, 0, .02)), z0+u*.25-v*.038], [[0, 1, 2, 3]], ["#e5533d", "#f6f7f8"][i % 2])
            for r in (.12, .2): g.tube([(cos(TAU*k/36)*r, sin(TAU*k/36)*r, .07) for k in range(36)], .005, "#8a96a3", 5, closed=True)
            g.rod((0, 0, -.03), (0, 0, -.24), .008, "#8a96a3", 6); g.add([(0, -.05, -.18), (0, .05, -.18), (0, .1, -.36), (0, -.1, -.36)], [[0, 1, 2, 3]], "#e5533d")
        with g.at(-.29, .12, .02): g.lathe(0, 0, [(.14, 0), (.14, .22)], "#b9c6cf:metal", 40, (40, .02)); [g.ring(0, 0, .138, .146, y, "#8fa0ac", .008, 40) for y in (.05, .12, .19)]; g.lathe(0, 0, [(.155, .22), (.002, .29)], "#d3dde3:metal", 40, close=False)
        g.box(.27, .24, .2, .09, .05, .02, "#8a5a36:wood"); g.box(.27, .24, .17, .06, .012, .064, "#2fa8d8:pool", .002); [g.put(tuft("#c2b04a", i), cos(i*1.1)*.42, sin(i*1.1)*.42, .02, 1.3) for i in range(9)]; g.put(tree("#8fa64a", 1), .3, -.25, .02, .62)
    def au2(g):
        pond(g, .54, "#19b7d6:pool"); R = random.Random(5); cs = ["#ff6f91", "#ff9a3c", "#b56fe0", "#ffd84d", "#ff5f6d", "#4fd0b0"]
        for i in range(17):
            a = R.random()*TAU; r = R.uniform(.05, .43); x, z = cos(a)*r, sin(a)*r; c = cs[i % 6]; k = i % 4
            if k == 0: [g.tube([(x, .02, z), (x+cos(q)*.03, .08, z+sin(q)*.03), (x+cos(q)*.06, .15+.02*(int(q*3) % 2), z+sin(q)*.06)], .012, c, 7, r1=.007) for q in [TAU*m/6 for m in range(6)]]
            elif k == 1: g.lathe(x, z, [(.07, .02), (.075, .05), (.06, .085), (.03, .1), (.001, .104)], c, 28, (26, .08), close=False)
            elif k == 2: [g.lathe(x+cos(q)*.03, z+sin(q)*.03, [(.016, .02), (.02, .09+.03*(m % 2)), (.012, .095+.03*(m % 2)), (.008, .06)], c, 12, close=False) for m, q in enumerate([TAU*m/5 for m in range(5)])]
            else: V = [(x, .02, z)]+[(x+cos(b)*.085*q2, .05+sin(b)*.09+.03, z+.4*cos(b)*.085) for b, q2 in [(pi*m/10, 1+.1*(m % 2)) for m in range(11)]]; g.add(V, [[0, m, m+1] for m in range(1, 11)], c)
        for i, c in enumerate(("#ffb02e", "#fffaf0", "#ff5f3c", "#2f6fe0")):
            with g.at(cos(i*1.6+.3)*.3, sin(i*1.6+.3)*.3, .14, r=i*77): g.ball(0, 0, .03, 0, c, .8, 12); g.box(0, 0, .012, .056, .034, -.016, IV if c != "#fffaf0" else "#ff7a2c", .004); g.add([(-.02, 0, 0), (-.06, .028, 0), (-.06, -.028, 0)], [[0, 1, 2]], c); g.ball(.02, .02, .006, .006, "#22252e", 1, 6)
        with g.at(-.2, .3, .05, r=40): g.dome(0, 0, .06, 0, "#5f9f5a", .6, (8, .06), 20); g.ball(.07, 0, .022, .015, "#8fbf6a", 1, 10); [g.tube([(q*.03, .005, p*.04), (q*.05, 0, p*.09)], .012, "#8fbf6a", 6, r1=.004) for q in (-1, 1) for p in (-1, 1)]
    def au3(g):
        [g.put(rock("#c9a58a", i), cos(i*.9)*.3, sin(i*.9)*.3, 0, 1.2) for i in range(7)]; g.cyl(0, 0, .34, .3, .08, 0, "#d9b48f:stone", 40); g.box(-.21, .06, .2, .18, .14, .08, IV); g.roof(-.21, .06, .25, .23, .1, .22, "#d8432f:gloss", "x", wall=IV, rib=.03, row=.04, amp=.005, th=.01); g.opening("z", .15, -.25, .08, .045, .09, "#2f6f96:wood", "#d8432f", 0, t=.006, sill=False); g.opening("z", .15, -.17, .13, .04, .045, GL, "#d8432f", 0, t=.006)
        rr = lambda t: .125-.05*t
        for i in range(6): g.lathe(.06, -.02, [(rr(i/6), .08+i*.12), (rr((i+1)/6), .2+i*.12)], ["#fffdf6", "#d8432f"][i % 2], 40, close=False)
        with g.at(.06, -.02): g.ringwin(0, 0, .108, .28, 3, .03, .05, GL, IV, 1, 20); g.ringwin(0, 0, .091, .55, 3, .028, .045, GL, IV, 1, 60); g.lathe(0, 0, [(.075, .8), (.115, .815), (.115, .835)], "#33475c", 32); g.tube([(cos(TAU*k/24)*.108, .87, sin(TAU*k/24)*.108) for k in range(24)], .004, "#33475c", 5, closed=True); [g.cyl(cos(TAU*k/12)*.108, sin(TAU*k/12)*.108, .003, .003, .04, .835, "#33475c", 5) for k in range(12)]; g.cyl(0, 0, .058, .058, .085, .835, "#ffe28a:glow", 20); [g.box(cos(TAU*k/8)*.06, sin(TAU*k/8)*.06, .007, .007, .085, .835, "#33475c", .001) for k in range(8)]; g.dome(0, 0, .072, .92, "#d8432f:gloss", .8, None, 28); g.finial(0, 0, .97, .08)
    # ---------------- UAE
    def ae0(g):
        M, Go = "#fffdf8", GOLD; g.box(0, 0, .9, .72, .03, 0, "#efe4cc:stone"); g.box(0, .27, .3, .12, .012, .028, "#24b4d8:pool"); g.box(0, -.04, .62, .42, .2, .03, M); g.wins(0, -.04, .62, .42, .03, .19, 7, 5, 1, "#8fb7c9:glass", M, 2, fill=.5, hf=.8, base=.02, sill=False, mull=False); g.crenel(0, -.04, .62, .42, .23, M, 15, .025, .015)
        g.box(0, .19, .2, .06, .26, .03, M); g.opening("z", .22, 0, .03, .11, .2, "#4f8fae:glass", Go, 2, t=.01, sill=False)
        for x, z, r in ((0, -.04, .15), (-.2, -.13, .075), (.2, -.13, .075), (-.2, .06, .075), (.2, .06, .075)): g.cyl(x, z, r, r, .05, .23, M, 32); g.ringwin(x, z, r, .24, 12 if r > .1 else 8, r*.16, .03, "#8fb7c9", None, 1); g.onion(x, z, r*1.06, .28, M, 1.8, (20, .02) if r > .1 else None, 36)
        for x in (-.4, .4):
            for z in (-.3, .3): g.box(x, z, .08, .08, .22, .03, M); g.cyl(x, z, .035, .03, .3, .25, M, 8); g.lathe(x, z, [(.03, .53), (.05, .55), (.05, .565), (.02, .57)], M, 16); g.cyl(x, z, .022, .022, .12, .57, M, 14); g.lathe(x, z, [(.022, .68), (.036, .695), (.025, .705)], Go, 14); g.onion(x, z, .028, .705, M, 2, n=14)
        [g.put(palm("#4a9f56", i), q*.3, .3, .03, .38) for i, q in enumerate((-1, 1))]
    def ae1(g):
        Go = "#f0b83a:gold"; g.box(0, 0, .62, .34, .05, 0, "#efe2c4:stone"); g.box(0, 0, .56, .28, .03, .05, IV); h = 1.0
        for x in (-.2, .2): g.box(x, 0, .1, .12, h, .08, Go)
        g.box(0, 0, .5, .12, .1, .08, Go); g.box(0, 0, .5, .12, .1, h-.02, Go)
        for z in (.062,):
            for i in range(14): [g.tube([(x+cos(TAU*k/16)*.03, .14+i*.066, z), (x+cos(TAU*(k+1)/16)*.03, .14+i*.066, z)], .003, "#fff0b8:gold", 4) for x in (-.2, .2) for k in range(0)]; [g.ring(0, 0, 0, 0, 0, Go) for _ in ()]
            for i in range(13):
                for x in (-.2, .2): g.tube([(x+cos(TAU*k/14)*.033, .16+i*.07+sin(TAU*k/14)*.033, z) for k in range(14)], .005, "#ffe08a:gold", 5, closed=True)
            for i in range(5):
                for y in (.13, h+.03): g.tube([(-.13+i*.065+cos(TAU*k/14)*.033, y+sin(TAU*k/14)*.033, z) for k in range(14)], .005, "#ffe08a:gold", 5, closed=True)
        for i in range(13): g.tube([(.252, .16+i*.07+sin(TAU*k/14)*.033, cos(TAU*k/14)*.04) for k in range(14)], .005, "#ffe08a:gold", 5, closed=True)
        g.box(0, 0, .3, .02, .06, h-.14, "#bfe3ee:glass"); [g.put(palm("#4a9f56", i), q*.42, .1, 0, .5) for i, q in enumerate((-1, 1))]; [g.put(bush("#5fae55", "#e0589c", i), -.24+i*.12, .2, 0, .5) for i in range(5)]
    def ae2(g):
        P_ = [(cos(TAU*i/40)*(.54+.03*sin(i*.9)), sin(TAU*i/40)*(.5+.03*cos(i*1.3))) for i in range(40)]; g.ext(P_, 0, .03, "#f0d3a0:rough", bev=.015); 
        with g.at(.2, .24, .008): pond(g, .15, "#22b4c8:pool", "#d9c08a:rough")
        c, c2 = "#a8262f", "#f7ead0"
        with g.at(-.1, -.1, .03, r=15):
            for i in range(8):
                x0, x1 = -.3+i*.075, -.225+i*.075; pr = [(.24, .02), (.16, .2), (.0, .33), (-.16, .2), (-.24, .02)]
                for (a, ya), (b, yb) in zip(pr, pr[1:]): g.add([(x0, ya, a), (x1, ya, a), (x1, yb, b), (x0, yb, b)], [[0, 1, 2, 3]], c if i % 2 else c2)
            g.add([(.30, .02, .24), (.30, .2, .16), (.30, .33, 0), (.30, .02, 0)], [[0, 1, 2, 3]], c); g.add([(.30, .02, -.24), (.30, .2, -.16), (.30, .33, 0), (.30, .02, -.12)], [[0, 1, 2, 3]], c); g.add([(.298, .02, 0), (.298, .33, 0), (.298, .02, -.12)], [[0, 1, 2]], "#4a2a2a")
            [g.rod((x, .33, 0), (x, .36, 0), .006, "#7a4f33", 6) for x in (-.29, 0, .29)]; [g.rod((x, .2, q*.16), (x*1.25, 0, q*.36), .003, "#e9dcc2", 4) for x in (-.29, 0, .29) for q in (-1, 1)]; g.box(.36, .06, .12, .16, .008, .0, "#c9402f", .002); [g.box(.36, z, .12, .012, .01, .0, "#ffcf5c", 0) for z in (0, .06, .12)]; [g.ball(.35, z, .022, .02, col, .7, 10) for z, col in ((.02, "#0f9384"), (.1, "#f0b83f"))]
        g.put(palm("#4a9f56", 0), .02, .36, .03, .75); g.put(palm("#5aa85a", 2), .36, .12, .03, .8, 90); g.put(palm("#4a9f56", 1), .4, .3, .03, .6, 200); [g.put(tuft("#6aae55", i), .2+cos(i)*.2, .24+sin(i)*.19, .03, 1.2) for i in range(7)]
        with g.at(-.32, .32, .03, r=-25):  # camel
            C = "#d9a05f"; S = [[(.11*t, .12+cos(b)*.05*(1-abs(t)**3)**.5+(.035*max(0, 1-abs(t)*2.2)), sin(b)*.04*(1-abs(t)**3)**.5) for b in [TAU*j/14 for j in range(14)]][::-1] for t in [k/5-1 for k in range(11)]]; g.loft(S, C); [g.tube([(x, .1, z), (x, 0, z)], .013, C, 7, r1=.009) for x in (-.07, .07) for z in (-.025, .025)]; g.tube([(.09, .13, 0), (.15, .12, 0), (.17, .19, 0), (.175, .22, 0)], .02, C, 8, r1=.014); g.ball(.195, 0, .02, .225, C, .8, 10); g.box(0, 0, .07, .085, .02, .155, "#c9402f", .006)
    def ae3(g):
        pond(g, .5); g.ext(poly2(6, .36, .3), .0, .06, "#efe2c4:stone", bev=.02); N = 18; H = 1.0
        def xs(t): return .27*(1-t)**.62*(1-.0*t)
        sl = [[(.0-.18*(1-t*.1)+.0, .06+H*t, 0), (xs(t)-.16, .06+H*t, .17*(1-t)**.8+.004), (xs(t)-.16, .06+H*t, -.17*(1-t)**.8-.004)] for t in [k/N for k in range(N+1)]]
        for k in range(N):
            a, b = sl[k], sl[k+1]; g.add([a[1], a[2], b[2], b[1]], [[0, 1, 2, 3]], "#fdfdfb", True); g.add([a[0], a[1], b[1], b[0]], [[0, 1, 2, 3]], "#5fa8cc:glass"); g.add([a[2], a[0], b[0], b[2]], [[0, 1, 2, 3]], "#5fa8cc:glass"); g.add([(a[0][0], a[0][1]+.004, a[0][2]), (a[1][0]+.006, a[1][1]+.004, a[1][2]+.008), (a[1][0]+.006, a[1][1]+.016, a[1][2]+.008), (a[0][0], a[0][1]+.016, 0)], [[0, 1, 2, 3]], IV)
        for q in (-1, 1): g.tube([(p[1][0], p[1][1], q*p[1][2]) for p in sl], .013, IV, 7)
        g.tube([p[0] for p in sl]+[(-.165, 1.2, 0)], .014, IV, 8, r1=.005)
        for t in (.12, .32, .52, .72): x = xs(t)-.16; w = .17*(1-t)**.8; g.tube([(x-.0, .06+H*t, w), (x+.03, .06+H*(t+.05), 0), (x, .06+H*t, -w)], .008, "#cfd8dd", 6); g.rod((x, .06+H*t, w), (-.17, .06+H*min(1, t+.16), 0), .006, IV, 5)
        g.cyl(-.02, 0, .001, .001, .001, 0, IV); g.cyl(-.24, 0, .07, .055, .02, .92, "#dfe6ea", 24); g.rod((-.18, .9, 0), (-.24, .92, 0), .02, IV, 8); g.tube([(.24, .03, .0), (.42, .03, .12), (.54, .03, .26)], .02, "#e9dcc2:stone", 6); [g.put(palm("#4a9f56", i), .2*cos(i*1.3+.6), .27*sin(i*1.3+.6), .06, .32) for i in range(5)]
    # ---------------- Greece
    def gr0(g):
        pad(g, .4, "#d9cba8:stone"); g.lathe(0, 0, [(.24, .03), (.215, .2), (.2, .46)], "#fffdf8", 44); g.lathe(0, 0, [(.235, .45), (.12, .59), (.002, .70)], "#a5713f:wood", 44, (44, .03), close=False); g.ring(0, 0, .2, .24, .445, "#8a5a36:wood", .014, 44); g.opening("z", .226, 0, .03, .1, .19, "#2f7fd0:wood", IV, 1, t=.014, sill=False); g.steps(0, .22, .14, .08, .04, .0, IV, 2)
        with g.at(0, 0, r=62): g.opening("z", .215, 0, .24, .06, .08, "#2f7fd0", IV, 0, t=.01)
        with g.at(0, 0, .5, r=45):
            g.rod((0, 0, 0), (0, 0, .3), .018, "#7a5236:wood", 8); g.ball(0, .3, .028, 0, "#7a5236:wood", 1, 12); E = []
            for i in range(10): a = TAU*i/10; u = Vector((cos(a), sin(a), 0)); v = Vector((-sin(a), cos(a), 0)); o = Vector((0, 0, .28)); g.rod(o, o+u*.32, .006, "#7a5236:wood", 5); E.append(o+u*.32); g.add([o+u*.08, o+u*.31, o+u*.29+v*.13+Vector((0, 0, .012))], [[0, 1, 2]], "#fffaf0")
            for i in range(10): g.rod(E[i], E[(i+1) % 10], .003, "#7a5236", 4)
        g.box(-.28, .2, .1, .06, .05, .03, "#a5713f:wood"); g.lathe(.27, .2, [(.03, .03), (.045, .07), (.035, .12), (.022, .14), (.03, .155)], "#c9744a:stone", 16)
    def gr1(g):
        S, B = "#fffdf8", "#2f7fd0:gloss"; g.box(0, 0, .8, .56, .04, 0, "#efe9dc:stone"); g.box(-.03, 0, .5, .34, .24, .04, S, .02); g.dome(-.03, 0, .001, .1, S, 1, None, 6)
        for f, o in (("z", -.15), ("z", .08)): g.opening(f, .17, o-.03, .1, .05, .1, "#2f6fb0", None, 1, sill=False)
        g.cyl(-.06, 0, .16, .16, .09, .28, S, 44); g.ringwin(-.06, 0, .16, .30, 12, .03, .05, "#2f6fb0", IV, 1, t=.005); g.dome(-.06, 0, .165, .365, B, .98, (16, .02), 56); g.box(-.06, 0, .014, .014, .09, .52, S, .001); g.box(-.06, 0, .055, .014, .014, .565, S, .001)
        with g.at(.29, .08): g.box(0, 0, .17, .15, .3, .04, S, .014); [g.opening(f, k, 0, .2, .07, .11, "#8fc4e8", None, 1, sill=False) for f, k in (("z", .075), ("x", .085))]; g.lathe(0, .06, [(.024, .24), (.016, .28), (.005, .295)], GOLD, 12); g.ext([(-.085, .34), (.085, .34), (.085, .36), (.0, .45), (-.085, .36)], -.07, .07, S, "xy", .008); g.box(0, 0, .011, .011, .07, .45, S, .001); g.box(0, 0, .04, .011, .011, .485, S, .001)
        g.opening("z", .17, .16, .04, .07, .14, "#2f7fd0:wood", "#dfe9f5", 1, t=.01, sill=False); g.steps(.13, .17, .2, .1, .04, .0, S, 2)
        R = random.Random(2); [g.ball(-.34+R.uniform(-.03, .06), .19+R.uniform(-.03, .05), .03, .06+R.random()*.18, ["#e0479c:leaf", "#c83f8f:leaf", "#5f9a4a:leaf"][i % 3], .9, 8) for i in range(22)]; g.put(cypress("#4b7a4a"), -.36, -.16, .04, .7)
    def gr2(g):
        g.cyl(0, 0, .56, .56, .02, 0, "#cfc08a:rough", 48); a0, a1 = -pi*1.02, pi*.02
        with g.at(0, 0, r=45):
            for i in range(8): r0 = .2+i*.042; g.lathe(0, 0, [(r0+.046, .02+i*.034), (r0+.046, .06+i*.034), (r0, .06+i*.034), (r0, .02+i*.034)], "#f7efe0:stone" if i % 2 else "#e9dcc4:stone", 56, a0=a0, a1=a1, close=False)
            g.lathe(0, 0, [(.55, 0), (.55, .32), (.535, .33), (.535, .27)], "#d9c7a4:stone", 56, a0=a0, a1=a1, close=False)
            for k in range(6): a = a0+(a1-a0)*(k+.5)/6; d = (cos(a), sin(a)); [g.box(d[0]*(.21+i*.042), d[1]*(.21+i*.042), .03, .03, .012, .06+i*.034, "#d6c6a4:stone", .002) for i in range(8)]
            g.cyl(0, 0, .18, .18, .015, .02, "#f3e6cc:stone", 40); g.box(0, .27, .56, .1, .05, .02, "#f0e4cc:stone"); [g.col(-.23+i*.115, .27, .018, .24, .07, IV, False) for i in range(5)]; g.box(0, .27, .53, .06, .03, .31, IV); g.ext([(-.27, .34), (.27, .34), (0, .43)], .245, .295, IV, "xy", .004)
    def gr3(g):
        pond(g, .54, "#1f86cf:pool")
        with g.at(0, 0, .02, r=22):
            hull(g, .86, .2, .1, "#a5653a:wood", .1, band="#e0503f"); g.tube([(.41, .16, 0), (.5, .24, 0), (.49, .33, 0), (.43, .34, 0)], .018, "#a5653a:wood", 8, r1=.008); g.tube([(-.41, .18, 0), (-.5, .3, 0), (-.44, .4, 0), (-.36, .37, 0)], .02, "#a5653a:wood", 8, r1=.008); g.tube([(.4, .06, 0), (.52, .05, 0)], .016, GOLD, 8, r1=.004); [g.ball(.38, q*.052, .02, .13, IV, 1, 10) for q in (-1, 1)]; [g.ball(.39, q*.062, .009, .13, "#1f3f6f", 1, 8) for q in (-1, 1)]
            for q in (-1, 1): [g.tube([(-.28+i*.055, .09, q*.09), (-.31+i*.055, .02, q*.23)], .0045, "#e6c791", 5) or g.box(-.313+i*.055, q*.235, .012, .02, .006, .012, "#e6c791", .001) for i in range(11)]; [g.lathe(0, 0, [], IV) for _ in ()]; 
            for i in range(7):
                with g.at(-.24+i*.08, .105, .135, tilt=RX(80)): g.lathe(0, 0, [(.032, 0), (.024, .012), (.004, .016)], ["#e0503f", "#f2b632", "#2f7fd0"][i % 3], 14); 
            g.cyl(.02, 0, .012, .009, .56, .1, "#7a5236:wood", 8); g.rod((.02, .60, -.23), (.02, .60, .23), .009, "#7a5236:wood", 6); sail(g, .025, 0, .25, .42, .35, "#fffaf0", "#e0503f", 6); [g.rod((.02, .64, 0), (x, .2, 0), .003, "#e9dcc2", 4) for x in (-.36, .36)]
    # ---------------- Brazil
    def br0(g):
        g.lathe(0, 0, [(.5, 0), (.52, .12), (.5, .2), (.47, .205)], "#f4f1ea", 72, close=False); g.disc(0, 0, .5, .02, "#e6e2d8"); [g.box(cos(TAU*i/40)*.515, sin(TAU*i/40)*.515, .02, .02, .2, 0, IV, .004) for i in range(40)]; k = .72
        for i in range(7): r0 = .27+i*.03; g.lathe(0, 0, [(r0+.032, .03+i*.022), (r0+.032, .056+i*.022), (r0, .056+i*.022), (r0, .03+i*.022)], ["#ffd11f", "#2f82d6", "#ffd11f", "#12874a", "#ffd11f", "#2f82d6", "#f4f1ea"][i], 72, close=False)
        g.lathe(0, 0, [(.53, .225), (.52, .24), (.36, .255), (.355, .245)], "#ffffff", 72, (40, .008), close=False); g.disc(0, 0, .275, .032, "#c9693f:rough")
        for i in range(8): g.box(-.175+i*.05, 0, .05, .27, .004, .034, ["#4fae48:grass", "#62bf55:grass"][i % 2], 0)
        L = lambda pts, cl=False: g.tube([(x, .041, z) for x, z in pts], .003, "#ffffff", 4, closed=cl)
        L([(-.19, -.125), (.19, -.125), (.19, .125), (-.19, .125)], True); L([(0, -.125), (0, .125)]); L([(cos(TAU*i/24)*.04, sin(TAU*i/24)*.04) for i in range(24)], True); [L([(q*.19, -.06), (q*.13, -.06), (q*.13, .06), (q*.19, .06)]) for q in (-1, 1)]; [g.tube([(q*.19, .04, -.02), (q*.19, .075, -.02), (q*.19, .075, .02), (q*.19, .04, .02)], .003, "#ffffff", 4) for q in (-1, 1)]
        for i in range(4): a = TAU*i/4+pi/4; g.rod((cos(a)*.54, 0, sin(a)*.54), (cos(a)*.54, .4, sin(a)*.54), .008, "#8a96a3", 6); g.box(cos(a)*.53, sin(a)*.53, .07, .07, .05, .4, "#fff6c8:glow", .006)
    def br1(g):
        Y, W = "#ffd98a:rough", IV; g.box(0, 0, .72, .66, .04, 0, "#e3d6bd:stone"); g.box(0, -.06, .36, .46, .3, .04, Y); [g.opening("x", .18, z, .14, .06, .12, GL, W, 1, t=.01) for z in (-.2, -.06, .08)]; g.roof(0, -.06, .42, .52, .15, .34, "#d8693f:gloss", "z", wall=Y, rib=.04, row=.05, amp=.006, th=.014)
        g.ext([(-.18, .04), (.18, .04), (.18, .36), (.15, .42), (.1, .44), (.08, .52), (0, .57), (-.08, .52), (-.1, .44), (-.15, .42), (-.18, .36)], .17, .22, lit(Y, .3), "xy", .008); g.opening("z", .22, 0, .04, .1, .18, "#2f7f6f:wood", W, 1, t=.014, sill=False); [g.opening("z", .22, q*.11, .06, .06, .13, "#2f7f6f:wood", W, 1, t=.01, sill=False) for q in (-1, 1)]; [g.opening("z", .22, q*.1, .25, .055, .08, GL, W, 1, t=.009) for q in (-1, 0, 1)]; g.opening("z", .22, 0, .42, .06, .06, GL, W, 1, t=.009, mull=False); g.box(0, .195, .012, .012, .09, .56, GOLD, .001); g.box(0, .195, .045, .012, .012, .605, GOLD, .001)
        for q in (-1, 1):
            x = q*.26; g.box(x, .15, .16, .16, .46, .04, lit(Y, .2)); [g.box(x, .15, .18, .18, .018, y, W, .004) for y in (.24, .4, .5)]; g.opening("z", .23, x, .1, .05, .09, GL, W, 1, t=.009); g.opening("z", .23, x, .275, .05, .09, GL, W, 1, t=.009); g.box(x, .15, .13, .13, .1, .518, lit(Y, .2)); [g.opening(f, k, o, .53, .055, .075, "#5a3f36", W, 1, t=.008, sill=False, mull=False) for f, k, o in (("z", .215, x), ("x", x+.065, .15))]; g.box(x, .15, .15, .15, .014, .618, W, .004); g.onion(x, .15, .065, .632, "#2f82d6:gloss", 1.7, (12, .06), 26)
            if q > 0: g.opening("x", x+.08, .15, .275, .05, .09, GL, W, 1, t=.009)
        [g.put(palm("#4aa84c", i), q*.32, -.2, .02, .6) for i, q in enumerate((-1, 1))]; g.steps(0, .22, .3, .1, .04, 0, W, 3)
    def br2(g):
        pond(g, .54); g.cyl(0, 0, .37, .37, .025, .02, IV, 48); n = 16
        for i in range(n):
            a = TAU*i/n; d = (cos(a), sin(a)); g.tube([(d[0]*r, .04+y, d[1]*r) for r, y in ((.36, 0), (.27, .1), (.185, .26), (.15, .42), (.165, .56), (.215, .7), (.29, .82))], .026, "#fdfdfa", 9, r1=.012)
            b = TAU*(i+1)/n; e = (cos(b), sin(b)); R_ = ((.345, .01), (.255, .1), (.172, .26), (.138, .42), (.15, .54))
            for (r, y), (s, u) in zip(R_, R_[1:]): g.add([(d[0]*r, .04+y, d[1]*r), (e[0]*r, .04+y, e[1]*r), (e[0]*s, .04+u, e[1]*s), (d[0]*s, .04+u, d[1]*s)], [[0, 1, 2, 3]], ["#2f8fc4:glass", "#4fb4c9:glass", "#3f9f8f:glass"][i % 3], True)
        g.cyl(0, 0, .155, .155, .02, .57, IV, 32); g.finial(0, 0, .59, .12, IV); [g.box(.44, z, .1, .06, .012, .03, IV, .003) for z in (0,)]; [g.lathe(-.3+i*.06, .46, [(.012, .02), (.016, .1), (.006, .13)], "#e9e4d8:stone", 10) for i in range(4)]
    def br3(g):
        pond(g, .52, "#1fa9cf:pool"); g.cyl(0, 0, .12, .1, .22, .02, IV, 36)
        g.lathe(0, 0, [(.1, .22), (.24, .30), (.4, .42), (.42, .46), (.40, .47)], "#fdfdfa", 72, close=False); g.lathe(0, 0, [(.405, .465), (.40, .55)], GL, 72, close=False); g.lathe(0, 0, [(.42, .55), (.425, .575), (.38, .6), (.002, .625)], "#fdfdfa", 72, close=False); [g.box(cos(TAU*i/36)*.404, sin(TAU*i/36)*.404, .008, .008, .09, .463, IV, .001) for i in range(36)]
        P_ = [Vector((cos(1.1-t*3.6)*(.33+.16*sin(t*pi)), .03+.42*t, sin(1.1-t*3.6)*(.33+.16*sin(t*pi)))) for t in [k/30 for k in range(31)]]
        for a, b in zip(P_, P_[1:]): s = (b-a).cross(Vector((0, 1, 0))).normalized()*.045; g.hexa([a-s, a+s, b+s, b-s, a-s+Vector((0, .014, 0)), a+s+Vector((0, .014, 0)), b+s+Vector((0, .014, 0)), b-s+Vector((0, .014, 0))], "#e0402f")
        for q in (-1, 1): g.tube([p+((P_[min(i+1, 30)]-P_[max(i-1, 0)]).cross(Vector((0, 1, 0))).normalized()*.045*q)+Vector((0, .04, 0)) for i, p in enumerate(P_)], .007, IV, 6)
    # ---------------- Norway
    def no0(g):
        ST, SN = "#5f6b7a:metal", "#f6faff:snow"; g.cyl(0, 0, .56, .56, .03, 0, SN, 48)
        with g.at(0, 0, .03, r=0):
            crv = lambda t: (-.24+t*.78, .80*(1-t)**2.3+.03+.02*sin(pi*t)); T_ = [k/24 for k in range(25)]
            for q in (-1, 1): g.tube([(crv(t)[0], crv(t)[1]-.03, q*.075) for t in T_], .016, "#c23b46", 6)
            V = [(crv(t)[0], crv(t)[1], z) for t in T_ for z in (-.08, .08)]; g.add(V, [[2*k, 2*k+1, 2*k+3, 2*k+2] for k in range(24)], SN, True); [g.rod((crv(t)[0], crv(t)[1]-.03, -.075), (crv(t)[0], crv(t)[1]-.03, .075), .007, ST, 5) for t in T_[::2]]
            for k in range(1, 9, 1):
                t = k/12; x, y = crv(t); [g.rod((x, y-.03, q*.075), (x, 0, q*.075), .009, ST, 6) for q in (-1, 1)]
                if k < 8: x2, y2 = crv((k+1)/12); [g.rod((x, 0, q*.075), (x2, y2-.03, q*.075), .006, ST, 5) for q in (-1, 1)]
            g.box(-.31, 0, .14, .2, .82, 0, "#c23b46"); [g.box(-.31, .101, .1, .006, .02, .1+i*.1, IV, 0) for i in range(7)]; g.box(-.31, 0, .2, .26, .14, .82, IV); g.wins(-.31, 0, .2, .26, .85, .1, 3, 3, 1, GL, "#33475c", 0, fill=.8, hf=.6, base=.14, sill=False, t=.005); g.box(-.31, 0, .24, .3, .03, .96, "#c23b46"); g.box(-.31, 0, .23, .29, .03, .985, SN, .014); g.flag(-.38, .1, 1.0, .2, "#c23b46", "#ffffff", .11)
            [g.tube([(.05+.0*q, .43, q*.03), (.23, .39, q*.04)], .006, "#f2b632", 5) for q in (-1, 1)]; g.tube([(.12, .42, 0), (.15, .5, 0), (.21, .56, 0)], .018, "#2f7fc0", 8, r1=.014); g.ball(.225, 0, .02, .575, "#f2b632", 1.1, 10)
        [g.put(pine("#3f7a58", True, i), x, z, .03, .6) for i, (x, z) in enumerate(((-.2, .42), (.05, .44), (-.45, -.2)))]
    def no1(g):
        g.box(0, .04, .92, .5, .05, 0, "#7a5a44:wood"); [g.box(-.44+i*.055, .24, .05, .1, .012, .05, "#a5805f:wood", .002) for i in range(17)]
        for i, (c, h) in enumerate((("#c23b32", .36), ("#e6b23a", .42), ("#f4efe4", .38), ("#c8602f", .44), ("#a52f35", .37))):
            x = -.352+i*.176; w = .168
            with g.at(x): g.box(0, 0, w, .32, h, .05, c+":wood"); [g.box(-w/2+.012+k*.024, .161, .004, .004, h, .05, dim(c, .15), 0) for k in range(7)]; g.wins(0, 0, w, .32, .19, h-.15, 2, 0, 2, "#ffe0a0:glow", IV, 0, fill=.5, hf=.62, base=.14, t=.007); g.opening("z", .16, -.03, .05, .06, .11, "#5a3a2c:wood", IV, 0, t=.007, sill=False); g.opening("z", .16, .045, .08, .04, .07, "#ffe0a0:glow", IV, 0, t=.006); y = .05+h; g.roof(0, 0, w+.02, .37, .17, y, "#55606e", "z", wall=c+":wood", rib=.035, row=.045, amp=.004, th=.012, trim=IV); [g.snow((q*(w+.02)/2, y, .185), (q*(w+.02)/2, y, -.185), (0, y+.17, -.185), (0, y+.17, .185), .12, i+q, .018) for q in (-1, 1)]; g.opening("z", .155, 0, y+.03, .04, .05, "#ffe0a0:glow", IV, 0, t=.006)
        g.wins(.352, 0, .168, .32, .1, .3, 0, 3, 2, "#ffe0a0:glow", IV, 0, fill=.4, hf=.6, t=.007); [g.lathe(x, .25, [(.024, .062), (.03, .085), (.024, .108)], "#8a5a36:wood", 12) for x in (-.3, -.24, .25)]; g.put(lamp(), .0, .27, .06, .8)
    def no2(g):
        g.box(0, 0, .6, .84, .03, 0, "#f6faff:snow", .012); h = .74
        if GAME:  # one skin with drawn seams: steps a pixel high would glitter
            rib = lambda t: (-.32+t*.085, .27-.008*(7-min(t, 7)), .03+h*(1-.045*(7-min(t, 7))))
            for i in range(8):
                g.box(0, rib(i)[0]+.035, .024, .07, .008, rib(i)[2]-.004, "#23272e", 0)
                for q in (-1, 1):
                    for t0, t1, c in ((i, i+.84, "#f8fbfd"), (i+.84, i+1, "#9aa4b1")): (z0, w0, y0), (z1, w1, y1) = rib(t0), rib(t1); f = [(q*w0, .03, z0), (q*w1, .03, z1), (0, y1, z1), (0, y0, z0)]; g.add(f, [[0, 1, 2, 3]], c)
        for i in range(0 if GAME else 8):
            z = -.32+i*.085; k = 1-.05*abs(i-3)-.0; H = h*(1-.045*(7-i)); w = .27-.008*(7-i)
            for q in (-1, 1): g.hexa([(q*w, .03, z), (q*w, .03, z+.07), (0, .03+H, z+.07), (0, .03+H, z), (q*(w-.03), .03, z), (q*(w-.03), .03, z+.07), (0, .0+H, z+.07), (0, .0+H, z)], "#f8fbfd"); g.add([(q*(w-.01), .03, z+.07), (q*(w-.01), .03, z+.085), (0, .02+H, z+.085), (0, .02+H, z+.07)], [[0, 1, 2, 3]], "#5b97c0:glass")
        z = .355; g.add([(-.25, .03, z), (.25, .03, z), (0, .03+h*.96, z)], [[0, 1, 2]], "#4f94c4:glass"); g.box(0, z+.004, .016, .016, .58, .03, IV, .002); g.box(0, z+.004, .24, .016, .016, .33, IV, .002); [g.rod((q*.06, .03, z+.003), (q*.06, .03+h*.72, z+.003), .004, IV, 4) for q in (-2, -1, 1, 2)][:0]; [g.rod((-(.25-.25*y/h), .03+y, z+.004), ((.25-.25*y/h), .03+y, z+.004), .004, IV, 4) for y in (.12, .24, .48)]; g.box(0, z+.02, .1, .03, .14, .03, "#8a5a36:wood")
        [g.put(pine("#3f7a58", True, i), q*.36, zz, .02, .55) for i, (q, zz) in enumerate(((-1, .3), (1, .3), (1, -.1)))]
    def no3(g):
        pond(g, .54, "#3f8fb8:pool", "#dfe9f0:snow")
        with g.at(0, 0, .02, r=25):
            hull(g, .84, .21, .1, "#8a5230:wood", .13, band="#d9a24e:wood"); g.tube([(.4, .2, 0), (.47, .32, 0), (.45, .44, 0), (.5, .5, 0), (.56, .47, 0)], .022, "#8a5230:wood", 9, r1=.01); g.ball(.53, 0, .024, .495, "#8a5230:wood", .8, 10); [g.tube([(.5, .51, q*.01), (.47, .56, q*.02)], .006, "#d9a24e", 5) for q in (-1, 1)]; g.tube([(-.4, .2, 0), (-.48, .32, 0), (-.46, .43, 0), (-.41, .44, 0)], .02, "#8a5230:wood", 9, r1=.007)
            for q in (-1, 1): 
                for i in range(8):
                    with g.at(-.27+i*.077, q*.112, .125, tilt=RX(80*q)): g.lathe(0, 0, [(.04, 0), (.034, .010), (.012, .016)], ["#c23b46", "#f2c04a", "#3f7fc4", "#fffaf0"][i % 4], 18); g.ball(0, 0, .012, .018, "#c9d2d8:metal", .7, 8)
                [g.tube([(-.25+i*.077, .1, q*.1), (-.29+i*.077, .02, q*.26)], .005, "#d9b98a", 5) for i in range(7)]
            g.cyl(0, 0, .013, .01, .62, .1, "#6d4a34:wood", 8); g.rod((0, .66, -.25), (0, .66, .25), .01, "#6d4a34:wood", 6); sail(g, .01, 0, .28, .46, .38, "#c23b46", "#fffaf0", 7); [g.rod((0, .7, 0), (x, .24, 0), .003, "#e9dcc2", 4) for x in (-.4, .4)]; g.flag(0, 0, .7, .1, "#c23b46", None, .08)
        [g.put(proto("floe", lambda q: q.ext(poly2(7, .06, .3), 0, .02, "#eef7fc:snow", bev=.006)), cos(i*1.7+1)*.45, sin(i*1.7+1)*.45, .026, 1-.12*i) for i in range(4)]
    # ---------------- Mexico
    def mx0(g):
        pad(g, .44, "#efdcb4:stone"); [g.cyl(0, 0, .3-i*.05, .3-i*.05, .03, .03+i*.03, "#f7ecd6:stone", 44) for i in range(4)]; g.box(0, 0, .2, .2, .13, .15, IV); g.box(0, 0, .23, .23, .02, .28, IV)
        for a in range(4):
            with g.at(0, 0, r=45+90*a): g.box(0, .2, .07, .07, .09, .12, IV); g.lathe(0, .2, [(.026, .21), (.02, .27), (.026, .3)], "#5f8f7f:metal", 12); g.ball(0, .2, .016, .325, "#5f8f7f:metal", 1.1, 10)
        g.col(0, 0, .045, .58, .3, IV, True, "cor"); g.cyl(0, 0, .07, .07, .02, .88, GOLD, 24); g.ball(0, 0, .026, .92, GOLD, 1, 14)
        with g.at(0, 0, .92, r=45):
            g.lathe(0, 0, [(.034, .02), (.024, .08), (.03, .13), (.012, .155)], GOLD, 16); g.ball(0, .004, .018, .175, GOLD, 1.15, 12)
            for q in (-1, 1): [g.add([(q*.015, .125-.006*k, -.012), (q*(.13-.014*k), .22-.03*k, -.05), (q*(.115-.014*k), .17-.034*k, -.05), (q*.015, .10-.01*k, -.012)], [[0, 1, 2, 3]], GOLD) for k in range(5)]
            g.tube([(.02, .13, 0), (.045, .19, .01), (.03, .245, .02)], .007, GOLD, 6); g.tube([(cos(TAU*k/12)*.018+.028, .255, .02+sin(TAU*k/12)*.018) for k in range(12)], .004, GOLD, 5, closed=True)
        [g.put(bush("#5fa04c", ["#e8487f", "#ffb02e"][i % 2], i), cos(i*.785)*.38, sin(i*.785)*.38, .03, .6) for i in range(8)]
    def mx1(g):
        M = "#fff6e6"; g.box(0, 0, .86, .64, .04, 0, "#efdcb4:stone"); g.box(0, -.02, .66, .42, .24, .04, M); g.wins(0, -.02, .66, .42, .06, .2, 7, 5, 1, GL, "#e6d6bb", 1, fill=.44, hf=.72, base=.1, t=.007); g.box(0, -.02, .69, .45, .02, .28, "#e6d6bb")
        g.ext([(-.15, .04), (.15, .04), (.15, .36)]+[(.15*cos(pi*i/12), .36+.1*sin(pi*i/12)) for i in range(1, 12)]+[(-.15, .36)], .17, .24, M, "xy", .008); g.opening("z", .24, 0, .04, .17, .3, "#6d4a42", "#e6d6bb", 1, t=.02, sill=False, mull=False); [g.col(q*.05, .215, .013, .2, .04, M, False) for q in (-1, 1)]; [g.col(q*.18, .23, .016, .24, .04, M, False) for q in (-1, 1)]
        O = ["#f58a2c:gloss", "#ffb63a:gloss"]
        def dm(x, z, r, y, n=24):
            g.cyl(x, z, r*1.02, r*1.02, r*.35, y, M, 40); g.ringwin(x, z, r*1.02, y+.008, 12, r*.16, r*.26, GL, None, 1)
            for i in range(n): g.lathe(x, z, [(r*cos(pi/2*k/10), y+r*.35+r*1.0*sin(pi/2*k/10)) for k in range(11)], O[i % 2], 3, a0=TAU*i/n, a1=TAU*(i+1)/n, close=False)
            g.lathe(x, z, [(r*.2, y+r*1.3), (r*.16, y+r*1.5), (r*.05, y+r*1.62)], M, 14); g.finial(x, z, y+r*1.58, r*.5)
        dm(0, -.05, .17, .3); dm(-.25, .06, .075, .3, 12); dm(.25, .06, .075, .3, 12); g.steps(0, .24, .34, .08, .04, 0, M, 3); [g.put(palm("#5d9a52", i), q*.38, .25, .03, .5) for i, q in enumerate((-1, 1))]
    def mx2(g):
        B = "#1f6fd8:rough"; g.box(0, 0, .8, .66, .03, 0, "#e3b98a:stone"); g.box(-.08, -.1, .5, .34, .3, .03, B, .01); g.box(.18, .04, .26, .4, .22, .03, "#e0482f:rough", .01); g.box(-.08, -.1, .52, .36, .02, .325, "#e0482f"); g.box(.18, .04, .28, .42, .018, .245, "#1f5fc0"); g.opening("z", .07, -.2, .03, .09, .18, "#2f8f4a:wood", "#e0482f", 0, t=.014, sill=False); g.opening("z", .07, -.06, .12, .08, .11, GL, "#2f8f4a", 0, t=.012); g.opening("z", .24, .18, .1, .11, .1, GL, "#2f8f4a", 0, t=.012); [g.opening("x", .31, z, .1, .08, .1, GL, "#2f8f4a", 0, t=.012) for z in (-.06, .12)]
        for k in range(4): g.box(.2, -.12+.0, .16-.036*k, .16-.036*k, .035, .26+k*.035, ["#e0703c", "#ffb02e"][k % 2], .004)
        [g.put(cactus(), x, z, .03, s) for x, z, s in ((-.32, .2, .62), (-.2, .27, .42), (.36, -.2, .7), (-.05, .24, .34))]; g.lathe(.06, .3, [(.028, .03), (.042, .06), (.032, .1), (.038, .11)], "#c2683f:stone", 16); g.put(bush("#5fa04c", "#e8487f"), .06, .3, .1, .5); [g.lathe(-.34+i*.07, .1, [(.018, .03), (.026, .05), (.02, .075)], ["#ffb02e", "#22a5a0"][i % 2], 12) for i in range(2)]
    def mx3(g):
        pond(g, .54, "#22a9a4:pool")
        def tr_(x, z, r, c, c2):
            with g.at(x, z, .015, r=r):
                g.ext([(-.27, .0), (.23, .0), (.30, .055), (-.32, .055)], -.085, .085, c, "xy", .006); g.box(-.0, 0, .56, .15, .008, .052, "#e6c08a:wood", .002); [g.rod((a, .05, b), (a, .2, b), .006, c2, 6) for a in (-.2, 0, .18) for b in (-.07, .07)]
                V = []; [V.extend([(-.24, .2+.05*sin(pi*k/8), .1-.2*k/8), (.22, .2+.05*sin(pi*k/8), .1-.2*k/8)]) for k in range(9)]; g.add(V, [[2*k, 2*k+1, 2*k+3, 2*k+2] for k in range(8)], c2, True)
                g.ext([(-.09, .19), (.09, .19), (.105, .27), (.05, .33), (0, .35), (-.05, .33), (-.105, .27)], .0, .014, "#ffcf3f", "xy", .003) if 0 else None
                with g.at(.225, 0, 0, swap=True): g.ext([(-.095, .19), (.095, .19), (.11, .27), (.055, .33), (0, .35), (-.055, .33), (-.11, .27)], .0, .016, "#ffcf3f", "xy", .003); R = random.Random(int(r)); [g.ball(cos(a)*.085, .02, .014, .27+sin(a)*.06, R.choice(["#e8487f", "#ff7a3c", "#fffaf0", "#8f5bd0"]), 1, 7) for a in [TAU*k/16 for k in range(16)]]
                [g.box(a, b, .05, .035, .035, .06, ["#e8487f", "#2f8fd0", "#ffb02e"][k % 3], .005) for k, (a, b) in enumerate(((-.14, .035), (-.05, .035), (.05, .035), (.12, .035)))]
        tr_(-.04, .16, 12, "#e0482f", "#e8487f"); tr_(.08, -.17, 4, "#2f8f4a", "#2f8fd0"); [g.ball(cos(i*.9)*.47, sin(i*.9)*.47, .02, .035, ["#ffb02e:leaf", "#e8487f:leaf"][i % 2], .7, 8) for i in range(7)]
    # ---------------- Turkey
    def tr0(g):
        S = "#e3cba0:stone"; pad(g, .42, "#d9c6a4:stone"); g.lathe(0, 0, [(.23, .03), (.215, .1), (.2, .55)], S, 48); [g.ring(0, 0, .19, .212, y, "#cdb283:stone", .014, 48) for y in (.2, .36)]; R = random.Random(1)
        for i in range(60): a, y = R.random()*TAU, R.uniform(.06, .52); r = .222-.03*y; g.box(cos(a)*r, sin(a)*r, .012, .012, .02, y, "#d0b588:stone", .002)
        [g.ringwin(0, 0, r, y, 7, .045, .08, "#6a4a42", IV, 1, o, t=.007) for r, y, o in ((.213, .24, 0), (.206, .41, 25))]; g.lathe(0, 0, [(.2, .55), (.235, .58), (.235, .6)], IV, 48); [g.cyl(cos(TAU*i/20)*.215, sin(TAU*i/20)*.215, .009, .008, .1, .6, IV, 8) for i in range(20)]; g.cyl(0, 0, .17, .17, .1, .6, S, 40); g.ringwin(0, 0, .17, .61, 10, .05, .07, GL, None, 1); g.ring(0, 0, .19, .235, .7, IV, .02, 48); g.lathe(0, 0, [(.165, .72), (.165, .77)], S, 40); g.ringwin(0, 0, .165, .725, 14, .03, .04, "#6a4a42", None, 1); g.lathe(0, 0, [(.2, .77), (.12, .92), (.04, 1.06), (.0008, 1.14)], "#6f88b0:metal", 48, (24, .04), close=False); g.finial(0, 0, 1.11, .14)
        with g.at(0, 0, r=45): g.opening("z", .222, 0, .03, .08, .13, "#6d3f28:wood", IV, 1, t=.012, sill=False); g.steps(0, .21, .14, .08, .03, .0, IV, 2)
        [g.put(cypress("#3f7a4a", i), cos(i*2+1)*.35, sin(i*2+1)*.35, .03, .55) for i in range(3)]
    def tr1(g):
        M = "#f7ead2:stone"; g.box(0, 0, .84, .5, .03, 0, "#d9c6a4:stone"); [g.box(0, .03+(.4-i*.05)/2-.2+.0, .78, .4-i*.05, .025, .03+i*.025, M, .004) for i in range(5)]; g.box(0, -.13, .7, .14, .74, .15, "#ead6b4:stone"); 
        for lv, (y, h) in enumerate(((.155, .29), (.505, .27))):
            for i in range(4):
                x = -.27+i*.18; [g.col(x+q*.035, -.02, .0145, h, y, IV, True, "cor") for q in (-1, 1)]; g.box(x, -.03, .12, .1, .03, y+h, M)
            g.box(0, -.05, .7, .06, .022, y+h+.028, M)
            for i in range(3): x = -.18+i*.18; g.opening("z", -.06, x, y, .065, h*.62, "#5a4038", IV, 0, t=.01, sill=False, mull=False); g.opening("z", -.06, x, y+h*.72, .05, h*.2, "#5a4038", IV, 0, t=.007, sill=False, mull=False)
            for i in range(4): x = -.27+i*.18; g.opening("z", -.06, x, y+.02, .04, h*.5, "#a58a6a", IV, 1, t=.006, sill=False, mull=False); g.lathe(x, -.05, [(.011, y+.02), (.014, y+.08), (.005, y+.1)], IV, 10); g.ball(x, -.05, .009, y+.112, IV, 1.1, 8)
            if lv: 
                for i in range(3): x = -.18+i*.18; g.ext([(x-.075, y+h+.05), (x+.075, y+h+.05), (x, y+h+.11)] if i != 1 else [(x-.075, y+h+.05)]+[(x-.075*cos(pi*k/10), y+h+.05+.055*sin(pi*k/10)) for k in range(11)][1:], -.08, -.015, M, "xy", .004)
        g.box(0, .19, .1, .0001+.02, .001, .0, M, 0); [g.put(cypress("#3f7a4a", i), q*.4, .05, .03, .6) for i, q in enumerate((-1, 1))]
    def tr2(g):
        W, D, L = "#b5793f:wood", "#8a5a2e:wood", "#d9a463:wood"; g.cyl(0, 0, .5, .5, .02, 0, "#dcc48c:rough", 44)
        with g.at(0, 0, .02, r=-30):
            g.box(0, 0, .62, .3, .05, .07, D)
            for x in (-.22, .22):
                for z in (-.17, .17): g.rod((x, .07, z-.02), (x, .07, z+.02), .075, L, 24); g.rod((x, .07, z-.026), (x, .07, z+.026), .022, D, 12); [g.box(x, z+.022*(1 if z > 0 else -1), .13, .006, .014, .063, D, 0)]
            for x in (-.2, .17):
                for z in (-.09, .09): g.frus(x, z, .1, .07, .08, .06, .24, .11, W); [g.box(x, z, .1-.004*k, .075, .008, .15+k*.06, D, .001) for k in range(3)]
            for i in range(9): y = .34+i*.032; k = sin(pi*(i+1.6)/11.2)**.45; g.box(0, 0, .56*k+.02, .27*k, .029, y, [W, L][i % 2], .006)
            g.opening("z", .136, -.06, .41, .13, .15, "#4a2f1f", D, 0, t=.012, sill=False, mull=False)
            for i in range(9): t = i/8; x = .2+.17*t; y = .52+.36*t; w = .19-.08*t; g.M, o = g.M @ T(x, y, 0) @ RZ(-24), g.M; g.box(0, 0, w, .15-.05*t, .045, 0, [L, W][i % 2], .006); g.M = o
            g.M, o = g.M @ T(.40, .90, 0) @ RZ(-34), g.M; g.box(.05, 0, .24, .1, .085, 0, W, .01); g.box(.14, 0, .1, .085, .065, -.004, L, .01); [g.frus(-.03, q*.03, .035, .024, .01, .01, .07, .08, D) for q in (-1, 1)]; [g.ball(.06, q*.05, .013, .055, IV, 1, 8) for q in (-1, 1)]; [g.ball(.066, q*.058, .007, .055, "#2b2430", 1, 6) for q in (-1, 1)]; g.M = o
            for i in range(10): t = i/9; g.box(.10+.21*t, 0, .035, .03, .07, .64+.34*t, D, .005)
            g.tube([(-.28, .52, 0), (-.36, .45, 0), (-.37, .3, 0), (-.34, .2, 0)], .028, D, 9, r1=.008); g.M, o = g.M @ T(-.06, .33, .16) @ RX(24), g.M; [g.box(q*.05, 0, .012, .012, .36, -.33, D, .002) for q in (-1, 1)]; [g.box(0, 0, .1, .01, .01, -.31+k*.05, L, .002) for k in range(7)]; g.M = o
    def tr3(g):
        W, B = "#fdfdfb", "#58cbe0:pool"; R = random.Random(3)
        for i, (x, z, r, h) in enumerate(((-.2, -.26, .19, .5), (.12, -.3, .17, .58), (-.36, -.02, .16, .36), (-.04, -.03, .19, .42), (.28, -.06, .18, .36), (-.24, .21, .16, .22), (.1, .22, .18, .24), (.38, .2, .14, .16), (-.04, .42, .14, .1), (.28, .42, .12, .08))):
            P_ = [(cos(TAU*k/40)*r*(1+.05*sin(k*.7+i)), sin(TAU*k/40)*r*(1+.05*cos(k*.9+i))) for k in range(40)]
            for lv in range(max(1, int(h/.07))): y = h*lv/max(1, int(h/.07)); g.ext([(x+a*(1.03-.02*(lv % 2)), z+b*(1.03-.02*(lv % 2))) for a, b in P_], y, h*(lv+1)/max(1, int(h/.07)), W, bev=.012, smooth=True)
            V = [(x+a*q, h+yy, z+b*q) for q, yy in ((1.05, -.02), (1.06, .012), (.94, .02), (.88, .004)) for a, b in P_]; g.add(V, [[j*40+k, j*40+(k+1) % 40, (j+1)*40+(k+1) % 40, (j+1)*40+k][::-1] for j in range(3) for k in range(40)], W, True); g.add([(x+a*.9, h+.008, z+b*.9) for a, b in P_], [list(range(40))[::-1]], B)
            for k in range(0, 40, 4): a, b = P_[k]; g.tube([(x+a*1.05, h+.004, z+b*1.05), (x+a*1.07, h-.05, z+b*1.07), (x+a*1.05, max(0, h-.05-R.random()*.09), z+b*1.05)], .012, W, 6, r1=.004)
KEYS = {"th": "Tháp vàng|Xích đu đỏ|Chợ nổi|Voi trắng", "sg": "Siêu cây|Bảo tàng hoa sen|Vòng quay|Nhà hát sầu riêng"}
def park(k, i): return proto(("park", k, i), lambda g: getattr(P, k+str(i))(g))
