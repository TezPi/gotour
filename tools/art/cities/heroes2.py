from kit import *
IV, CR = "#fffaf0", "#f7ecd4"; GAME = False
def sg(g):
    """Marina Bay Sands: three splayed towers, SkyPark with infinity pool, glass-vaulted podium"""
    base = [(-1.08, -.62), (1.08, -.62), (1.16, -.4), (1.16, .62), (1.02, .82), (-1.02, .82), (-1.16, .62), (-1.16, -.4)]
    g.ext(base, 0, .07, "#d9d2c6:stone", bev=.02); g.ext(inset(base, .06), .07, .1, "#efe9dd")
    g.box(0, .66, 1.9, .2, .012, .1, "#2fa8d8:pool")
    for i in range(15): g.box(-.93+i*.1329, .775, .02, .012, .05, .1, "#a5713f:wood", .003)
    g.box(0, .775, 1.9, .012, .01, .15, "#c98f5a:wood", .002)
    # podium: three glass vaults with white ribs
    for k in range(3):
        x0 = -.98+k*.665; w = .63; P = [(.3+.23*cos(pi*i/10), .1+.2*sin(pi*i/10)) for i in range(11)]; g.ext(P, x0, x0+w, "#5fb4d6:glass", "zy", 0, smooth=True)
        for i in range(8): x = x0+w*i/7; g.tube([(x, .1+.205*sin(pi*j/12), .3+.235*cos(pi*j/12)) for j in range(13)], .008, "#ffffff", 5)
        for a in (.25, .5, .75): g.box(x0+w/2, .3+.232*cos(pi*a), w, .008, .008, .1+.203*sin(pi*a), "#ffffff", 0)
    N = 24; H = 1.62; y0 = .1
    for tx in (-.67, 0, .67):
        zf = lambda t: .10+.17*(1-t)**2.2; zb = lambda t: -.11-.05*(1-t)**2; w = .43
        P = [(zf(i/14), y0+H*i/14) for i in range(15)]+[(zb(i/14), y0+H*i/14) for i in range(14, -1, -1)]
        g.ext(P, tx-w/2+.012, tx+w/2-.012, "#3f86b4:glass", "zy", 0, smooth=True)
        for i in range(N+1):
            t = i/N; y = y0+H*t; a, b = zb(t), zf(t); g.box(tx, (a+b)/2, w, b-a+.03, .013, y-.006, "#fbfaf6", .003)
        for q in (-1, 1):  # curved side blades
            O = [(zf(i/14)+.024, y0+H*i/14) for i in range(15)]+[(zf(i/14)-.02, y0+H*i/14) for i in range(14, -1, -1)]; g.ext(O, tx+q*w/2-.012, tx+q*w/2+.012, "#ffffff", "zy", 0)
            O = [(zb(i/14)+.02, y0+H*i/14) for i in range(15)]+[(zb(i/14)-.024, y0+H*i/14) for i in range(14, -1, -1)]; g.ext(O, tx+q*w/2-.012, tx+q*w/2+.012, "#ffffff", "zy", 0)
        for i in range(1, 7):  # room fins on the garden side
            x = tx-w/2+w*i/7; g.tube([(x, y0+H*j/10, zf(j/10)+.014) for j in range(11)], .0045, "#ffffff", 4)
        for i in range(N):
            if i % 3 == 1:
                for j in range(7): x = tx-w/2+w*(j+.5)/7; g.ball(x, zf(i/N)+.018, .012, y0+H*i/N+.014, ["#4aa354", "#6abf5a"][j % 2], .7, 6)
    # SkyPark hull
    Y = y0+H+.02; S = []
    def plan(k): 
        L = [(-1.02+2.2*i/20, .23*k*max(.001, sin(pi*min(1, (i/20)*.80+.2)))**.55) for i in range(21)]; return [(x, .0+q) for x, q in L]+[(x, .0-q) for x, q in reversed(L)]
    for (k0, a, b, c) in ((.62, 0, .03, "#cfd6da"), (.84, .03, .06, "#e6eaec"), (1.0, .06, .105, "#ffffff")): g.ext([(x*(.96+.04*k0), z) for x, z in plan(k0)], Y+a, Y+b, c, bev=.01)
    top = Y+.105; g.ext(inset(plan(1), .025), top, top+.006, "#c99a6a:wood", bev=0)
    g.box(-.12, .135, 1.25, .085, .012, top, "#ffffff", .003); g.box(-.12, .14, 1.22, .07, .013, top+.002, "#22b7e6:pool", .002)
    for i in range(9): g.put(palm("#4a9f48", i), -.8+i*.21, -.05-(i % 2)*.05, top, .24, i*50)
    for i in range(12): g.put(bush("#58ab50", None, i), -.85+i*.16, -.13, top, .42)
    for i in range(10): 
        x = -.68+i*.125; g.box(x, .075, .05, .022, .012, top+.006, IV, .003); g.cyl(x+.03, .06, .003, .003, .06, top, IV, 6); g.cone(x+.03, .06, .032, .02, top+.055, ["#e0384a", "#ffffff"][i % 2], 10)
    g.cyl(.72, -.02, .1, .1, .05, top, "#dfe7ea", 28); g.cyl(.72, -.02, .115, .115, .015, top+.05, "#e0384a", 28); g.ringwin(.72, -.02, .1, top+.008, 14, .032, .034, GLASS, None, 0)
    for i in range(24): 
        t = i/23; x, z = plan(1)[int(t*20)]; g.cyl(x*.985, z-.02, .003, .003, .05, top, IV, 5)
    for x, z, v in ((-1.03, .5, 0), (-1.03, .2, 1), (1.05, .5, 2), (1.05, .15, 0), (1.05, -.25, 1), (-1.03, -.2, 2)): g.put(palm("#4a9f48", v), x, z, .1, .62, v*70)
    for i in range(10): g.put(bush("#4f9f4a", ["#e0589c", "#ffffff"][i % 2], i), -.9+i*.2, .57, .1, .42)
