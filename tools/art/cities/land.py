from kit import *; from parks import hull, sail, park; from houses import house, hotel
W, GY = -.98, -.42; IV = "#fffaf0"; SN = "#f6faff:snow"
def scr(X, Y, y=0): a = (X-960)/72.75; b = (Y-548+y*84)/42; return (a+b)/2, (b-a)/2
def green(c): r, g_, b = rgb(c); return g_ >= r
def ground(c): return c+(":grass" if green(c) or min(rgb(c)) > 215 else ":rough")
def smooth(P, n=150):
    m = len(P); out = []
    for i in range(n):
        t = i/n*m; k = int(t); u = t-k; a, b, c, d = (P[(k+j-1) % m] for j in range(4))
        out.append(tuple(.5*(2*b[q]+(c[q]-a[q])*u+(2*a[q]-5*b[q]+4*c[q]-d[q])*u*u+(3*b[q]-a[q]-3*c[q]+d[q])*u**3) for q in (0, 1)))
    return out
def blob(x, z, rx, rz, seed, n=11, amp=.1): R = random.Random(seed); return [(x+cos(TAU*i/n)*rx*(k := 1+R.uniform(-amp, amp)), z+sin(TAU*i/n)*rz*k) for i in range(n)]
def normals(Q):
    n = len(Q); s = 1 if area(Q) > 0 else -1; N = []
    for i in range(n): a, b = Q[i-1], Q[(i+1) % n]; d = Vector((b[1]-a[1], a[0]-b[0])); d.normalize(); N.append((d.x*s, d.y*s))
    return N
