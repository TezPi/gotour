from kit import *
CR, IV = "#f7ecd4", "#fffaf0"
def th(g):
    """Wat Arun: tiered prang with ceramic bands, four satellite prangs, guardian gates"""
    T1, T2, T3 = "#2f9d93:gloss", "#d9553f:gloss", "#e9a92f:gloss"
    g.box(0, 0, 1.96, 1.96, .07, 0, "#e9dcc2:stone"); g.box(0, 0, 1.8, 1.8, .13, .07, CR); g.box(0, 0, 1.84, 1.84, .025, .2, T1)
    for i in range(17):  # balustrade
        o = -.86+i*.1075
        for x, z in ((o, .86), (o, -.86), (.86, o), (-.86, o)): g.lathe(x, z, [(.014, .225), (.02, .25), (.011, .275), (.016, .3)], IV, 8)
    for x, z, w, d in ((0, .86, 1.76, .035), (0, -.86, 1.76, .035), (.86, 0, .035, 1.76), (-.86, 0, .035, 1.76)): g.box(x, z, w, d, .022, .3, IV, .005)
    g.steps(0, .9, .34, .26, .2, 0, CR, 6); g.steps(.9, 0, .34, .26, .2, 0, CR, 6, "x")
    def cruc(r, y, h, c, b=.008):  # redented square plan
        a, m, k = r, r*.78, r*.56; P = [(a, -k), (a, k), (m, k), (m, m), (k, m), (k, a), (-k, a), (-k, m), (-m, m), (-m, k), (-a, k), (-a, -k), (-m, -k), (-m, -m), (-k, -m), (-k, -a), (k, -a), (k, -m), (m, -m), (m, -k)]; g.ext(P, y, y+h, c, bev=b)
    def prang(r, y, H, det=1):
        n = [(1.0, .10), (1.06, .018), (.90, .10), (.96, .018), (.79, .10), (.85, .018), (.68, .10), (.74, .018)]; cs = [CR, T3, CR, T1, CR, T2, CR, T3]; yy = y; H0 = H; H = H*.8
        for (q, h), c in zip(n, cs): cruc(r*q, yy, h*H, c, .004); yy += h*H
        for lv, (q, h0) in enumerate(((1.0, .02), (.9, .138), (.79, .256))):  # niches + ceramic rosettes
            m = 5-lv if det else 3
            for i in range(m):
                o = (i-(m-1)/2)*r*q*1.02/m
                g.opening("z", r*q, o, y+h0*H*.8, r*.1, .05*H, ["#b8452f", "#22807a", "#b8452f"][lv], IV, 2, t=.005*(1 if det else .6), sill=False, mull=False, dep=.008); g.opening("x", r*q, o, y+h0*H*.8, r*.1, .05*H, ["#b8452f", "#22807a", "#b8452f"][lv], IV, 2, t=.005*(1 if det else .6), sill=False, mull=False, dep=.008)
        H = H0; R0 = r*.5; L = H*.5; prof = [(R0*.92, yy), (R0*1.04, yy+L*.14), (R0*1.02, yy+L*.36), (R0*.86, yy+L*.6), (R0*.56, yy+L*.82), (R0*.2, yy+L*.97), (.004, yy+L)]
        g.lathe(0, 0, prof, CR, 64, (16, .10))
        def rad(t):
            for (a, p), (b, q) in zip(prof, prof[1:]):
                if p <= yy+L*t <= q: k = (yy+L*t-p)/(q-p); return a+(b-a)*k
            return .01
        for i, t in enumerate((.04, .17, .30, .43, .55, .66, .76, .85)): R1 = rad(t); g.lathe(0, 0, [(R1*.99, yy+L*t-.012*H/1.8), (R1*1.09, yy+L*t), (R1*.99, yy+L*t+.012*H/1.8)], [T1, T3, T2][i % 3], 48, (16, .10), close=False)
        if det:
            for a in range(4):  # Garuda niches
                with g.at(0, 0, r=a*90): g.box(0, R0*1.02, R0*.62, R0*.3, L*.2, yy, CR); g.opening("z", R0*1.17, 0, yy+.01, R0*.36, L*.15, "#8f2f25", GOLD, 2, t=.008, sill=False, mull=False); g.roof(0, R0*1.0, R0*.8, R0*.5, L*.12, yy+L*.2, T2, "z", wall=GOLD, rib=.03, row=.03, amp=.004, th=.008)
        s = H*.12; g.lathe(0, 0, [(s*.32, yy+L*.94), (s*.14, yy+L*.97), (s*.26, yy+L*1.0), (s*.1, yy+L*1.04), (s*.05, yy+L+s*.9), (.0008, yy+L+s*2.1)], GOLD, 12, close=False)
        for a in range(3): 
            for q in (-1, 1): g.tube([(0, yy+L+s*(.5+a*.35), 0), (q*s*.22, yy+L+s*(.6+a*.35), -q*s*.22), (q*s*.2, yy+L+s*(.85+a*.35), -q*s*.2)], .005, GOLD, 5)
    prang(.47, .225, 2.3)
    for x, z in ((-.63, -.63), (.63, -.63), (-.63, .63), (.63, .63)):
        with g.at(x, z): prang(.165, .225, 1.02, 0)
    for x, z in ((0, .67), (.67, 0)):  # mondop gate pavilions
        with g.at(x, z, .225, swap=x > 0):
            g.box(0, 0, .26, .18, .03, 0, CR)
            for a in (-1, 1):
                for b in (-1, 1): g.cyl(a*.1, b*.062, .012, .011, .15, .03, IV, 10)
            g.box(0, 0, .25, .17, .02, .18, T3); g.roof(0, 0, .2, .32, .13, .2, T2, "z", wall=GOLD, sag=.07, ridge=GOLD, rib=.028, row=.03, amp=.004, th=.01, trim=T1); g.roof(0, 0, .14, .24, .11, .27, T1, "z", wall=GOLD, sag=.07, ridge=GOLD, rib=.028, row=.03, amp=.004, th=.01, trim=T3); g.cone(0, 0, .018, .16, .36, GOLD, 10)