def ind(g):
    """Taj Mahal with charbagh pool"""
    M, S2, IN = "#fffaf2", "#f0e2d0", "#c9a88c"; R = "#c4633f"
    g.box(0, 0, 2.06, 2.06, .06, 0, R+":stone"); g.box(0, 0, 1.98, 1.98, .02, .06, "#e08a5c"); y = .08
    g.box(0, -.12, 1.66, 1.66, .17, y, M); g.box(0, -.12, 1.7, 1.7, .02, y+.17, S2); g.wins(0, -.12, 1.66, 1.66, y+.01, .15, 13, 13, 1, "#d8bda6", M, 2, fill=.62, hf=.8, base=.05, sill=False, mull=False, dep=.008)
    # pool axis
    g.box(0, .87, .16, .3, .015, y, M, .003); g.box(0, .87, .11, .26, .016, y+.001, "#36a9cf:pool", 0)
    for i in range(3):
        for q in (-1, 1): g.put(cypress("#3f7d45", i), q*.14, .77+i*.1, y, .3)
    for q in (-1, 1): 
        g.box(q*.55, .87, .7, .26, .012, y, "#7fbf56:grass", .004)
        for i in range(5): g.put(bush("#5aa34e", ["#ff6f9c", "#ffb02e"][i % 2], i), q*(.3+i*.13), .87+(i % 2)*.05, y+.01, .5)
    z0 = -.12; Y = y+.19; b = .52; ch = .15
    pl = [(b, -b+ch), (b, b-ch), (b-ch, b), (-b+ch, b), (-b, b-ch), (-b, -b+ch), (-b+ch, -b), (b-ch, -b)]
    H = .62; g.ext([(x, z+z0) for x, z in pl], Y, Y+H, M, bev=.008); g.ext([(x*1.03, z*1.03+z0) for x, z in pl], Y+H, Y+H+.025, S2)
    for i in range(8):
        a = pl[i]; c = pl[(i+1) % 8]
        for k in range(1, 9): t = k/9; g.lathe(a[0]+(c[0]-a[0])*t, z0+a[1]+(c[1]-a[1])*t, [(.012, Y+H+.025), (.018, Y+H+.045), (.004, Y+H+.07)], M, 8)
    for a in range(4):
        with g.at(0, z0, r=a*90):
            # pishtaq
            w = .42; g.box(0, b+.005, w, .07, H+.12, Y, M); g.box(0, b+.005, w+.02, .085, .025, Y+H+.12, S2)
            for q in (-1, 1): g.cyl(q*(w/2), b+.04, .018, .016, H+.16, Y, M, 10); g.onion(q*(w/2), b+.04, .024, Y+H+.16, M, 2, fin=None, n=12); g.finial(q*(w/2), b+.04, Y+H+.2, .05)
            F = b+.04
            for t, cc in ((.0, "#d9a94e"), (.012, M)): g.opening("z", F, 0, Y+.0, w*.74-t*2, H*.9-t, cc, M, 2, t=.012, sill=False, mull=False, dep=.012+t*.3)
            g.opening("z", F+.004, 0, Y, w*.6, H*.8, "#e4cdb8", None, 2, sill=False); g.opening("z", F+.007, 0, Y, w*.36, H*.42, "#5b4a63", "#d9a94e", 2, t=.008, sill=False, mull=False, dep=.004)
            g.opening("z", F+.007, 0, Y+H*.47, w*.3, H*.2, "#6d5b74", "#d9a94e", 2, t=.006, sill=False, mull=False, dep=.004)
            for r in range(8): g.ball(-w*.42, F+.001, .008, Y+.06+r*.08, ["#c4633f", "#3f8f7f"][r % 2], 1, 6); g.ball(w*.42, F+.001, .008, Y+.06+r*.08, ["#c4633f", "#3f8f7f"][r % 2], 1, 6)
            for q in (-1, 1):
                for lv in (0, 1): g.opening("z", b, q*.29, Y+.03+lv*.3, .1, .24, "#b99fa0", "#fffdf8", 2, t=.012, sill=False, mull=False); g.opening("z", b+.003, q*.29, Y+.03+lv*.3, .055, .15, "#5b4a63", None, 2, sill=False)
        with g.at(0, z0, r=45+a*90):
            d = (b-ch/2)*1.4142
            for lv in (0, 1): g.opening("z", d, 0, Y+.03+lv*.3, .11, .24, "#b99fa0", "#fffdf8", 2, t=.012, sill=False, mull=False); g.opening("z", d+.003, 0, Y+.03+lv*.3, .06, .15, "#5b4a63", None, 2, sill=False)
    top = Y+H+.025
    def chh(x, z, y, r):
        g.cyl(x, z, r*1.15, r*1.15, .015, y, S2, 16)
        for i in range(8): g.cyl(x+cos(TAU*i/8+.39)*r*.85, z+sin(TAU*i/8+.39)*r*.85, r*.11, r*.1, r*1.0, y+.015, M, 8)
        g.lathe(x, z, [(r*1.0, y+.015+r), (r*1.45, y+.02+r), (r*1.0, y+.03+r*1.1)], M, 20); g.onion(x, z, r*1.0, y+.03+r*1.1, M, 1.75, n=24)
    for x in (-1, 1):
        for z in (-1, 1): chh(x*.34, z0+z*.34, top, .085)
    g.cyl(0, z0, .31, .3, .16, top, M, 48); g.ring(0, z0, .28, .315, top+.15, "#d9a94e", .012); g.ringwin(0, z0, .31, top+.03, 20, .05, .09, "#cdb4a6", M, 2, t=.005)
    g.onion(0, z0, .35, top+.165, M, 2.05, n=64, fin=None); dt = top+.165+.35*2.05
    g.lathe(0, z0, [(.10, dt-.085), (.075, dt-.03), (.03, dt-.0)], "#ead9c0", 24, (12, .2)); g.finial(0, z0, dt-.02, .3)
    for x in (-1, 1):
        for z in (-1, 1):
            a, c = x*.76, z0+z*.76; g.cyl(a, c, .085, .085, .04, Y, S2, 16); g.lathe(a, c, [(.068, Y+.04), (.05, Y+.94)], M, 24)
            for yy in (.32, .62, .92): g.lathe(a, c, [(.05, Y+yy), (.085, Y+yy+.03), (.085, Y+yy+.05), (.05, Y+yy+.05)], S2, 24); g.ringwin(a, c, .058, Y+yy-.15, 6, .02, .05, "#8a7486", None, 1)
            chh(a, c, Y+.97, .05)