def offset(Q, d): N = normals(Q); return [(p[0]+n[0]*d, p[1]+n[1]*d) for p, n in zip(Q, N)]
def land(g, P, y0, y1, top, cliff, beach=None, bw=.32, seed=1, n=150, lip=True, rug=1.):
    """island: strata cliff, turf lip that hangs over the rock, soft beach apron"""
    Q = smooth(P, n); N = normals(Q); h = y1-y0; m = max(2, min(4, round(h/.24))); R = []; o = Vector((seed*3.7, seed, 0))
    for j in range(m+1):
        for st in (0, 1) if j < m else (0,):
            t = (j+st*.86)/m; row = []
            for i, (p, q) in enumerate(zip(Q, N)):
                v = noise.noise(Vector((p[0]*2.1, t*3.1, p[1]*2.1))+o); w = noise.noise(Vector((p[0]*5.5, t*7, p[1]*5.5))+o); k = rug*(.10*(1-t)+.07*v*(1-.4*t)+.012*w+.03*(1-st)); row.append((p[0]+q[0]*k, y0+h*.95*t, p[1]+q[1]*k))
            R.append(row)
    cs = [dim(cliff, .12)+":stone", cliff+":stone", lit(cliff, .16)+":stone"]
    for j in range(len(R)-1): g.add(R[j]+R[j+1], [[i, (i+1) % n, n+(i+1) % n, n+i][::1] for i in range(n)], cs[(j//2+seed) % 3], True)
    if lip:
        L = [[(p[0]+q[0]*d, y1-e-(.05+.07*abs(noise.noise(Vector((p[0]*4, seed, p[1]*4))))*(h > .2))*f, p[1]+q[1]*d) for p, q in zip(Q, N)] for d, e, f in ((.05, .01, 1), (.066, .012, .5), (.05, .006, 0), (.0, 0, 0))]
        for a, b in zip(L, L[1:]): g.add(a+b, [[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)], top, True)
    g.add([(p[0], y1, p[1]) for p in Q], [list(range(n))[::-1] if area(Q) > 0 else list(range(n))], top)
    if beach:
        B = [[(p[0]+q[0]*bw*d*(1+.35*noise.noise(Vector((p[0]*1.3, 5, p[1]*1.3)))), y0+e, p[1]+q[1]*bw*d*(1+.35*noise.noise(Vector((p[0]*1.3, 5, p[1]*1.3))))) for p, q in zip(Q, N)] for d, e in ((1.35, -.05), (1, .012), (.55, .055), (-.25, .09))]
        for a, b in zip(B, B[1:]): g.add(a+b, [[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)], beach+":rough", True)
    return Q
def inside(P, x, z):
    c = False
    for i in range(len(P)):
        a, b = P[i], P[i-1]
        if (a[1] > z) != (b[1] > z) and x < (b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]: c = not c
    return c
def scatter(g, P, y, n, mk, seed=1, k=(1, 1.6), avoid=lambda x, z: False):
    R = random.Random(seed); xs = [p[0] for p in P]; zs = [p[1] for p in P]
    for i in range(n):
        x, z = R.uniform(min(xs), max(xs)), R.uniform(min(zs), max(zs))
        if inside(P, x, z) and not avoid(x, z): g.put(mk(i), x, z, y, R.uniform(*k), R.random()*360)
def water(base, shores):
    base = tone(base, .8)
    """sea sheet: colour follows the distance to the nearest shore"""
    n = 500; u = np.linspace(-12.5, 12.5, n); A, B = np.meshgrid(u, u); X = (A+B)/2**.5; Z = (B-A)/2**.5; P = np.stack([X.ravel(), Z.ravel()], 1); D = np.full(len(P), 9.)
    for S in shores:
        S = np.array(S); E = np.roll(S, -1, 0)-S; L2 = (E**2).sum(1)
        for q, (a, e, l) in enumerate(zip(S, E, L2)): t = np.clip(((P-a)@e)/l, 0, 1); D = np.minimum(D, np.hypot(P[:, 0]-a[0]-t*e[0], P[:, 1]-a[1]-t*e[1]))
    me = bpy.data.meshes.new("sea"); I = np.arange(n*n).reshape(n, n); F = np.stack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]], -1).reshape(-1, 4)
    me.from_pydata(np.stack([P[:, 0], -P[:, 1], np.full(len(P), W)], 1).tolist(), [], F.tolist()); at = me.attributes.new("d", "FLOAT", "POINT"); at.data.foreach_set("value", D.astype(np.float32))
    m = bpy.data.materials.new("sea"); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(q for q in N if q.type == "BSDF_PRINCIPLED"); b.inputs["Roughness"].default_value = .3; b.inputs["Specular IOR Level"].default_value = .35
    a = N.new("ShaderNodeAttribute"); a.attribute_name = "d"; tc = N.new("ShaderNodeTexCoord"); ns = N.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 2.6; ns.inputs["Detail"].default_value = 3; L.new(tc.outputs["Object"], ns.inputs["Vector"])
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY_ADD"; mu.inputs[1].default_value = .34; mu.inputs[2].default_value = -.17; L.new(ns.outputs[0], mu.inputs[0]); ad = N.new("ShaderNodeMath"); ad.operation = "ADD"; L.new(a.outputs["Fac"], ad.inputs[0]); L.new(mu.outputs[0], ad.inputs[1]); dv = N.new("ShaderNodeMath"); dv.operation = "DIVIDE"; dv.inputs[1].default_value = 4.; L.new(ad.outputs[0], dv.inputs[0])
    r = N.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; stops = [(0, "#ffffff"), (.012, "#ffffff"), (.018, mix(base, "#f2fffb", .55)), (.06, mix(base, "#eafff8", .42)), (.066, "#f4fffd"), (.074, "#f4fffd"), (.080, mix(base, "#eafff8", .34)), (.22, base), (.75, mix(base, "#123f78", .22))]
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*lin(c), 1)
    L.new(dv.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs["Base Color"]); n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 5; n2.inputs["Detail"].default_value = 2; L.new(tc.outputs["Object"], n2.inputs["Vector"]); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .12; bp.inputs["Distance"].default_value = .05; L.new(n2.outputs[0], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    me.materials.append(m); me.polygons.foreach_set("use_smooth", [True]*len(F)); o = bpy.data.objects.new("sea", me); bpy.context.scene.collection.objects.link(o)
def mountain(g, x, z, r, h, c="#7f8da4", snow=.5, seed=1, foot=None, p=1.0):
    n, m = 52, 20; V = []; A, B, C = [], [], []; o = Vector((seed*2.3, 0, seed))
    for j in range(m+1):
        t = j/m
        for i in range(n): a = TAU*i/n; rr = r*(1-t)*(1+.12*noise.noise(Vector((cos(a)*1.4, seed, sin(a)*1.4)))); q = Vector((cos(a)*rr, 0, sin(a)*rr)); rd = 1-2*abs(noise.noise(q*(1.9/r)+o)); y = h*t**p*(.72+.28*rd*(1-t*.6)+.28*t) if t < 1 else h; V.append((x+q.x, y+.0*h*noise.noise(q*(5/r)+o)*(0 < t < 1), z+q.z))
    for j in range(m):
        for i in range(n):
            f = [j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i]; y = (V[f[0]][1]+V[f[2]][1])/2/h+.12*noise.noise(Vector(V[f[0]])*3+o); (B if y > snow else C if foot and y < .2 else A).append(f)
    g.add(V, A, c+":stone", True); g.add(V, B, SN, True); g.add(V, C, foot or c, True)
def karst(g, x, z, r, h, c="#a9a08c", gr="#4f9a4e", seed=1):
    pr = [(.92, 0), (1.05, .06), (.86, .2), (.95, .42), (.88, .62), (.74, .8), (.5, .93), (.15, 1)]; n = 30; S = []
    for q, t in pr: S.append([(x+cos(b)*(k := r*q*(1+.30*noise.noise(Vector((cos(b)*1.8+seed, t*2, sin(b)*1.8))))), h*t, z+sin(b)*k) for b in [TAU*i/n for i in range(n)]][::-1])
    V = [p for s in S for p in s]; F = [[j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i][::-1] for j in range(len(S)-1) for i in range(n)]; g.add(V, F, c+":stone", True); R = random.Random(seed)
    for i in range(int(26*r)): a = R.random()*TAU; q = R.random()**.5*.8; g.put(bush([gr, dim(gr, .15), lit(gr, .1)][i % 3], None, i), x+cos(a)*r*q, z+sin(a)*r*q, h*(1-.34*q*q)-.03, R.uniform(1.7, 2.4), R.random()*360)
    for i in range(int(14*r)): a = R.random()*TAU; t = R.uniform(.2, .75); g.put(bush([gr, dim(gr, .15)][i % 2], None, i), x+cos(a)*r*.9, z+sin(a)*r*.9, h*t, R.uniform(1.0, 1.5), R.random()*360)
def parasol(g, x, z, a, b=IV, s=1., y=0):
    with g.at(x, z, y, s, tilt=RZ(-8)):
        g.cyl(0, 0, .006, .006, .3, 0, IV, 8); n = 10
        for i in range(n): u, v = TAU*i/n, TAU*(i+1)/n; g.add([(0, .345, 0), (cos(u)*.1, .325, sin(u)*.1), (cos(v)*.1, .325, sin(v)*.1), (cos(u)*.18, .265, sin(u)*.18), (cos(v)*.18, .265, sin(v)*.18)], [[0, 2, 1], [1, 2, 4, 3]], a if i % 2 else b)
        g.ball(0, 0, .012, .35, a, 1, 8)
def boat(g, x, z, y, s, a, b, r=30):
    with g.at(x, z, y, s, r):
        hull(g, .7, .2, .09, "#fffaf0:gloss", .07, band=a); g.cyl(.02, 0, .009, .006, .72, .08, "#8a5a36:wood", 8); g.box(-.12, 0, .16, .11, .06, .08, a)
        for q, w, c in ((1, .24, a), (-1, .28, b)): V = [(.02+q*.015, .13, 0), (.02+q*w, .14, .05), (.02+q*w*.55, .42, .075), (.02+q*.012, .76, 0)]; g.add(V+[(.02+q*w*.5, .15, .06)], [[0, 4, 1, 2, 3]], c)
def terraces(g, c, w=None, r0=1.15, n=5, h=.17, cl="#a07a4a"):
    y = 0
    for i in range(n):
        r = r0*(1-i*.17); P = blob(-.05*i, -.05*i, r, r*.92, 7+i, 12, .07); Q = land(g, P, y, y+h, c+":grass", cl, None, seed=i+2, n=100, rug=.35); y += h
        if w: g.add([(p[0], y+.004, p[1]) for p in offset(Q, -.05)], [list(range(100))[::-1]], w+":pool")
        R = offset(Q, -.09 if w else -.06)
        for j in range(0, 100, 2 if w else 3): g.put(tuft("#7cc24a", j) if w else bush(c, None, j), *R[j], y, 1.5 if w else .55, j*40)
    return y
def towr(g, x, z, w, d, h, c, frame=IV, nx=4, nz=4, rows=10, y=0): g.box(x, z, w, d, h, y, c, .008); g.wins(x, z, w, d, y+.05, (h-.08)/rows, nx, nz, rows, GLASS, frame, 0, fill=.74, hf=.62, base=.18, sill=False, mull=False, t=.005)
RIB = lambda g, x, z, r, y, sq, n=14, c=IV: [g.tube([(x+cos(TAU*i/n)*r*cos(pi/2*k/10)*1.012, y+r*sq*1.012*sin(pi/2*k/10), z+sin(TAU*i/n)*r*cos(pi/2*k/10)*1.012) for k in range(11)], .009, c, 5) for i in range(n)]
class B:  # [back-left, back-right]
    def th0(g):
        R_, GR, WL = "#c9402f:gloss", "#3f9a5a:gloss", "#f0c35a"; [g.box(0, .1, 1.7-i*.12, 1.9-i*.12, .07, i*.07, "#f3e6cc:stone") for i in range(3)]; g.box(0, 0, 1.0, 1.3, .62, .21, IV); g.wins(0, 0, 1.0, 1.3, .26, .5, 0, 5, 1, "#8a3a2a", GOLD, 2, fill=.34, hf=.76, sill=False)
        [g.cyl(x, .74, .045, .04, .66, .21, IV, 16) for x in (-.42, -.16, .16, .42)]; [g.ring(x, .74, .03, .055, y, GOLD, .02, 16) for x in (-.42, -.16, .16, .42) for y in (.23, .8)]; [g.cyl(q*.56, -.5+i*.25, .03, .028, .6, .21, IV, 12) for q in (-1, 1) for i in range(5)]; g.opening("z", .65, 0, .21, .24, .44, "#8a3a2a", GOLD, 2, t=.02, sill=False); g.steps(0, .85, .5, .3, .2, 0, "#f3e6cc:stone", 5)
        for w, d, h, y, c in ((1.42, 1.72, .3, .78, GR), (1.14, 1.66, .34, .95, R_), (.88, 1.3, .3, 1.16, GR), (.72, 1.24, .42, 1.3, R_)):
            g.roof(0, .03, w, d, h, y, c, "z", wall=WL, sag=.07, ridge=GOLD, rib=.05, row=.055, amp=.007, trim=GOLD, th=.02); [g.tube([(0, y+h, q*d/2+.03), (0, y+h+.09, q*(d/2+.05)+.03), (0, y+h+.2, q*(d/2+.02)+.03)], .016, GOLD, 7, r1=.003) for q in (-1, 1)]
        [g.put(bush("#4d9843", ["#e0589c", "#ffd166"][i % 2], i), q*1.0, -.6+i*.3, 0, 1) for q in (-1, 1) for i in range(5)]
    def th1(g):
        for x, z, r, h, s in ((-.75, -.55, .42, 1.7, 1), (.45, -.85, .36, 1.25, 2), (.05, .2, .5, 2.15, 3), (.95, .1, .28, .9, 4), (-.7, .75, .22, .6, 5)): karst(g, x, z, r, h, seed=s)
        with g.at(.45, .98, .04, 1.1, 25): hull(g, .62, .13, .05, "#8a4f2b:wood", .13, band="#e0589c"); [g.rod((a, .05, b), (a, .17, b), .005, "#7a4f33", 5) for a in (-.1, .1) for b in (-.05, .05)]; g.box(0, 0, .26, .13, .012, .17, "#ffd166", .003)
    def sg0(g):
        for x, z, r, sq in ((-.5, -.45, .82, .92), (.62, .5, .62, .72)):
            g.cyl(x, z, r*1.05, r*1.05, .08, 0, "#e9e4dc:stone", 56); g.dome(x, z, r, .08, "#8fd0dc:glass", sq, None, 64); RIB(g, x, z, r, .08, sq, 20)
            for k in (.25, .5, .72, .88): a = pi/2*k; g.tube([(x+cos(TAU*i/48)*r*cos(a)*1.012, .08+r*sq*sin(a)*1.012, z+sin(TAU*i/48)*r*cos(a)*1.012) for i in range(48)], .007, IV, 5, closed=True)
            g.box(x, z+r, .26, .16, .2, 0, IV); g.opening("z", z+r+.08, x, .02, .16, .15, GLASS, None, 1, sill=False)
        [g.put(bush("#4f9f4a", ["#e0589c", "#ffcf5c", None][i % 3], i), cos(i*.7)*1.45, sin(i*.7)*1.35, 0, 1.3) for i in range(9)]
    def sg1(g):
        g.box(0, 0, 2.2, 1.9, .06, 0, "#b9bcbe:stone"); col = ["#e0384a", "#2f82c6", "#f2a93b", "#3f9f6a", "#f4efe4", "#8d5bb0"]; i = 0
        for z in (-.72, -.42):
            for x in (-.78, -.22, .34, .9):
                for l in range(2+((i*7) % 3)):
                    c = col[(i*5+l) % 6]; g.box(x, z, .5, .25, .17, .06+l*.172, c, .008); [g.box(x-.22+j*.049, z+.126, .012, .006, .14, .075+l*.172, dim(c, .18), 0) for j in range(10)]; [g.box(x+.251, z+o, .006, .1, .14, .075+l*.172, dim(c, .12), 0) for o in (-.06, .06)]
                i += 1
        for x, c in ((-.45, "#f2a93b"), (.45, "#2f82c6")):
            [g.box(x+a, .3+b, .06, .06, .95, .06, c) for a in (-.22, .22) for b in (-.18, .28)]; g.box(x, .35, .52, .56, .07, .98, c); g.box(x, .5, .1, 1.7, .09, 1.2, c); g.box(x, .15, .1, .1, .55, 1.03, c); [g.rod((x, 1.56, .15), (x, 1.28, z), .008, c, 6) for z in (1.3, -.3, .7)]; [g.rod((x+o, 1.2, 1.05), (x+o, .62, 1.05), .004, "#5b6572", 4) for o in (-.1, .1)]; g.box(x, 1.05, .4, .2, .15, .5, col[2 if x > 0 else 0]); g.box(x, .72, .14, .14, .12, 1.09, IV); [g.rod((x-.22, .1+q*.4, .58), (x+.22, .5+q*.4, .58), .012, c, 5) for q in (0, 1)]
    def in0(g):
        c, S = "#c9604a:stone", "#f3c49a"; g.box(0, .1, 2.6, 1.0, .05, 0, "#d98f5c:stone")
        for x in (-1.0, 1.0): g.box(x, 0, .72, .32, .66, .05, c); g.crenel(x, 0, .72, .32, .71, c, 8, .08, .05); g.wins(x, 0, .72, .32, .12, .24, 5, 2, 2, "#7a3a30", S, 2, fill=.5, hf=.8, sill=False, mull=False); [g.dome(x-.28+i*.14, 0, .05, .79, IV, 1.1, None, 14) for i in range(5)]
        for x in (-.52, .52):
            g.ext(poly2(8, .28, pi/8), .05, 1.05, lit(c, .08)); 
            g.ext([(x+a, b) for a, b in poly2(8, .28, pi/8)], .05, 1.05, lit(c, .08)); g.ringwin(x, 0, .262, .2, 8, .09, .3, "#7a3a30", S, 2, 22.5*2, mull=False); g.ringwin(x, 0, .262, .66, 8, .09, .24, "#7a3a30", S, 2, 45); g.cyl(x, 0, .33, .33, .04, 1.05, S, 32); [g.cyl(x+cos(TAU*i/8)*.2, sin(TAU*i/8)*.2, .022, .02, .2, 1.09, IV, 8) for i in range(8)]; g.cyl(x, 0, .27, .27, .03, 1.29, S, 32); g.onion(x, 0, .2, 1.32, IV, 1.8, (16, .04))
        g.box(0, 0, .66, .38, 1.0, .05, lit(c, .14)); g.opening("z", .19, 0, .05, .4, .74, S, None, 2, sill=False); g.opening("z", .195, 0, .05, .3, .62, "#7a3a30", IV, 2, t=.02, sill=False); g.box(0, 0, .72, .44, .04, 1.05, S); [g.dome(-.24+i*.08, .1, .035, 1.09, IV, 1.2, None, 12) for i in range(7)]; [g.cyl(q*.3, .18, .022, .018, .34, 1.05, S, 10) for q in (-1, 1)]; g.cyl(0, 0, .008, .008, .5, 1.09, IV, 6); g.box(.12, 0, .22, .006, .14, 1.44, "#ff9a2e", 0); g.box(.12, 0, .222, .007, .047, 1.44, "#3f9f4a", 0); g.box(.12, 0, .222, .007, .047, 1.487, IV, 0)
        [g.put(cypress("#3f7d45", i), -1.1+i*.44, .5, .05, .8) for i in range(6)]
    def in1(g):
        col = ["#e5a05a", "#3c9fae", "#e07a8c", "#8fae38", "#e5b322", "#c9604a", "#3c8fcf"]; g.box(0, 0, 1.7, 1.4, .1, 0, "#f0d6b0:stone"); g.box(0, 0, 1.3, .96, .34, .1, "#e9b87e:stone"); g.opening("z", .48, 0, .1, .26, .3, "#6a3f3a", IV, 0, t=.02, sill=False); g.wins(0, 0, 1.3, .96, .14, .28, 0, 5, 1, "#c98a5a", IV, 2, fill=.5, sill=False); [g.col(-.55+i*.22, .5, .025, .3, .1, IV, False) for i in (0, 1, 4, 5)]; y = .44
        for i in range(8):
            w, d = 1.18-i*.12, .84-i*.085; g.frus(0, 0, w, d, w-.07, d-.05, .15, y, col[i % 7]); m = 10-i; [g.lathe(-w/2+.05+(w-.1)*j/m, d/2-.01, [(.02, y), (.024, y+.05), (.016, y+.075), (.02, y+.095), (.004, y+.12)], [IV, "#ffcf3f", "#e84f7f", "#3c9fae"][(j+i) % 4], 8) for j in range(m+1)]; [g.lathe(w/2-.01, -d/2+.05+(d-.1)*j/6, [(.02, y), (.024, y+.05), (.016, y+.075), (.02, y+.095), (.004, y+.12)], [IV, "#ffcf3f", "#e84f7f"][(j+i) % 3], 8) for j in range(7)]; g.opening("z", d/2+.004, 0, y+.02, .1, .1, "#6a3f3a", GOLD, 2, t=.01, sill=False, mull=False); g.box(0, 0, w+.03, d+.03, .025, y+.145, "#fbe6cc"); y += .17
        g.ext([(cos(pi*i/12)*.13, y+sin(pi*i/12)*.13) for i in range(13)], -.17, .17, "#e5a05a:gloss", "zy"); [g.finial(-.15+i*.075, 0, y+.12, .14) for i in range(5)]
        [g.put(palm("#5f9a45", i), x, z, 0, 1.2) for i, (x, z) in enumerate(((-1, .7), (1, .75)))]
    def au0(g):
        M = "#66798b:metal"; 
        for x in (-1.45, 1.45): [(g.box(x, z, .28, .24, 1.05, -.45, "#e3cfa8:stone"), g.box(x, z, .32, .28, .05, .6, "#efe0c0:stone"), g.box(x, z, .22, .18, .12, .65, "#e3cfa8:stone")) for z in (-.24, .24)]
        t1 = lambda u: .42+.98*(1-(u/1.35)**2); t0 = lambda u: .16+1.02*(1-(u/1.35)**2); U = [-1.35+i*.1687 for i in range(17)]
        for z in (-.18, .18): g.tube([(u, t1(u), z) for u in U], .03, M, 8); g.tube([(u, t0(u), z) for u in U], .026, M, 8); [(g.rod((U[i], t0(U[i]), z), (U[i], t1(U[i]), z), .011, M, 5), g.rod((U[i], t0(U[i]), z), (U[i+1], t1(U[i+1]), z), .010, M, 5), g.rod((U[i], .4, z), (U[i], max(.4, t0(U[i])), z), .008, M, 5)) for i in range(16)]
        [g.rod((u, t1(u), -.18), (u, t1(u), .18), .012, M, 5) for u in U]; g.box(0, 0, 3.3, .44, .06, .34, "#7a8794"); g.box(0, 0, 3.3, .38, .008, .4, "#59636e:rough"); [g.box(-1.5+i*.2, 0, .1, .012, .003, .409, IV, 0) for i in range(16)]; [g.box(0, z, 3.3, .012, .05, .4, IV, 0) for z in (-.21, .21)]; [g.flag(0, z, t1(0), .22, "#2f5fb0", None, .13) for z in (-.18,)]
        for i, x in enumerate((-.9, -.3, .5, 1.0)): car(g, x, [-.09, .09][i % 2], .41, ["#e5533d", "#ffcf3f", "#2fb8c9", "#ffffff"][i], .8, 0)
    def au1(g):
        land(g, [(-1.3, -1.0), (-.2, -1.25), (.95, -1.05), (1.3, -.4), (.3, -.25), (-.3, .1), (-1.2, .2)], 0, 1.05, "#a9b45a:grass", "#dda05f", None, seed=3); [g.put(tree("#8fa64a", i), x, z, 1.05, 1.1) for i, (x, z) in enumerate(((-.8, -.5), (.4, -.75), (-.3, -.8)))]; [g.put(tuft("#c2b04a", i), -.9+i*.2, -.4-(i % 3)*.2, 1.05, 2) for i in range(9)]
        for i, (x, z, r, h) in enumerate(((.78, .28, .24, 1.05), (-.15, .66, .2, .85), (.62, .98, .16, .62), (1.25, .75, .13, .45))): land(g, blob(x, z, r, r*.9, i+4, 9, .12), 0, h, "#b7b95e:grass", "#e2ac6a", None, seed=i+6, n=44, rug=.5)
    def ae0(g):
        c, L = "#e2b67c:rough", "#f7e4c0"; g.box(0, 0, 1.9, 1.7, .46, 0, c, .02); g.crenel(0, 0, 1.9, 1.7, .46, c, 15, .09, .06); g.wins(0, 0, 1.9, 1.7, .16, .14, 9, 8, 1, "#7a5236", L, 0, fill=.22, hf=.6, sill=False, mull=False); g.box(0, .86, .5, .12, .62, 0, lit(c, .1)); g.crenel(0, .86, .5, .12, .62, c, 5, .07, .04); g.opening("z", .92, 0, 0, .26, .4, "#7a5236:wood", L, 2, t=.022, sill=False)
        for x in (-.9, .9):
            for z in (-.8, .8): g.lathe(x, z, [(.24, 0), (.2, .7)], c, 28); g.ringwin(x, z, .205, .46, 7, .035, .08, "#7a5236", None, 0); [g.box(x+cos(TAU*i/9)*.18, z+sin(TAU*i/9)*.18, .07, .07, .08, .7, L) for i in range(9)]
        for r0, r1, y, h in ((.52, .47, .46, .46), (.4, .37, .92, .36), (.28, .26, 1.28, .32)): g.lathe(-.1, -.12, [(r0, y), (r1, y+h)], c, 44); g.ringwin(-.1, -.12, r1+.01, y+h*.4, 9, .04, .11, "#7a5236", L, 2, mull=False); n = int(r1*26); [g.box(-.1+cos(TAU*i/n)*r1*.94, -.12+sin(TAU*i/n)*r1*.94, .06, .06, .08, y+h, L) for i in range(n)]
        g.flag(-.1, -.12, 1.6, .5, "#1f9a4f", "#ffffff", .26); [g.put(palm("#4c9a58", i), x, z, 0, 1.2, i*70) for i, (x, z) in enumerate(((-.6, 1.2), (.65, 1.2), (1.3, .2)))]
    def ae1(g):
        g.box(0, 0, 2.1, 1.8, .05, 0, "#efe2c4:stone"); towr(g, -.62, -.55, .38, .38, 1.55, "#9fc4d6", IV, 5, 5, 17); g.pyr(-.62, -.55, .38, .38, .42, 1.6, "#dfeaf0:metal", rib=.1, row=.1, amp=0); towr(g, .3, -.62, .42, .36, 1.15, "#f3ead8", "#d8bd8a", 5, 4, 12); g.ext([(.09, 1.2), (.51, 1.2), (.3, 1.55)], -.8, -.44, "#d8bd8a:metal", "xy"); towr(g, -.72, .3, .44, .36, .86, "#f7ead0", "#c9a46a", 5, 4, 8); g.box(-.72, .3, .5, .42, .05, .91, "#0f9384"); g.dome(-.72, .3, .15, .96, "#0f9384:gloss", 1, None, 28); towr(g, .02, .08, .36, .36, 1.9, "#8fb8cf", IV, 5, 5, 20); g.frus(.02, .08, .36, .36, .06, .06, .5, 1.95, "#c9dde8:metal"); g.cyl(.02, .08, .01, .004, .35, 2.42, IV, 6); towr(g, .72, .42, .36, .38, .95, "#f3ead8", "#8fb8cf", 4, 4, 10); g.cyl(.72, .42, .15, .15, .06, 1.0, IV, 28); g.dome(.72, .42, .16, 1.06, "#e8b53a:gold", 1, None, 28); [g.put(palm("#4c9a58", i), -.85+i*.34, .82, .05, .75, i*50) for i in range(6)]; [g.put(bush("#5fae55", "#e0589c", i), .95, -.6+i*.25, .05, .8) for i in range(4)]
    def gr0(g):
        land(g, [(-1.25, -1.15), (.2, -1.35), (1.25, -.8), (1.35, .25), (.7, .9), (-.45, 1.1), (-1.35, .35)], 0, .36, "#cfc68c:rough", "#b98a72", None, seed=2); land(g, [(-1.1, -1.05), (.1, -1.2), (1.0, -.65), (.9, .02), (.1, .33), (-1.0, .22)], .36, .8, "#cfc68c:rough", "#a87a68", None, seed=4); B_ = "#2f7fd0:gloss"
        def H(x, z, y, w, d, h, dm=0):
            g.box(x, z, w, d, h, y, "#fffdf8", .02); g.wins(x, z, w, d, y+.02, h-.04, round(w*7), round(d*7), 1, "#2f7fd0", "#e3ebf3", 1, fill=.36, hf=.62, sill=False, t=.006)
            if dm: g.cyl(x, z, w*.36, w*.36, .06, y+h, "#fffdf8", 32); g.dome(x, z, w*.38, y+h+.05, B_, 1, None, 36); g.box(x, z, .012, .012, .1, y+h+.05+w*.37, "#fffdf8", 0); g.box(x, z, .05, .012, .012, y+h+.1+w*.37, "#fffdf8", 0)
        for a in ((-.62, -.66, .8, .36, .36, .28), (-.12, -.78, .8, .44, .4, .4, 1), (.45, -.5, .8, .34, .32, .26), (-.68, -.16, .8, .38, .32, .32), (-.22, -.14, .8, .36, .34, .24, 1), (.24, -.08, .8, .3, .28, .32), (.9, .04, .36, .34, .32, .3), (.5, .42, .36, .36, .3, .26, 1), (.05, .62, .36, .34, .3, .3), (-.45, .6, .36, .38, .32, .24), (-.95, .5, .36, .28, .28, .3)): H(*a)
        [g.box(.75-.1*i, .22+.02*i, .1, .2, .05+.1*i, .36, "#f3efe6", .003) for i in range(4)]; [g.ball(-.4+.07*(i % 6), .8+.02*(i % 3), .05, .42+.05*(i % 4), ["#e0479c:leaf", "#c83f8f:leaf"][i % 2], .8, 8) for i in range(16)]; [g.put(cypress("#4f7a4c", i), x, z, y, 1) for i, (x, z, y) in enumerate(((1.05, -.45, .36), (.7, -.65, .8), (-1.05, -.7, .8)))]
    def gr1(g):
        S = "#f0e6cf:stone"; [g.cyl(0, 0, .95-i*.09, .95-i*.09, .08, i*.08, lit(S, i*.2), 60) for i in range(3)]; g.cyl(0, 0, .4, .4, .55, .24, "#d9c9ab:stone", 48); H_ = [1, 1, .4, 1, 1, .6, .3, .5, 1, 1, 1, 1]
        for i, h in enumerate(H_): a = TAU*i/12+.12; x, z = cos(a)*.63, sin(a)*.63; g.col(x, z, .062, .86*h, .24, IV, True) if h == 1 else g.cyl(x, z, .062, .058, .86*h, .24, IV, 16, fl=(12, .08))
        for a0, a1 in ((-.02, 1.75), (3.9, 6.05)):
            for r0, r1, y, h, c in ((.55, .71, 1.1, .08, IV), (.55, .73, 1.18, .06, "#2f7fd0"), (.53, .76, 1.24, .05, IV)): g.lathe(0, 0, [(r1, y), (r1, y+h), (r0, y+h), (r0, y)], c, 40, a0=a0, a1=a1, close=False); 
        for i in range(6): a = i*1.05+.3; g.put(rock("#efe4cc", i), cos(a)*1.25, sin(a)*1.2, 0, 1.0)
        with g.at(.95, .75, .06, r=30, tilt=RZ(90)): g.cyl(0, 0, .062, .058, .4, 0, IV, 16, fl=(12, .08))
        [g.put(cypress("#4f7a4c", i), x, z, 0, 1.3) for i, (x, z) in enumerate(((-1.2, .5), (-.9, -1.1), (1.3, -.5)))]; [g.put(tree("#94ab6c", i), x, z, 0, 1) for i, (x, z) in enumerate(((-1.35, -.25), (.5, -1.35)))]
    def br0(g):
        def lob(x, z, r, h, s):
            n = 40; pr = [(1.12, 0), (1.05, .12), (1.0, .3), (.95, .5), (.84, .7), (.66, .86), (.4, .96), (.05, 1)]; S = [[(x+cos(b)*(k := r*q*(1+.13*noise.noise(Vector((cos(b)*1.3+s, t*1.4, sin(b)*1.3))))), h*t, z+sin(b)*k) for b in [TAU*i/n for i in range(n)]] for q, t in pr]; V = [p for q in S for p in q]; g.add(V, [[j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i] for j in range(len(S)-1) for i in range(n)], "#94897c:rough", True); R = random.Random(s)
            for i in range(int(30*r)): a = R.random()*TAU; q = R.random()**.5*.6; g.put(bush(["#2f8f4a", "#4aa84c", "#57ad4b"][i % 3], None, i), x+cos(a)*r*q, z+sin(a)*r*q, h*(1-.32*q*q)-.03, R.uniform(.9, 1.4), R.random()*360)
            for i in range(int(40*r)): a = R.random()*TAU; g.put(bush(["#2f8f4a", "#4aa84c", "#21753f"][i % 3], None, i), x+cos(a)*r*R.uniform(1.0, 1.35), z+sin(a)*r*R.uniform(1.0, 1.35), .0, R.uniform(1.2, 1.9), R.random()*360)
        lob(-.6, -.55, .6, 1.95, 1); lob(.72, .5, .5, .9, 4); A, B2 = Vector((-.45, 1.98, -.4)), Vector((.66, .98, .45)); C_ = [A.lerp(B2, t)-Vector((0, .16*sin(pi*t), 0)) for t in [i/16 for i in range(17)]]
        for q in (-.03, .03): g.tube([p+Vector((q, 0, -q)) for p in C_], .006, "#465360", 5)
        for i, c in ((5, "#ffd11f"), (11, "#e2523f")): p = C_[i]; g.box(p.x, p.z, .15, .11, .1, p.y-.17, c, .02); g.box(p.x, p.z, .155, .115, .04, p.y-.13, GLASS, .01); g.rod((p.x, p.y-.07, p.z), (p.x, p.y, p.z), .006, "#465360", 5)
        g.box(-.45, -.4, .2, .16, .12, 1.88, IV); g.box(.66, .47, .2, .16, .12, .87, IV)
    def br1(g):
        Pt = [(-1.35, -1.0), (0, -1.35), (1.35, -.9), (1.4, .1), (.95, .06), (.5, 0), (.28, .2), (.05, .36), (-.5, .78), (-.85, .72), (-1.3, .66)]; land(g, Pt, 0, 1.2, "#4fae4d:grass", "#7a6552", None, seed=5); g.add([(x, 1.206, z) for x, z in smooth([(-.35, -.85), (.35, -.95), (.9, -.3), (1.2, .12), (.85, .1), (.5, .02), (.26, .22), (.03, .4), (-.5, .82), (-.82, .76), (-.5, .2)], 80)], [list(range(80))[::-1]], "#4fc0de:pool")
        def fall(a, b, w=.10):
            for q in range(9):
                t = q/8; x, z = a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t; o = w*(.8+.3*noise.noise(Vector((q, x*5, 0)))); g.tube([(x-.04, 1.215, z-.04), (x+o*.7, 1.19, z+o*.7), (x+o, .95, z+o), (x+o*1.06, .4, z+o*1.06), (x+o*1.1, .0, z+o*1.1)], .052, ["#ffffff", "#d8f3fb", "#f4fdff"][q % 3], 8)
            for q in range(10): t = q/9; x, z = a[0]+(b[0]-a[0])*t+w*1.4, a[1]+(b[1]-a[1])*t+w*1.4; g.ball(x, z, .08+.03*(q % 3), .03, "#ffffff:snow", .8, 10)
        fall((.5, .02), (.05, .38)); fall((1.22, .12), (.86, .1)); fall((-.5, .82), (-.82, .76)); R = random.Random(3)
        for i in range(44): x, z = R.uniform(-1.2, 1.2), R.uniform(-1.1, .5); (inside(smooth(Pt, 60), x, z) and not inside([(-.4, -.95), (.45, -1.0), (1.3, .2), (.4, .3), (-.6, .9), (-.9, .8), (-.6, .1)], x, z)) and g.put([tree("#2f8f4a", i), palm("#4aa84c", i), bush("#57ad4b", None, i)][i % 3], x, z, 1.2, R.uniform(.8, 1.2), i*60)
        g.tube([(-.1+cos(t)*.75, .1+sin(t)*.8, .75-cos(t)*.45) for t in [pi*i/20 for i in range(21)]], .0, IV) if 0 else None
    def no0(g):
        mountain(g, -.65, -.6, 1.15, 2.15, "#73829a", .42, 5, "#8aa39a:grass"); mountain(g, .65, -.6, .95, 1.55, "#7f8da4", .45, 9, "#8aa39a:grass"); mountain(g, -.55, .7, .85, 1.2, "#8492a8", .45, 12, "#8aa39a:grass"); [g.tube([(.1+o, .95, .02+o), (.2+o, .8, .12+o), (.24+o, .4, .2+o), (.28+o, .02, .3+o)], .028, c, 8) for o, c in ((0, "#ffffff"), (.03, "#d8f0fb"), (-.03, "#eefaff"))]; [g.put(pine("#3f7a58", True, i), x, z, 0, .95) for i, (x, z) in enumerate(((.55, .6), (.8, .4), (.35, .9), (1.2, .2), (.95, .75), (-.1, 1.35)))]; g.put(house("no", "#c9443f", 0), .75, 1.0, 0, 1.1)
    def no1(g):
        mountain(g, -.8, -.75, 1.0, 1.65, "#7f8da4", .42, 21); land(g, [(-.55, -.6), (.6, -.7), (.9, .1), (.35, .62), (-.45, .48)], 0, 1.5, SN, "#8894a6", None, seed=9, rug=.55); mountain(g, 1.1, .6, .6, .85, "#8492a8", .42, 33)
        with g.at(.35, .28, 1.5): g.tube([(-.012, 0, 0), (-.012, .07, 0)], .01, "#33475c", 7); g.tube([(.012, 0, 0), (.012, .07, 0)], .01, "#33475c", 7); g.tube([(0, .07, 0), (0, .15, 0)], .024, "#c23b46", 9); g.ball(0, 0, .022, .185, "#f2cda5", 1, 12); [g.tube([(q*.02, .14, 0), (q*.075, .19, 0)], .009, "#c23b46", 6) for q in (-1, 1)]
        g.flag(-.1, -.1, 1.5, .32, "#c23b46", None, .2); [g.put(pine("#3f7a58", True, i), x, z, y, .8) for i, (x, z, y) in enumerate(((-.2, -.4, 1.5), (.2, -.45, 1.5), (-.9, .75, 0), (-.6, 1.0, 0)))]
    def mx0(g):
        Y, W_ = "#f6b93b:rough", "#fff6e0"; g.box(0, 0, 1.8, 1.9, .07, 0, "#f3dcae:stone"); g.box(0, -.12, .8, 1.26, .74, .07, Y); g.wins(0, -.12, .8, 1.26, .2, .48, 0, 4, 1, "#8a3a24", W_, 1, fill=.34, hf=.7); [g.box(.41, -.65+i*.35, .06, .07, .6, .07, W_) for i in range(4)]; g.box(0, -.12, .86, 1.32, .05, .81, W_); g.cyl(0, -.4, .29, .29, .14, .86, Y, 40); g.ringwin(0, -.4, .29, .88, 10, .06, .09, GLASS, W_, 1); g.dome(0, -.4, .3, 1.0, "#d9377c:gloss", .95, (16, .025), 64); g.finial(0, -.4, 1.27, .18)
        g.ext([(-.36, .07), (.36, .07), (.36, .88), (.24, .96), (.15, 1.16), (0, 1.22), (-.15, 1.16), (-.24, .96), (-.36, .88)], .5, .63, lit(Y, .22), "xy", .012); g.opening("z", .63, 0, .07, .26, .42, "#8a3a24:wood", W_, 1, t=.025, sill=False); g.opening("z", .63, 0, .66, .16, .2, "#22b5b5:glass", W_, 1, t=.018); [g.lathe(q*.24, .64, [(.03, .5), (.03, .68), (.012, .72)], W_, 10) for q in (-1, 1)]
        for x in (-.54, .54): g.box(x, .52, .36, .36, .96, .07, Y); [g.box(x, .52, .4, .4, .035, y, W_) for y in (.5, 1.03)]; g.wins(x, .52, .36, .36, .16, .3, 1, 1, 1, GLASS, W_, 1, fill=.4, hf=.7); g.wins(x, .52, .36, .36, .66, .32, 1, 1, 1, "#8a3a24", W_, 1, fill=.44, hf=.78, sill=False, mull=False); g.box(x, .52, .28, .28, .2, 1.065, lit(Y, .2)); g.wins(x, .52, .28, .28, 1.08, .17, 2, 2, 1, "#8a3a24", W_, 1, fill=.5, hf=.7, sill=False, mull=False); g.dome(x, .52, .15, 1.265, "#22b5b5:gloss", 1.05, (12, .04), 40); g.finial(x, .52, 1.41, .13)
        [g.put(cactus(), x, z, .07, .8) for x, z in ((-.8, -.6), (.8, -.75))]; [g.put(bush("#5d9a52", ["#e8487f", "#ffb02e"][i % 2], i), -.6+i*.3, .9, .07, .8) for i in range(5)]
    def mx1(g):
        for x, z, r, h, s in ((-.5, -.6, .74, 1.7, 4), (.82, -.25, .5, 1.15, 8), (-.45, .82, .4, .75, 11)): land(g, blob(x, z, r*1.35, r*1.2, s, 11, .1), 0, h*.32, "#dd9058:rough", "#b9562f", None, seed=s); land(g, blob(x, z, r, r*.86, s, 11, .1), h*.32, h, "#eeb079:rough", "#cf6a40", None, seed=s+1)
        [g.put(cactus(), x, z, 0, k) for x, z, k in ((.45, .9, 1.5), (.95, .8, 1.1), (.2, 1.3, .9))]; [g.put(tuft("#a9b050", i), cos(i*.8)*1.5, sin(i*.8)*1.4, 0, 2) for i in range(10)]
    def tr0(g):
        for i, (x, z, r, h) in enumerate(((-.8, -.6, .4, 1.45), (.15, -.85, .35, 1.15), (-.2, -.05, .5, 1.75), (.8, -.1, .35, 1.2), (-.8, .7, .32, .9), (.4, .72, .4, 1.3), (1.2, .7, .2, .6), (-1.35, .1, .22, .65))):
            n = 30; S = [[(x+cos(b)*(k := r*q*(1+.16*noise.noise(Vector((cos(b)*1.6+i, t*2.5, sin(b)*1.6))))), h*t, z+sin(b)*k) for b in [TAU*j/n for j in range(n)]] for q, t in ((1.05, 0), (.9, .15), (.76, .35), (.62, .55), (.48, .72), (.42, .8))]; V = [p for q in S for p in q]; g.add(V, [[j*n+a, j*n+(a+1) % n, (j+1)*n+(a+1) % n, (j+1)*n+a] for j in range(5) for a in range(n)], ["#e8d0a6:rough", "#dfc398:rough"][i % 2], True); g.lathe(x, z, [(r*.42, h*.78), (r*.56, h*.8), (r*.5, h*.86), (r*.25, h*.98), (.001, h*1.06)], "#a9826a:rough", 24, close=False)
            if r > .3:
                with g.at(x, z, 0, r=45):
                    for o, y, rr in ((0, .04, .93), (-.1, h*.36, .74), (.08, h*.33, .74), (0, h*.55, .6)): g.opening("z", r*rr*(1 if y < .1 else .97)+.012, o, y, .075 if y > .1 else .12, .1 if y > .1 else .19, "#6d4a3f", IV, 1, t=.012, sill=False, mull=False)
        [g.put(tuft("#a8b060", i), cos(i*.7)*1.5, sin(i*.7)*1.4, 0, 2) for i in range(12)]; [g.put(cypress("#4f7f4a", i), x, z, 0, .9) for i, (x, z) in enumerate(((1.35, -.2), (0, 1.35), (-.3, 1.2)))]
    def tr1(g):
        S, C_ = "#f3dfc0:stone", "#c9563f:gloss"; g.cyl(0, 0, 1.15, 1.1, .1, 0, "#d9cfbe:stone", 60); g.cyl(0, 0, 1.05, 1.05, .04, .1, "#efe6d4:stone", 60); g.box(-.12, .1, 1.1, .74, .34, .14, "#fbf1e2"); g.wins(-.12, .1, 1.1, .74, .18, .28, 7, 5, 1, GLASS, "#8a5a36:wood", 1, fill=.44, hf=.66); g.roof(-.12, .1, 1.24, .88, .22, .48, C_, "x", hip=.34, rib=.045, row=.055, amp=.007); g.box(.16, -.1, .46, .46, .95, .14, S); g.wins(.16, -.1, .46, .46, .7, .32, 2, 2, 1, GLASS, "#8a5a36:wood", 1, fill=.4, hf=.7); g.box(.16, -.1, .6, .6, .05, 1.09, IV); [g.cyl(.16+a*.27, -.1+b*.27, .008, .008, .1, 1.14, IV, 6) for a in (-1, -.5, 0, .5, 1) for b in (-1, 1)]; [g.cyl(.16+a*.27, -.1+b*.27, .008, .008, .1, 1.14, IV, 6) for a in (-1, 1) for b in (-.5, 0, .5)]
        [g.box(.16, -.1+q*.27, .56, .012, .012, 1.235, IV, 0) for q in (-1, 1)]; [g.box(.16+q*.27, -.1, .012, .56, .012, 1.235, IV, 0) for q in (-1, 1)]; g.box(.16, -.1, .36, .36, .28, 1.14, S); g.wins(.16, -.1, .36, .36, 1.17, .22, 2, 2, 1, GLASS, "#8a5a36:wood", 1, fill=.5, hf=.72); g.box(.16, -.1, .42, .42, .03, 1.42, IV); g.lathe(.16, -.1, [(.25, 1.45), (.2, 1.58), (.09, 1.72), (.035, 1.9), (.001, 2.1)], "#6f86ab:metal", 40, (12, .04), close=False); g.flag(.16, -.1, 2.05, .3, "#e0394f", None, .18); [g.put(cypress("#4f7f4a", i), cos(a)*.95, sin(a)*.95, .14, .8) for i, a in enumerate((2.4, 2.9, 4.4, 5.6))]; g.steps(0, 1.02, .3, .2, .12, -.02, "#d9cfbe:stone", 3)
def car(g, x, z, y, c, s=1., r=0):
    def f(q):
        q.ext([(-.115, .022), (.115, .022), (.12, .05), (.105, .07), (.06, .075), (-.095, .075), (-.118, .062)], -.055, .055, c+":gloss", "xy", .012); q.ext([(-.085, .07), (.055, .07), (.022, .118), (-.066, .118)], -.046, .046, "#3f5f78:glass", "xy", .010); q.ext([(-.068, .112), (.026, .112), (.016, .127), (-.058, .127)], -.045, .045, c+":gloss", "xy", .007)
        [q.box(-.02, z_, .012, .006, .05, .07, c, 0) for z_ in (-.047, .047)]; [(q.rod((a, .026, b-.011), (a, .026, b+.011), .027, "#39424d", 16), q.rod((a, .026, b-.013), (a, .026, b+.013), .012, "#dfe4e8", 10)) for a in (-.068, .068) for b in (-.05, .05)]; [q.ball(.114, w, .011, .052, "#fff3cf:glow", 1, 8) for w in (-.034, .034)]
    g.put(proto(("car", c), f), x, z, y, s, r)
def pier(g, x, z, y, L=1.0, s=1):
    with g.at(x, z, y, s): [g.box(0, i*L/9, .3, .085*L, .025, .1, ["#c99a6a:wood", "#b98957:wood"][i % 2], .003) for i in range(10)]; [g.cyl(a, b, .022, .022, .42, -.24, "#7a5236:wood", 8) for a in (-.14, .14) for b in (0, L*.5, L)]
class C:  # front-left cove
    def th(g): y = terraces(g, "#8ccb5a", "#9fdcc8"); g.put(house("th", "#d9644a", 0), -.22, -.22, y, 1.15); g.put(palm("#4d9843", 0), .08, -.3, y, .9)
    def sg(g):
        g.add([(x, .006, z) for x, z in smooth(blob(.1, .62, 1.3, .95, 6, 12, .05), 80)], [list(range(80))[::-1]], "#f1e4c5:rough"); g.add([(x, .012, z) for x, z in smooth(blob(.1, .64, 1.18, .83, 6, 12, .05), 80)], [list(range(80))[::-1]], "#2b9fd0:pool"); g.box(0, 0, 2.3, .24, .07, 0, "#c99a6a:wood"); [g.box(x, .5, .1, .85, .05, .012, "#b9875a:wood") for x in (-.7, 0, .7)]
        for x, z, c in ((-.36, .55, "#e0384a"), (.36, .6, "#2f82c6"), (1.0, .5, "#f2a93b")):
            with g.at(x, z, .02, 1, -90): hull(g, .78, .24, .12, "#ffffff:gloss", .06, band=c); g.box(-.1, 0, .34, .15, .08, .1, IV, .02); g.box(-.08, 0, .28, .156, .045, .12, GLASS, .01); g.box(-.12, 0, .26, .17, .015, .18, c, .005); g.cyl(-.16, 0, .005, .004, .2, .19, "#8a96a3", 6)
        g.box(-.6, -.45, .9, .42, .2, 0, IV); g.wins(-.6, -.45, .9, .42, .02, .16, 7, 3, 1, GLASS, "#d8303f", 0, fill=.7, hf=.7, base=.1, sill=False); g.box(-.6, -.45, 1.0, .5, .03, .2, "#d8303f"); parasol(g, .3, -.4, "#e0384a"); parasol(g, .75, -.35, "#2f82c6")
    def ind(g): y = terraces(g, "#6fae4a", None, cl="#c97f50"); g.put(house("in", "#e5662a", 0), -.25, -.25, y, 1.1)
    def au(g):
        g.add([(x, .008, z) for x, z in smooth(blob(.05, .35, 1.4, .95, 6, 12, .06), 80)], [list(range(80))[::-1]], "#f8e7c0:rough")
        for i, c in enumerate(("#e5533d", "#2f82d6", "#ffcf3f", "#3fae8a", "#f0569c")): x = -.9+i*.42; [g.box(x+q, -.3, .03, .28, .07, 0, "#8a6a4a:wood") for q in (-.1, .1)]; g.box(x, -.35, .3, .34, .26, .06, c+":wood"); [g.box(x-.12+j*.04, -.178, .006, .004, .24, .07, dim(c, .15), 0) for j in range(7)]; g.opening("z", -.18, x, .06, .13, .18, "#fffdf6:wood", IV, 0, t=.012, sill=False); g.roof(x, -.35, .36, .42, .15, .32, "#fffaf0", "z", wall=c, rib=.03, row=.3, amp=.004, th=.012); g.steps(x, -.18, .14, .09, .06, 0, "#c99a6a:wood", 2)
        parasol(g, .4, .42, "#e5533d", s=1.3); parasol(g, -.65, .6, "#2f82d6", s=1.3); [g.box(x, z, .1, .24, .01, .01, c, .003) for x, z, c in ((.55, .62, "#2fb8c9"), (.3, .68, "#ffcf3f"), (-.5, .82, "#f0569c"))]
        for x, z, c in ((-.15, .35, "#ffcf3f"), (-.02, .4, "#2fb8c9"), (.1, .45, "#f0569c")): 
            with g.at(x, z, .0, r=45): g.ext([(cos(TAU*i/20)*.05, .2+sin(TAU*i/20)*.2) for i in range(20)], -.01, .01, c+":gloss", "xy", .004); g.box(0, .008, .012, .012, .38, .01, IV, 0)
    def ae(g):
        S = "#fbe9c6:rough"; g.cyl(0, 0, 1.45, 1.4, .02, .0, "#2cc0cf:pool", 72); g.lathe(0, 0, [(1.42, .0), (1.4, .07), (1.24, .07), (1.22, .0)], S, 72, a0=.95, a1=.95+TAU-1.0, close=False)
        with g.at(0, 0, .02, r=-45):  # palm-shaped island, trunk toward the viewer
            g.tube([(0, .0, -.85), (0, .0, 1.05)], .085, S, 10); P = []
            for i in range(-6, 7):
                if i: t = abs(i); d = 1 if i > 0 else -1; z0 = -.85+(t-1)*.17; P.append([(d*q*(.62+.12*sin(t*.9)), .0, z0+.02-.30*q+.42*q*q) for q in [k/8 for k in range(9)]])
            P.append([(0, 0, -.85-.3*k/8) for k in range(9)])
            for p in P: g.tube(p, .055, S, 8, r1=.045); g.tube([(a, .045, c) for a, b, c in p], .02, "#7cc07a:grass", 6); [g.box(p[k][0], p[k][2], .055, .05, .05, .045, [IV, "#f3d9a8", "#fff"+"dfa"][k % 3], .005) for k in range(2, 9, 1)]
            g.box(0, .1, .04, 1.9, .012, .08, "#8a96a3", 0); [(g.box(q*.055, -.6+i*.2, .035, .1, .1+.05*(i % 3), .06, IV), ) for i in range(8) for q in (-1, 1)]
    def gr(g): g.put(park("gr", 0), -.6, -.45, 0, 1.25); g.put(park("gr", 0), .62, -.55, 0, 1.05); g.box(.2, .62, .95, .5, .03, 0, "#c99a6a:wood"); [parasol(g, x, z, "#2f7fd0", s=1.25, y=.03) for x, z in ((-.05, .6), (.45, .66))]; [(g.cyl(x, z, .05, .05, .01, .13, IV, 16), g.cyl(x, z, .008, .008, .1, .03, "#2f7fd0", 6), [g.box(x+q*.09, z, .04, .04, .07, .03, "#2f7fd0", .004) for q in (-1, 1)]) for x, z in ((.0, .68), (.5, .74))]; g.put(house("gr", "#2f7fd0", 1), -.62, .5, 0, 1.2)
    def br(g):
        g.add([(x, .008, z) for x, z in smooth(blob(0, .35, 1.4, 1.0, 6, 12, .06), 80)], [list(range(80))[::-1]], "#fae3ad:rough"); g.box(0, -.42, 2.3, .4, .03, 0, "#ffffff"); 
        for r in range(4): V = []; [V.extend([(-1.12+i*.028, .0335, -.56+r*.095+.035*sin(i*.55)-.02), (-1.12+i*.028, .0335, -.56+r*.095+.035*sin(i*.55)+.025)]) for i in range(81)]; g.add(V, [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(80)], "#2f4048")
        [parasol(g, x, z, a, b, 1.35) for x, z, a, b in ((-.7, .3, "#f0c21f", "#12874a"), (-.1, .62, "#e2523f", IV), (.62, .3, "#2f82d6", "#ffd45a"))]; [g.box(x, z, .1, .24, .012, .01, c, .003) for x, z, c in ((-.5, .5, "#e84f7f"), (.1, .82, "#4aa6de"), (.82, .5, "#ffd11f"))]; [g.rod((x, 0, .12), (x, .26, .12), .008, "#7a5236", 6) for x in (-.3, .3)]; [g.rod((-.3, y, .12), (.3, y, .12), .003, IV, 4) for y in (.14, .17, .2, .23, .26)]; [g.rod((-.3+i*.05, .14, .12), (-.3+i*.05, .26, .12), .002, IV, 4) for i in range(13)]; g.ball(.12, .28, .035, .035, "#ffd11f", 1, 14)
        g.box(-.75, -.78, .34, .26, .24, 0, "#12874a:wood"); g.opening("z", -.65, -.75, .1, .24, .1, "#ffe9b0:glow", IV, 0, t=.01); g.pyr(-.75, -.78, .46, .38, .14, .24, "#d8b26a:wood", rib=.02, row=.05, amp=.004); [g.put(palm("#2f8f4a", i), -.2+i*.4, -.75, 0, 1.3, i*80) for i in range(4)]
    def no(g):
        g.put(park("au", 3), -.45, -.3, 0, 1.5) if 0 else None
        with g.at(-.4, -.3, 0, 1.6):
            [g.put(rock("#8b99ab", i), cos(i*1.2)*.22, sin(i*1.2)*.22, 0, 1.1) for i in range(5)]; [g.lathe(0, 0, [(.13-.05*i/6, .05+i*.1), (.13-.05*(i+1)/6, .15+i*.1)], ["#fffdf6", "#c23b46"][i % 2], 36, close=False) for i in range(6)]; g.lathe(0, 0, [(.075, .65), (.11, .665), (.11, .68)], "#33475c", 28); g.cyl(0, 0, .055, .055, .08, .68, "#ffe28a:glow", 18); [g.box(cos(TAU*k/8)*.057, sin(TAU*k/8)*.057, .007, .007, .08, .68, "#33475c", 0) for k in range(8)]; g.dome(0, 0, .07, .76, "#c23b46:gloss", .8, None, 24); g.finial(0, 0, .81, .07); [g.tube([(cos(TAU*k/20)*.105, .72, sin(TAU*k/20)*.105) for k in range(20)], .003, "#33475c", 4, closed=True)]
        g.put(house("no", "#c9443f", 0), .45, -.1, 0, 1.35); g.put(house("no", "#e0ae30", 1), .85, .3, 0, 1.2); [g.box(-.2+i*.06, .75, .012, .012, .12, 0, "#7a5236", 0) for i in range(10)]; g.box(.07, .75, .6, .012, .015, .08, "#7a5236", 0)
        with g.at(.1, .55, 0, r=30): hull(g, .4, .13, .06, "#c23b46:wood", .05, band=IV)
    def mx(g):
        g.lathe(.0, .1, [(1.12, 0), (1.05, .1), (.92, .12), (.86, .02)], "#d59b63:stone", 72, close=False); g.cyl(0, .1, .9, .9, .012, .0, "#127f8c:pool", 64); g.cyl(0, .12, .7, .7, .004, .012, "#1fb6bf:pool", 64); g.cyl(0, .12, .4, .4, .003, .017, "#58d6d2:pool", 48); R = random.Random(2); [g.put(rock("#c9915a", i), cos(a)*1.02, .1+sin(a)*1.02, .06, R.uniform(.7, 1.2), i*50) for i, a in enumerate([TAU*i/16 for i in range(16)])]
        for i in range(26): a = 2.6+i*.12; x, z = cos(a)*.93, .1+sin(a)*.93; g.tube([(x, .13, z), (x*.95, .1, .1+(z-.1)*.95), (x*.94, .02+.03*(i % 3), .1+(z-.1)*.94)], .007, ["#4f9a4e:leaf", "#6bb552:leaf"][i % 2], 5)
        [g.box(.98+.0*i, .62-.1*i, .28, .1, .10-.025*i, 0, "#c99a6a:wood") for i in range(3)]; [g.lathe(x, z, [(.006, .02), (.03, .035), (.002, .05)], c, 10, close=False) for x, z, c in ((.3, .4, "#e8487f"), (-.3, .5, "#ffb02e"), (.1, .65, "#fffaf0"))]; g.put(house("mx", "#d9572f", 0), -.75, -.95, 0, 1.2); g.put(cactus(), .9, -.85, 0, 1.2); g.put(palm("#5d9a52", 1), .35, -1.1, 0, 1.2)
    def tr(g):
        cs = ["#e0394f", "#ffcf3f", "#f58fb0", "#8f5bd0", "#fffaf0", "#ff8a3c"]; tl = lambda c: proto(("tulip", c), lambda q: (q.cyl(0, 0, .004, .004, .06, 0, "#4f8f3f:leaf", 5), q.lathe(0, 0, [(.004, .055), (.017, .068), (.017, .085), (.011, .1)], c, 9, (3, .15), close=False), q.add([(-.004, 0, 0), (.004, 0, 0), (.022, .05, .006)], [[0, 1, 2]], "#5f9f4a:leaf")))
        R = random.Random(4)
        for i, c in enumerate(cs*1): z = -.75+i*.29; g.box(0, z, 2.2, .2, .03, 0, "#7a5a3f:rough"); [g.put(tl(c), -1.07+j*.045+R.uniform(-.01, .01), z-.06+(q*.06)+R.uniform(-.012, .012), .03, 1.35, R.random()*360) for j in range(48) for q in range(3)]
def balloon(g, x, z, y, s, a, b):
    with g.at(x, z, y, s):
        n = 16; pr = [(.05, -.62), (.12, -.56), (.3, -.32), (.46, -.02), (.5, .16), (.46, .34), (.32, .49), (.14, .565), (.001, .58)]
        for i in range(n): g.lathe(0, 0, pr, a if i % 2 else b, 3, a0=TAU*i/n, a1=TAU*(i+1)/n, close=False)
        g.lathe(0, 0, [(.505, .1), (.507, .2)], lit(a, .4), 48, close=False); [g.rod((q*.045, -.62, w*.045), (q*.05, -.78, w*.05), .004, "#7a5236", 4) for q in (-1, 1) for w in (-1, 1)]; g.box(0, 0, .12, .12, .1, -.88, "#a9743f:wood", .012); g.box(0, 0, .13, .13, .018, -.79, "#7a5236:wood", .004)