def gr(g):
    """Parthenon on its rock"""
    M = "#fbf3e2"; D = "#efe2c8"
    R = random.Random(4); P = []
    for i in range(30): a = TAU*i/30; k = 1+R.uniform(-.035, .035); P.append((1.1*k*math.copysign(abs(cos(a))**.5, cos(a)), .86*k*math.copysign(abs(sin(a))**.5, sin(a))))
    for j, (q, y0, y1, c) in enumerate(((1, 0, .1, "#c2ab84:rough"), (.965, .1, .19, "#cfb98f:rough"), (.93, .19, .26, "#b9b06e:grass"))): g.ext([(x*q+R.uniform(-.012, .012), z*q+R.uniform(-.012, .012)) for x, z in P], y0, y1, c, bev=.025)
    for i in range(3): g.box(0, 0, 1.76-i*.08, 1.14-i*.08, .045, .26+i*.045, M, .006)
    y = .395; g.box(0, 0, 1.24, .62, .56, y, D)
    for i in range(9): g.box(-.56+i*.14, .311, .004, .004, .5, y+.03, "#d9c7a4")
    for f, k in (("z", .31), ("x", .62)):
        for r in range(4):
            if f == "z": g.box(0, k, 1.24, .006, .006, y+.12*r+.1, "#dccaa8", 0)
            else: g.box(k, 0, .006, .62, .006, y+.12*r+.1, "#dccaa8", 0)
    g.opening("x", .62, 0, y, .17, .4, "#5a3a2c", M, 0, t=.02, sill=False)
    nx, nz = 9, 6
    for i in range(nx):
        for q in (-1, 1): g.col(-.73+1.46*i/(nx-1), q*.445, .04, .56, y, M)
    for i in range(1, nz-1):
        for q in (-1, 1): g.col(q*.73, -.445+.89*i/(nz-1), .04, .56, y, M)
    Y = y+.56; g.box(0, 0, 1.62, 1.05, .06, Y, M, .006); g.box(0, 0, 1.6, 1.03, .085, Y+.06, "#d8693f"); g.box(0, 0, 1.68, 1.11, .025, Y+.145, M); g.box(0, 0, 1.72, 1.15, .02, Y+.17, "#2f6fc0")
    for f, L0, k, n in (("z", 1.6, .515, 17), ("x", 1.03, .8, 11)):
        for i in range(n):
            o = -L0/2+.03+(L0-.06)*i/(n-1)
            for t in (-1, 0, 1):
                if f == "z": g.box(o+t*.013, k, .009, .018, .078, Y+.063, "#3f7fd0", .002)
                else: g.box(k, o+t*.013, .018, .009, .078, Y+.063, "#3f7fd0", .002)
            if i < n-1:
                m = o+(L0-.06)/(n-1)/2
                if f == "z": g.ball(m, k, .016, Y+.1, IV, 1.2, 10)
                else: g.ball(k, m, .016, Y+.1, IV, 1.2, 10)
    y2 = Y+.19; h = .33
    for q in (1, -1):
        g.ext([(-.53, 0), (.53, 0), (0, h-.03)], q*.70, q*.72, "#2f6fc0", "zy", 0) if 0 else None
    with g.at(0, 0, y2):
        g.ext([(-.54, 0), (.54, 0), (0, h-.02)], .74, .77, "#3777c4", "zy", 0); g.ext([(-.54, 0), (.54, 0), (0, h-.02)], -.77, -.74, "#3777c4", "zy", 0)
        for i, (o, q) in enumerate(((-.34, .3), (-.25, .5), (-.15, .75), (0, 1.12), (.15, .8), (.25, .5), (.34, .3))):  # pediment figures
            hh = .2*q; g.lathe(.79, o, [(.03, .01), (.022, hh*.5), (.028, hh*.72), (.01, hh*.82)], IV, 10); g.ball(.79, o, .018, hh*.92, IV, 1.1, 10)
            if abs(o) < .3: g.tube([(.79, hh*.7, o), (.8, hh*.72, o+.045), (.8, hh*(1.0 if i % 2 else .5), o+.07)], .008, IV, 6)
        g.roof(0, 0, 1.76, 1.19, h, 0, "#d9764a:gloss", "x", ridge="#c25f38", rib=.05, row=.07, amp=.008, trim=IV, th=.03)
        for i in range(12): 
            for q in (-1, 1): g.cone(-.8+i*.1455, q*.6, .014, .04, .0, IV, 8)
        for q in (-1, 1):
            g.lathe(q*.87, 0, [(.03, h), (.012, h+.03), (.03, h+.07), (.05, h+.1), (.012, h+.17)], GOLD, 10)
            for t in (-1, 1): g.lathe(q*.87, t*.58, [(.025, .01), (.01, .03), (.028, .06), (.008, .12)], GOLD, 10)
    g.steps(.86, 0, .4, .2, .13, .26, M, 5, "x")
    for x, z, v in ((-.95, .66, 0), (-.8, .74, 1)): g.put(cypress("#4b7a4a", v), x, z, .24, .55)
    for x, z in ((.97, .55), (.6, .73), (-.3, .76), (.99, -.4)): g.put(bush("#7f9a4a", "#ffffff", 1), x, z, .24, .55)
    for x, z, a in ((-.55, .7, 20), (.35, .72, -30)): 
        with g.at(x, z, .27, tilt=RZ(90) @ RX(a)): g.cyl(0, 0, .03, .03, .1, 0, M, 16)