def au(g):
    """Sydney Opera House: ribbed tile shells over glass mouths on a granite podium"""
    W, W2 = "#fffdf7:gloss", "#ece3d2:gloss"
    pod = [(-1.1, .86), (.72, .86), (1.12, .5), (1.12, -.5), (.72, -.86), (-1.1, -.86)]
    g.ext(pod, 0, .1, "#c98f74:stone", bev=.015); g.ext(inset(pod, .07), .1, .2, "#dba68a:stone", bev=.012); g.ext(inset(pod, .13), .2, .235, "#ecc4aa:stone", bev=.008)
    for i in range(30): o = -1.02+i*.058; g.box(o, .861, .007, .006, .07, .015, "#a8705a", 0); g.box(o, .792, .007, .006, .06, .12, "#b87f66", 0)
    for i in range(16): g.box(1.121, -.44+i*.058, .006, .007, .07, .015, "#a8705a", 0)
    g.box(-.2, .79, 1.3, .004, .03, .145, "#3b4f66:glass", 0)
    def shell(x, w, h, ln, lean=.34, rev=1):
        """ridge from tail to apex; ribs fan from the two pedestals"""
        y = .235; Rg = lambda s: Vector((x-ln+(ln+lean*h)*(s**.82), y+h*(1-(1-s)**1.9), 0)); ns, nt = 22, 10; rims = []
        for sg in (1, -1):
            B = Vector((x, y, sg*w/2)); rows = []
            for i in range(ns+1):
                s = i/ns; r = Rg(s); m = B.lerp(r, .5)+Vector((-.10*h*s, .13*h*(.4+s), sg*(.40*w*(1-.45*s)))) ; rows.append([(1-t)**2*B+2*t*(1-t)*m+t*t*r for t in [k/nt for k in range(nt+1)]])
            for i in range(ns):  # tile lids alternate two glazes, raised like ribs
                off = 0 if GAME else .004 if i % 2 else 0; k = nt+1; F = [[j, j+1, k+j+1, k+j] for j in range(nt)]; end = rows[i+1]
                if GAME: end = [p.lerp(q, .8) for p, q in zip(*rows[i:i+2])]; g.add(end+rows[i+1], F if sg < 0 else [f[::-1] for f in F], "#d3c4a6", True)  # a step this small would glitter: draw its line
                V = [p+Vector((0, off, sg*off)) for q in (rows[i], end) for p in q]; g.add(V, F if sg < 0 else [f[::-1] for f in F], W2 if i % 5 == 4 else W, True)
            rims.append(rows[-1]); g.tube(rows[-1], .012, "#fffdf7", 6); g.tube([r[-1] for r in rows], .010, "#f4ecde", 6)
            low = [r[k] for r in rows[:1] for k in range(nt+1)]; g.tube(low, .008, "#e8dcc8", 5)
            g.box(x, sg*w/2, .07, .05, .05, y-.005, "#e4d3c0", .008)
        # glass mouth, set back
        L, Rr = rims; bk = Vector((-.07, 0, 0)); m = 9
        for k in range(nt):
            a, b = L[k], Rr[k]; c, d = L[k+1], Rr[k+1]; bow = lambda t: Vector((.05*sin(pi*t), 0, 0))
            V = [a.lerp(b, t/m)*1+bk+bow(t/m) for t in range(m+1)]+[c.lerp(d, t/m)+bk*.8+bow(t/m) for t in range(m+1)]; g.add(V, [[i, i+1, m+2+i, m+1+i] for i in range(m)], "#4f8fc0:glass", True)
        for t in range(1, m): g.tube([L[k].lerp(Rr[k], t/m)+bk*(1-.02*k)+Vector((.05*sin(pi*t/m)+.004, 0, 0)) for k in range(nt+1)], .004, "#c9a06a", 4)
        for k in (2, 4, 6, 8): g.tube([L[k].lerp(Rr[k], t/m)+bk*(1-.02*k)+Vector((.05*sin(pi*t/m)+.005, 0, 0)) for t in range(m+1)], .0035, "#c9a06a", 4)
    with g.at(0, -.36, r=4):
        shell(-.42, .40, .52, .56); shell(.02, .46, .84, .84); shell(.42, .42, .62, .66); shell(.74, .34, .42, .50)
    with g.at(0, .32, r=-5):
        shell(-.46, .44, .60, .60); shell(.00, .54, 1.06, .96); shell(.44, .48, .76, .74); shell(.80, .38, .48, .54)
    with g.at(-.82, .56, r=20): g.M = g.M @ T(0, .1, 0) @ Matrix.Scale(.5, 4); shell(-.1, .5, .55, .6); shell(.3, .4, .4, .5)
    for i in range(9): g.lathe(-1.0+i*.21, .825, [(.007, .1), (.007, .17)], "#5a6570", 6); g.ball(-1.0+i*.21, .825, .013, .175, "#fff1c2:glow", 1, 8)
    for i in range(6): g.cone(-.55+i*.17, .70, .03, .02, .275, IV, 10); g.cyl(-.55+i*.17, .70, .003, .003, .05, .235, IV, 6)
def ae(g):
    """Burj Khalifa over the fountain lake"""
    GLA, ST = "#4f93c4:glass", "#eef3f6:metal"
    g.cyl(0, 0, 1.06, 1.06, .05, 0, "#e9d6ac:stone", 72); g.cyl(0, 0, 1.0, 1.0, .02, .05, "#fbf1d8", 72); g.ring(0, 0, .60, .90, .055, "#22b4d8:pool", .018); g.ring(0, 0, .89, .92, .06, IV, .03); g.ring(0, 0, .58, .61, .06, IV, .03)
    for i in range(36):  # fountains
        a = TAU*i/36; r = .75; h = .16+.12*abs(sin(a*3)); d = (cos(a), sin(a)); g.tube([(d[0]*(r+(t-.5)*.12), .075+h*4*t*(1-t), d[1]*(r+(t-.5)*.12)) for t in [k/8 for k in range(9)]], .006, "#f2fcff", 5, r1=.003)
    for i in range(3): 
        a = math.radians(45+120*i); g.box(cos(a)*.75, sin(a)*.75, .01, .01, .01, .05, IV)
        with g.at(0, 0, r=-math.degrees(a)): g.box(.75, 0, .34, .1, .02, .066, "#f3e6c8", .004)
    def shaft(x, z, r, y0, y1):
        g.lathe(x, z, [(r, y0), (r, y1)], GLA, 36, (18, .07)); n = max(2, round((y1-y0)/.036))
        for i in range(n+1): y = y0+(y1-y0)*i/n; g.lathe(x, z, [(r*.98, y), (r*1.045, y+.003), (r*1.045, y+.008), (r*.98, y+.011)], ST, 36, close=False)
        for i in range(12): a = TAU*i/12; g.cyl(x+cos(a)*r*1.02, z+sin(a)*r*1.02, .0045, .0045, y1-y0+.01, y0, ST, 5)
        g.cyl(x, z, r*1.05, r*1.02, .018, y1, "#ffffff", 36); g.cyl(x, z, r*.6, r*.55, .02, y1+.018, ST, 20)
    y0 = .07; hs = [[.55, .95, 1.50], [.72, 1.18, 1.72], [.42, 1.36, 1.94]]
    for w in range(3):
        a = math.radians(45+120*w); d = (cos(a), sin(a))
        for j, rr in enumerate((.40, .27, .14)): shaft(d[0]*rr, d[1]*rr, (.095, .105, .115)[j], y0, y0+hs[w][j])
        g.box(d[0]*.45, d[1]*.45, .16, .16, .1, y0, "#fbf1d8")
    shaft(0, 0, .135, y0, 2.18); shaft(0, 0, .105, 2.2, 2.42); shaft(0, 0, .075, 2.44, 2.62); g.lathe(0, 0, [(.05, 2.64), (.04, 2.74), (.026, 2.75), (.022, 2.9), (.012, 2.91), (.0008, 3.2)], ST, 16)
    for i in range(18):
        a = TAU*(i+.5)/18; g.put(palm("#4a9f56", i), cos(a)*.965, sin(a)*.965, .07, .5, i*40)
    for i in range(15): a = TAU*i/15+.1; g.put(bush("#5fae55", ["#e0589c", "#ffffff", None][i % 3], i), cos(a)*.52, sin(a)*.52, .07, .5)
def br(g):
    """Cristo Redentor on Corcovado"""
    n, m = 72, 26; V = []; F = []; H = 1.12
    def ht(a, t): return H*(1-t)**.0
    for j in range(m+1):
        t = j/m
        for i in range(n):
            a = TAU*i/n; y = H*(t**1.12); r = (.98*(1-t)**.78+.17); q = 1+.22*noise.noise((cos(a)*1.7, y*1.6, sin(a)*1.7))+.09*noise.noise((cos(a)*5, y*5, sin(a)*5+3)); r = r*(q if t < .93 else 1+(q-1)*(1-t)/.07); r = min(r, 1.1); V.append((cos(a)*r, y, sin(a)*r))
    rock_, gr = [], []
    for j in range(m):
        for i in range(n):
            f = [j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i][::-1]; a = TAU*i/n; s = noise.noise((cos(a)*2.2+7, j*.12, sin(a)*2.2)); (rock_ if (j > m*.84) else gr).append(f)
    g.add(V, gr, "#4fa046:grass", True); g.add(V, rock_, "#8f8273:rough", True); g.disc(0, 0, .18, H, "#8f8273:rough")
    R = random.Random(8); cs = ["#3f9445", "#57ad4b", "#2f7f3f", "#6bbb52"]
    for k in range(330):
        a = R.random()*TAU; t = R.random()**1.2*.86; j = int(t*m); i = int(a/TAU*n) % n; s = noise.noise((cos(a)*2.2+7, j*.12, sin(a)*2.2)); p = V[j*n+i]
        g.put(bush(cs[k % 4], "#ffd84d" if k % 23 == 0 else None, k), p[0], p[2], p[1]-.02, R.uniform(.75, 1.35), R.random()*360)
    for k in range(26): a = R.random()*TAU; t = R.uniform(.05, .7); p = V[int(t*m)*n+int(a/TAU*n) % n]; g.put(rock('#9a8d7c', k), p[0], p[2], p[1]-.02, R.uniform(1., 1.9), R.random()*360)
    # cog railway
    pr = []
    for i in range(60):
        t = i/59; a = .2+t*2.3; r = 1.0*(1-t)**.62+.2; pr.append(Vector((cos(a)*r, .1+(H-.1)*t**1.0, sin(a)*r)))
    for i in range(0, 59): d = (pr[i+1]-pr[i]).normalized(); s = d.cross(Vector((0, 1, 0))).normalized()*.028; g.add([pr[i]-s*1.6, pr[i]+s*1.6, pr[i+1]+s*1.6, pr[i+1]-s*1.6], [[0, 1, 2, 3]], "#d9c49a")
    for q in (-1, 1): g.tube([p+(pr[min(i+1, 59)]-pr[max(i-1, 0)]).normalized().cross(Vector((0, 1, 0))).normalized()*.022*q+Vector((0, .014, 0)) for i, p in enumerate(pr)], .005, "#5b5f68", 5)
    for i in range(0, 59, 1): d = (pr[i+1]-pr[i]).normalized(); s = d.cross(Vector((0, 1, 0))).normalized()*.032; g.tube([pr[i]-s+Vector((0, .006, 0)), pr[i]+s+Vector((0, .006, 0))], .006, "#7a5236", 4)
    for k in (23, 27):
        p, q = pr[k], pr[k+1]; d = (q-p).normalized(); yaw = math.degrees(math.atan2(-d.z, d.x)); pit = math.degrees(math.asin(d.y))
        with g.at(p.x, p.z, p.y+.02, r=yaw, tilt=RZ(pit)): g.box(0, 0, .15, .075, .075, .01, "#d8352f"); g.box(0, 0, .13, .078, .03, .04, GLASS, 0); g.box(0, 0, .155, .08, .015, .085, IV)
    # terrace, pedestal
    g.cyl(0, 0, .3, .3, .05, H-.03, "#e6dccb:stone", 40); g.ring(0, 0, .275, .3, H+.06, IV, .012)
    for i in range(28): a = TAU*i/28; g.cyl(cos(a)*.288, sin(a)*.288, .006, .006, .045, H+.02, IV, 6)
    with g.at(0, 0, H+.02, r=45):
        g.steps(0, .1, .16, .14, .05, 0, "#efe6d6", 4); S = "#f6f1e6:stone"; g.box(0, 0, .2, .2, .035, 0, S); g.box(0, 0, .165, .165, .16, .035, S); g.box(0, 0, .19, .19, .02, .195, S); g.opening("z", .0825, 0, .035, .05, .09, "#5a4a42", S, 1, t=.008, sill=False, mull=False)
        y = .215; k = 1.06; N = 40
        def sec(y1, rx, rz, fold=0, cz=0, ph=0): return [(cos(TAU*i/N)*rx*(1+fold*sin(TAU*i/N*9+ph)), y+y1*k, cz+sin(TAU*i/N)*rz*(1+fold*sin(TAU*i/N*9+ph))) for i in range(N)]
        g.loft([sec(0, .105, .085, .10), sec(.06, .10, .08, .10), sec(.2, .092, .072, .09, 0, .3), sec(.36, .088, .066, .07, 0, .6), sec(.5, .09, .064, .05, 0, .8), sec(.6, .098, .062, .03), sec(.68, .094, .056, .01), sec(.715, .06, .04), sec(.74, .032, .032)], S)
        for q in (-1, 1):  # arms, draped sleeves
            A = []; 
            for i in range(9): t = i/8; A.append([(q*(.05+.40*t), y+k*(.655+.012*t)+cos(b)*.036*(1-.35*t)*(1 if cos(b) > 0 else 1+1.9*max(0, 1-abs(t-.45)*1.7)), sin(b)*.036*(1-.3*t)) for b in [TAU*j/16 for j in range(16)]])
            g.loft(A if q < 0 else [a[::-1] for a in A], S); g.ball(q*.485, 0, .022, y+k*.668, S, .8, 12); g.box(q*.51, .0, .05, .03, .014, y+k*.660, S, .004); g.tube([(q*.49, y+k*.668, .015), (q*.505, y+k*.68, .034)], .006, S, 6)
        g.tube([(-.07, y+k*.62, .058), (0, y+k*.48, .074), (.06, y+k*.36, .068), (.085, y+k*.2, .05)], .012, S, 7); g.tube([(-.05, y+k*.66, .052), (.02, y+k*.5, .073), (.07, y+k*.42, .058)], .009, S, 7)
        hy = y+k*.80; g.ball(0, .004, .043, hy, S, 1.22, 24); g.ball(0, -.012, .049, hy+.008, S, 1.12, 24)
        for q in (-1, 1): g.tube([(q*.03, hy+.03, 0), (q*.046, hy-.02, .004), (q*.044, hy-.07, .012)], .016, S, 8)
        g.ball(0, .032, .018, hy-.036, S, 1.3, 12); g.ball(0, .046, .006, hy+.002, S, 1.6, 8)
def no(g):
    """Borgund stave church in snow"""
    W, W2, RF, SN = "#a5633a:wood", "#7f4a2b:wood", "#6a4c48:wood", "#f6faff:snow"
    P = [(cos(TAU*i/40)*1.04*(1+.04*sin(i*2.1)), sin(TAU*i/40)*.92*(1+.04*sin(i*1.7+1))) for i in range(40)]; g.ext(P, 0, .07, "#8f9bab:stone", bev=.02); g.ext([(x*.97, z*.97) for x, z in P], .07, .12, SN, bev=.04)
    y = .115; g.box(0, 0, 1.42, .98, .06, y, "#8b8f98:stone")
    def body(w, d, y, h, n, m, cc=W):
        g.box(0, 0, w, d, h, y, cc)
        for i in range(n+1):
            for q in (-1, 1): g.box(-w/2+w*i/n, q*d/2, .012, .014, h, y, W2, .002)
        for i in range(m+1):
            for q in (-1, 1): g.box(q*w/2, -d/2+d*i/m, .014, .012, h, y, W2, .002)
    def hroof(w, d, y, h, hip, seed, cx=0, cz=0, sag=.05):
        g.roof(cx, cz, w, d, h, y, RF, "x", hip=hip, sag=sag, rib=.05, row=.045, amp=.004, ridge="#3a2a2c"); a, b, r = w/2, d/2, w/2-hip
        g.snow((cx-a, y, cz+b), (cx+a, y, cz+b), (cx+r, y+h, cz), (cx-r, y+h, cz), .5, seed); g.snow((cx+a, y, cz+b), (cx+a, y, cz-b), (cx+r, y+h, cz), (cx+r, y+h, cz), .42, seed+1)
    def groof(w, d, y, h, seed, lo=.5, wall=W, sag=.06, along="x"):
        g.roof(0, 0, w, d, h, y, RF, along, wall=wall, sag=sag, rib=.05, row=.045, amp=.004, ridge="#3a2a2c", trim="#5a3324")
        if along == "x": g.snow((-w/2, y, d/2), (w/2, y, d/2), (w/2, y+h, 0), (-w/2, y+h, 0), lo, seed)
        else: g.snow((-w/2, y, d/2), (-w/2, y, -d/2), (0, y+h, -d/2), (0, y+h, d/2), lo, seed); g.snow((w/2, y, d/2), (w/2, y, -d/2), (0, y+h, -d/2), (0, y+h, d/2), lo, seed+1)
    # ambulatory gallery with arcades
    body(1.28, .84, y+.06, .22, 16, 11, "#955632:wood"); g.wins(0, 0, 1.28, .84, y+.1, .18, 14, 9, 1, "#2b1a18", "#8f5a34", 1, fill=.62, hf=.85, base=.05, sill=False, mull=False)
    hroof(1.52, 1.08, y+.28, .22, .28, 3)
    body(1.04, .6, y+.42, .2, 12, 7); g.wins(0, 0, 1.04, .6, y+.47, .14, 9, 5, 1, "#ffcf7a:glow", "#8f5a34", 1, fill=.36, hf=.62, base=.2, sill=False, mull=False)
    groof(1.22, .82, y+.60, .46, 7, .52)
    def dragon(x, yy, z, s, r):
        with g.at(x, z, yy, s, r): g.tube([(-.03, -.02, 0), (.02, .03, 0), (.05, .09, 0), (.055, .15, 0), (.09, .19, 0), (.135, .175, 0)], .014, "#3a2320", 7, r1=.006); g.tube([(.06, .15, 0), (.035, .19, 0), (.045, .22, 0)], .006, "#3a2320", 5); g.tube([(.095, .185, 0), (.125, .205, 0)], .005, "#b5392f", 5)
    dragon(.6, y+1.05, 0, 1, 0); dragon(-.6, y+1.05, 0, 1, 180)
    with g.at(0, 0):  # turret tiers
        body(.44, .44, y+.92, .24, 6, 6); g.wins(0, 0, .44, .44, y+.98, .16, 3, 3, 1, "#ffcf7a:glow", "#8f5a34", 1, fill=.36, hf=.7, base=.1, sill=False, mull=False)
        def spire(w, y0, h, s, lo): 
            g.pyr(0, 0, w, w, h, y0, RF, sag=.10, rib=.045, row=.04, amp=.004, trim="#3a2a2c"); a = w/2
            g.snow((-a, y0, a), (a, y0, a), (0, y0+h, 0), (0, y0+h, 0), lo, s); g.snow((a, y0, a), (a, y0, -a), (0, y0+h, 0), (0, y0+h, 0), lo, s+1)
        spire(.64, y+1.15, .34, 11, .45); body(.24, .24, y+1.34, .16, 4, 4); g.wins(0, 0, .24, .24, y+1.38, .11, 2, 2, 1, "#ffcf7a:glow", "#8f5a34", 1, fill=.4, hf=.7, base=.1, sill=False, mull=False); spire(.36, y+1.49, .62, 15, .6); g.finial(0, 0, y+2.08, .17)
    # front porch (+z) and apse (+x)
    with g.at(0, .56):
        g.box(0, 0, .3, .26, .06, y, "#8b8f98:stone"); body(.24, .2, y+.06, .24, 4, 4); g.opening("z", .1, 0, y+.06, .1, .19, "#b5392f:wood", "#d9a24e", 1, t=.012, sill=False, mull=True)
        with g.at(0, 0): groof(.36, .32, y+.29, .26, 21, .45, along="z")
        dragon(0, y+.53, .15, .6, -90); g.steps(0, .13, .22, .1, .06, y, "#9aa0aa", 3)
    with g.at(.74, 0): g.lathe(0, 0, [(.2, y), (.2, y+.42)], W, 24, a0=-pi/2, a1=pi/2, close=False); g.lathe(0, 0, [(.25, y+.42), (.12, y+.55), (.002, y+.72)], RF, 24, close=False); g.lathe(0, 0, [(.17, y+.52), (.10, y+.6), (.002, y+.735)], SN, 24, close=False); g.finial(0, 0, y+.71, .1)
    for i, (x, z) in enumerate(((-.92, .35), (-.8, .62), (.92, .42), (.78, .66), (-.95, -.2), (.98, -.3))): g.put(pine("#3f7a58", True, i), x, z, .11, .72+.1*(i % 3), i*30)
    for i in range(7): g.box(-.5+i*.05, .82, .012, .012, .07, y, W, .002)
    g.box(-.35, .82, .32, .01, .012, y+.045, W, .002)
def mx(g):
    """El Castillo, Chichen Itza"""
    L1, L2, D = "#ecc98f:stone", "#f7deb0:stone", "#b98650"; n = 9; W0, W1, H = 1.92, .78, 1.26; g.box(0, 0, 2.06, 2.06, .03, 0, "#d9b47c:stone")
    y = .03; hh = H/n
    for i in range(n):
        w = W0+(W1-W0)*i/n; g.frus(0, 0, w, w, w-.035, w-.035, hh*.8, y, L1, .035); g.box(0, 0, w-.01, w-.01, hh*.2, y+hh*.8, L2, .008)
        m = 7-i//2
        for f in ("z", "x"):
            for q in (-1, 1):
                for j in range(m):  # recessed-panel relief either side of the stair
                    a = .24; b = w/2-.05; o = q*(a+(b-a)*(j+.5)/m); pw = (b-a)/m*.62
                    if pw <= .01: continue
                    if f == "z": g.box(o, w/2-.012, pw, .012, hh*.5, y+hh*.16, "#dcb277", .003)
                    else: g.box(w/2-.012, o, .012, pw, hh*.5, y+hh*.16, "#dcb277", .003)
        y += hh
    N = 34; run = (W0-W1)/2+.09
    for a in range(4):
        with g.at(0, 0, .03, r=a*90):
            z1 = W1/2-.03
            for i in range(N): q = run*(1-i/N); g.box(0, z1+q/2, .32, q, H/N, H*i/N, "#fbe6bd:stone" if i % 2 else "#f2d5a0:stone", .003)
            for q in (-1, 1):
                V = [(q*.17-.022, 0, z1+run+.05), (q*.17+.022, 0, z1+run+.05), (q*.17+.022, 0, z1), (q*.17-.022, 0, z1), (q*.17-.022, .05, z1+run+.02), (q*.17+.022, .05, z1+run+.02), (q*.17+.022, H+.035, z1), (q*.17-.022, H+.035, z1)]; g.hexa(V, "#d9704a:stone")
                with g.at(q*.17, z1+run+.06):  # feathered serpent
                    g.box(0, .02, .062, .11, .04, 0, "#e9c792:stone", .01); g.box(0, .015, .06, .10, .035, .05, "#e9c792:stone", .012); g.box(0, .055, .044, .05, .012, .038, "#c2412d", .003); g.ball(-.026, 0, .012, .085, "#2f9d93", 1, 8); g.ball(.026, 0, .012, .085, "#2f9d93", 1, 8)
                    for t in (-1, 0, 1): g.tube([(t*.02, .07, -.03), (t*.03, .12, -.06)], .008, ["#2f9d93", "#d9377c", "#f0a92e"][t+1], 5)
    Y = .03+H; g.box(0, 0, .74, .74, .03, Y, L2); g.box(0, 0, .54, .54, .28, Y+.03, L1)
    for f, k in (("z", .27), ("x", .27)):
        for o, c in ((-.13, 0), (0, 1), (.13, 0)): g.opening(f, k, o, Y+.03, .075, .19, "#5a2f26", L2, 0, t=.014, sill=False, mull=False)
        for i in range(9):
            o = -.24+i*.06
            if f == "z": g.box(o, k+.004, .034, .014, .034, Y+.245, ["#d9377c", "#22a5a0", "#f0a92e"][i % 3], .004)
            else: g.box(k+.004, o, .014, .034, .034, Y+.245, ["#d9377c", "#22a5a0", "#f0a92e"][i % 3], .004)
    g.box(0, 0, .60, .60, .03, Y+.31, "#d9704a:stone"); g.box(0, 0, .56, .56, .05, Y+.34, L2); g.box(0, 0, .62, .62, .022, Y+.39, "#22a5a0")
    for i in range(7):
        o = -.27+i*.09
        for x, z in ((o, .285), (.285, o), (o, -.285), (-.285, o)): g.frus(x, z, .045, .02, .02, .02, .06, Y+.41, L2, .003); 
    for x in (-1, 1):
        for z in (-1, 1): g.flag(x*.33, z*.33, Y+.03, .5, ["#d9377c", "#22a5a0"][x*z > 0], None, .13)
    for x, z in ((.55, .97), (-.55, .97), (.97, .55), (.97, -.55)): g.lathe(x, z, [(.035, .03), (.05, .06), (.055, .1), (.04, .105)], "#c2683f", 14); g.ball(x, z, .028, .12, "#ffb02e:glow", 1.4, 8)
    for i, (x, z) in enumerate(((-.93, .93), (.93, -.93), (.92, .92))):
        for k in range(11): a = TAU*k/11; g.add([(x-.012*sin(a), .035, z+.012*cos(a)), (x+.012*sin(a), .035, z-.012*cos(a)), (x+cos(a)*.10, .035+.07+.03*(k % 2), z+sin(a)*.10)], [[0, 1, 2]], ["#5fae78:leaf", "#86c796:leaf"][k % 2])
def tr(g):
    """Hagia Sophia"""
    P1, IV2, LD, PK = "#e08f6c", "#f9ead4", "#7f93b0:metal", "#c9705a"
    g.box(0, 0, 2.08, 1.94, .05, 0, "#dccbb0:stone"); g.box(0, 0, 2.0, 1.86, .015, .05, "#efe2cb"); y = .06; FL = (16, .035)
    def dome(x, z, r, yy, sq=.9, n=16, fin=True):
        g.dome(x, z, r, yy, LD, sq, (n, .035)); 
        if fin: g.finial(x, z, yy+r*sq-.005, r*.42+.03)
    def band(w, d, yy, x=0, z=0): g.box(x, z, w+.03, d+.03, .02, yy, IV2, .005)
    def mina(x, z, h, brick=False):
        c = "#cf7a5c" if brick else IV2; g.box(x, z, .17, .17, .34, y, c); g.pyr(x, z, .17, .17, .1, y+.34, c, rib=.1, row=.1, amp=.0); g.lathe(x, z, [(.058, y+.38), (.048, h)], c, 24, (12, .06))
        for yy in (.52, .76): 
            q = y+h*yy; g.lathe(x, z, [(.05, q), (.07, q+.03), (.09, q+.045), (.09, q+.05)], IV2, 24, close=False); g.ring(x, z, .082, .09, q+.05, IV2, .04, 20); g.lathe(x, z, [(.09, q+.05), (.05, q+.051)], "#d9c7ac", 20, close=False)
        g.ringwin(x, z, .05, h-.08, 8, .015, .05, "#6d5b66", None, 1); g.lathe(x, z, [(.06, h), (.062, h+.015), (.035, h+.18), (.0008, h+.36)], LD, 20, close=False); g.finial(x, z, h+.34, .1)
    for x, z, b in ((-.9, -.8, 0), (.9, -.8, 1), (-.9, .8, 0), (.9, .8, 0)): mina(x, z, 1.72, b)
    g.box(0, 0, 1.52, 1.34, .42, y, P1); g.wins(0, 0, 1.52, 1.34, y+.02, .2, 11, 10, 1, "#6a4a52", IV2, 1, fill=.44, hf=.72, base=.1, mull=False); g.wins(0, 0, 1.52, 1.34, y+.23, .17, 15, 13, 1, "#6a4a52", IV2, 1, fill=.42, hf=.68, base=.12, mull=False, sill=False); band(1.52, 1.34, y+.42); band(1.5, 1.32, y+.215)
    for i in range(4):  # massive buttresses
        x = (-.6, -.24, .24, .6)[i]; g.box(x, .73, .13, .16, .48, y, PK if i % 3 else "#d98363"); g.slope((x-.075, y+.48, .82), (x+.075, y+.48, .82), (x+.075, y+.56, .64), (x-.075, y+.56, .64), LD, rib=.04, row=.05, amp=.004)
    for z in (-.42, 0, .42): g.box(.83, z, .16, .13, .48, y, PK); g.slope((.92, y+.48, z+.075), (.92, y+.48, z-.075), (.74, y+.56, z-.075), (.74, y+.56, z+.075), LD, rib=.04, row=.05, amp=.004)
    # narthex door + portal
    g.box(0, .75, .3, .2, .3, y, IV2); g.opening("z", .85, 0, y, .13, .22, "#7a3f2e:wood", "#d9a24e", 1, t=.016, sill=False); g.roof(0, .75, .36, .26, .1, y+.3, LD, "z", wall=IV2, rib=.04, row=.05, amp=.004); g.steps(0, .85, .26, .08, .03, .05, IV2, 2)
    Y = y+.44
    for x, z in ((-.6, .52), (.6, .52), (-.6, -.52), (.6, -.52)): g.cyl(x, z, .125, .125, .07, Y, IV2, 28); g.ringwin(x, z, .125, Y+.015, 10, .025, .04, "#6a4a52", None, 1); dome(x, z, .135, Y+.07, .8, 14)
    g.box(0, 0, 1.06, .98, .26, Y, P1); g.wins(0, 0, 1.06, .98, Y+.02, .22, 8, 7, 1, "#6a4a52", IV2, 1, fill=.44, hf=.7, base=.12, mull=False, sill=False); band(1.06, .98, Y+.26)
    for (x, z) in ((.44, 0), (-.44, 0)): g.cyl(x, z, .36, .36, .12, Y+.1, P1, 40); g.ringwin(x, z, .36, Y+.12, 22, .04, .075, "#6a4a52", IV2, 1, t=.005); g.ring(x, z, .33, .375, Y+.215, IV2, .018); dome(x, z, .35, Y+.23, .72, 20, False)
    for (x, z) in ((0, .42), (0, -.42)): g.ext([(-.36, Y+.26), (.36, Y+.26), (.36, Y+.3)]+[(.36*cos(pi*i/14), Y+.3+.34*sin(pi*i/14)) for i in range(1, 14)]+[(-.36, Y+.3)], z-.05, z+.05, P1, "xy", .008); g.tube([(.36*cos(pi*i/20), Y+.3+.345*sin(pi*i/20), z+.045) for i in range(21)], .016, IV2, 6)
    for i in range(3):
        for j in range(5-2*i): g.opening("z", .47, (j-(4-2*i)/2)*.115, Y+.29+i*.10, .055, .075, "#6a4a52", IV2, 1, t=.007, sill=False, mull=False)
    g.box(0, 0, .82, .82, .34, Y+.26, P1); band(.82, .82, Y+.58)
    for x in (-1, 1):
        for z in (-1, 1): g.box(x*.37, z*.37, .12, .12, .08, Y+.6, IV2); g.pyr(x*.37, z*.37, .14, .14, .07, Y+.68, LD, rib=.04, row=.04, amp=.003)
    T0 = Y+.6; g.cyl(0, 0, .41, .41, .16, T0, IV2, 56); g.ringwin(0, 0, .41, T0+.03, 28, .045, .1, "#5f4654", P1, 1, t=.006)
    for i in range(28): a = TAU*(i+.5)/28; g.box(cos(a)*.42, sin(a)*.42, .022, .022, .15, T0, IV2, .003)
    g.ring(0, 0, .36, .435, T0+.155, IV2, .02); g.dome(0, 0, .415, T0+.172, LD, .92, (32, .03), 96); g.lathe(0, 0, [(.05, T0+.545), (.03, T0+.575), (.02, T0+.58)], GOLD, 16); g.finial(0, 0, T0+.565, .22)
    # garden
    for i, (x, z) in enumerate(((-.42, .93), (.42, .93), (.97, .28), (.97, -.42), (-.98, .3))): g.put(cypress("#3f7a4a", i), x, z*.97, .06, .5)
    for i in range(8): g.put(bush("#5fa54c", ["#e0394f", "#ffcf3f", "#f58fb0"][i % 3], i), -.76+i*.215, .915, .06, .42)
