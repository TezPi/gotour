"""Toy-diorama kit. Authoring space: x right-down, z left-down, y up (same as BoardScene). Blender = (x, -z, y)."""
import bpy, math, random, colorsys, addon_utils
import numpy as np
from mathutils import Matrix, Vector, noise
from contextlib import contextmanager
TAU = math.tau; sin, cos, pi = math.sin, math.cos, math.pi
def rgb(h): return [int(h[i:i+2], 16) for i in (1, 3, 5)]
def mix(a, b, t): A, B = rgb(a), rgb(b); return "#" + "".join(f"{round(p+(q-p)*t):02x}" for p, q in zip(A, B))
def lit(c, t=.2): return mix(c[:7], "#fff8e6", t) + c[7:]
def dim(c, t=.25): return mix(c[:7], "#2f2440", t) + c[7:]
def lin(h): return [((v/255+.055)/1.055)**2.4 if v/255 > .04045 else v/255/12.92 for v in rgb(h)]
GOLD = "#f2b632:gold"; GLASS = "#2f5f86:glass"; WOOD = "#8a5a36:wood"

# ---------- materials: "#rrggbb:kind"
_M = {}
def tone(c, k=.86, v=.0):
    """reference palette is a notch quieter than pure toy colours"""
    r, g_, b = [q/255 for q in rgb(c)]; h, sa, va = colorsys.rgb_to_hsv(r, g_, b); return "#"+"".join(f"{round(q*255):02x}" for q in colorsys.hsv_to_rgb(h, sa*k, min(1, va*(1+v))))
def mat(spec):
    if spec in _M: return _M[spec]
    c, _, kind = spec.partition(":"); mow = kind[:3] == "mow"
    if kind == "grass" or mow: c = tone(mix(c, "#7c9a3e", .42), .92)
    elif kind == "leaf": c = tone(mix(c, "#8a9a35", .22), .95)
    elif kind not in ("glow", "gold", "pool"): c = tone(c)
    m = bpy.data.materials.new(spec); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED"); I = b.inputs; I["Base Color"].default_value = (*lin(c), 1); I["Roughness"].default_value = .5; I["Specular IOR Level"].default_value = .38
    if kind not in ("grass", "pool", "glow", "nobev") and not mow: bv = N.new("ShaderNodeBevel"); bv.samples = 4; bv.inputs["Radius"].default_value = .011; L.new(bv.outputs[0], I["Normal"])
    if kind == "gold": I["Metallic"].default_value = .25; I["Roughness"].default_value = .34; I["Specular IOR Level"].default_value = .6
    elif kind == "metal": I["Metallic"].default_value = .12; I["Roughness"].default_value = .4
    elif kind == "gloss": I["Roughness"].default_value = .4; I["Coat Weight"].default_value = .15; I["Coat Roughness"].default_value = .3
    elif kind == "glass": I["Roughness"].default_value = .22; I["Specular IOR Level"].default_value = .6
    elif kind == "glow": I["Emission Color"].default_value = (*lin(c), 1); I["Emission Strength"].default_value = .7
    elif kind == "leaf": I["Roughness"].default_value = .62; I["Specular IOR Level"].default_value = .25
    elif kind == "grass" or mow: I["Roughness"].default_value = .85; I["Specular IOR Level"].default_value = .1
    elif kind == "snow": I["Roughness"].default_value = .6; I["Subsurface Weight"].default_value = .2; I["Subsurface Radius"].default_value = (.03, .05, .08)
    elif kind == "pool": I["Roughness"].default_value = .18; I["Specular IOR Level"].default_value = .5
    _M[spec] = m; return m

# ---------- mesh builder
def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def RY(a): return Matrix.Rotation(math.radians(a), 4, "Y")
def RX(a): return Matrix.Rotation(math.radians(a), 4, "X")
def RZ(a): return Matrix.Rotation(math.radians(a), 4, "Z")
SW = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))  # swap x/z
TOB = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def poly2(n, r, a0=0): return [(cos(a0+TAU*i/n)*r, sin(a0+TAU*i/n)*r) for i in range(n)]
def area(p): return sum(p[i][0]*p[(i+1) % len(p)][1]-p[(i+1) % len(p)][0]*p[i][1] for i in range(len(p)))/2
def inset(p, d):
    """offset a simple polygon inwards by d (miter, clamped)"""
    s = 1 if area(p) > 0 else -1; n = len(p); o = []
    for i in range(n):
        a, b, c = p[i-1], p[i], p[(i+1) % n]
        e1 = (b[0]-a[0], b[1]-a[1]); e2 = (c[0]-b[0], c[1]-b[1]); l1 = math.hypot(*e1) or 1e-9; l2 = math.hypot(*e2) or 1e-9
        n1 = (-e1[1]/l1*s, e1[0]/l1*s); n2 = (-e2[1]/l2*s, e2[0]/l2*s); m = (n1[0]+n2[0], n1[1]+n2[1]); q = m[0]*n1[0]+m[1]*n1[1]
        k = d/max(q, .35); o.append((b[0]+m[0]*k, b[1]+m[1]*k))
    return o
def archpts(u, v, w, h, arch=0, n=7):
    """opening outline (u centre, v bottom). arch 1 round, 2 pointed/ogee, 3 flat-segment"""
    l, r = u-w/2, u+w/2
    if not arch: return [(l, v), (r, v), (r, v+h), (l, v+h)]
    k = w/2 if arch == 1 else w*.72 if arch == 2 else w*.22
    k = min(k, h*.7); s = v+h-k; P = [(l, v), (r, v)]
    if arch == 2:
        for i in range(n+1): t = i/n; P.append((u+w/2*(1-t**1.7), s+k*sin(t*pi/2)**1.0))
        for i in range(n-1, -1, -1): t = i/n; P.append((u-w/2*(1-t**1.7), s+k*sin(t*pi/2)))
    else:
        for i in range(2*n+1): a = pi*i/(2*n); P.append((u+w/2*cos(a), s+k*sin(a)))
    return P
class G:
    def __init__(s): s.v = []; s.f = []; s.m = []; s.sm = []; s.slots = {}; s.M = Matrix.Identity(4); s.inst = []
    @contextmanager
    def at(s, x=0, z=0, y=0, k=1, r=0, swap=False, tilt=None):
        o = s.M; s.M = o @ T(x, y, z) @ (RY(r) if r else Matrix.Identity(4)) @ (tilt or Matrix.Identity(4)) @ (SW if swap else Matrix.Identity(4)) @ Matrix.Scale(k, 4)
        yield s; s.M = o
    def add(s, V, F, c, smooth=False):
        b = len(s.v); M = s.M; s.v += [M @ Vector(p) for p in V]; flip = M.determinant() < 0
        i = s.slots.setdefault(c, len(s.slots))
        for f in F: s.f.append([b+j for j in (reversed(f) if flip else f)]); s.m.append(i); s.sm.append(smooth)
    def put(s, mesh, x, z, y=0, k=1, r=0, tilt=None):
        with s.at(x, z, y, k, r, tilt=tilt): s.inst.append((mesh, s.M.copy()))
    # --- prisms
    def ext(s, p, a, b, c, pl="xz", bev=None, cap=None, smooth=False):
        """extrude polygon p between a and b along the third axis, chamfered cap edges"""
        if a > b: a, b = b, a
        m = (lambda u, v, t: (u, t, v)) if pl == "xz" else (lambda u, v, t: (u, v, t)) if pl == "xy" else (lambda u, v, t: (t, v, u))
        ccw = area(p) > 0
        if (pl in ("xz", "zy")) == ccw: p = p[::-1]
        bev = min(.014, (b-a)*.35) if bev is None else bev; n = len(p); q = inset(p, bev) if bev else p
        V = [m(*u, a) for u in p]+[m(*u, b-bev) for u in p]+([m(*u, b) for u in q] if bev else [])
        F = [[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)]
        s.add(V[:2*n], F, c, smooth)
        if bev: s.add(V[n:], F, c, smooth)
        top = V[-n:]; s.add(top, [list(range(n))], cap or c); s.add(V[:n], [list(range(n))[::-1]], c)
    def frus(s, x, z, w1, d1, w2, d2, h, y, c, bev=None, cap=None):
        bev = min(.018, .2*min(w1, d1, h, max(w2, .001), max(d2, .001))) if bev is None else bev
        def ring(w, d, yy, b): w, d = w/2, d/2; return [(x-w+b, yy, z-d), (x+w-b, yy, z-d), (x+w, yy, z-d+b), (x+w, yy, z+d-b), (x+w-b, yy, z+d), (x-w+b, yy, z+d), (x-w, yy, z+d-b), (x-w, yy, z-d+b)]
        V = ring(w1, d1, y, bev)+ring(w2, d2, y+h-bev, bev)+ring(w2-2*bev, d2-2*bev, y+h, bev*.4); F = []
        for k in (0, 8):
            for i in range(8): j = (i+1) % 8; F.append([k+j, k+i, k+8+i, k+8+j])
        s.add(V, F, c); s.add(V[16:], [list(range(8))[::-1]], cap or c); s.add(V[:8], [list(range(8))], c)
    def box(s, x, z, w, d, h, y, c, bev=None, cap=None):
        s.n = getattr(s, "n", 0)+1; e = (s.n % 7)*.0003; s.frus(x, z, w+e, d+e, w+e, d+e, h+e, y, c, bev, cap)  # tiny offsets keep coplanar faces apart (black specks)
    def poly(s, P, c, two=True): s.add(P, [list(range(len(P)))], c)
    def hexa(s, V, c): s.add(V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], c)
    # --- round
    def lathe(s, x, z, prof, c, n=48, fl=None, a0=0, a1=TAU, close=True):
        """profile [(r,y)..]; splits hard corners so they stay crisp. fl=(count, amp, shape) radial fluting"""
        full = abs(a1-a0-TAU) < 1e-6; m = n if full else n+1; seg = []; cur = [prof[0]]
        for i in range(1, len(prof)):
            cur.append(prof[i])
            if i < len(prof)-1:
                a = math.atan2(prof[i][1]-prof[i-1][1], prof[i][0]-prof[i-1][0]); b = math.atan2(prof[i+1][1]-prof[i][1], prof[i+1][0]-prof[i][0])
                if abs((b-a+pi) % TAU-pi) > .62: seg.append(cur); cur = [prof[i]]
        seg.append(cur)
        for sg in seg:
            V = []; F = []
            for r, y in sg:
                for i in range(m):
                    a = a0+(a1-a0)*i/n; k = 1
                    if fl: q = abs(sin(a*fl[0]/2)); k = 1+fl[1]*((q-.6) if len(fl) < 3 else (q**.5-.7))
                    V.append((x+cos(a)*r*k, y, z+sin(a)*r*k))
            for j in range(len(sg)-1):
                for i in range(n): b = (i+1) % m; F.append([j*m+b, j*m+i, (j+1)*m+i, (j+1)*m+b][::-1])
            s.add(V, F, c, True)
        if close and prof[-1][0] > .003:
            r, y = prof[-1]; s.add([(x+cos(a0+(a1-a0)*i/n)*r, y, z+sin(a0+(a1-a0)*i/n)*r) for i in range(m)], [list(range(m))[::-1]], c)
    def cyl(s, x, z, r1, r2, h, y, c, n=32, bev=None, cap=None, fl=None):
        b = min(.012, r2*.25, h*.3) if bev is None else bev; s.lathe(x, z, [(r1, y), (r2, y+h-b), (max(r2-b, 0), y+h)] if b else [(r1, y), (r2, y+h)], c, n, fl)
        if cap: s.disc(x, z, max(r2-b, 0), y+h+.0008, cap, n)
    def cone(s, x, z, r, h, y, c, n=24): s.lathe(x, z, [(r, y), (r*.5, y+h*.5), (.001, y+h)], c, n)
    def disc(s, x, z, r, y, c, n=48): s.add([(x+cos(TAU*i/n)*r, y, z+sin(TAU*i/n)*r) for i in range(n)], [list(range(n))[::-1]], c)
    def ring(s, x, z, r0, r1, y, c, h=.01, n=64): s.lathe(x, z, [(r1, y), (r1, y+h), (r0, y+h), (r0, y)], c, n, close=False)
    def ball(s, x, z, r, y, c, sq=1, n=20): s.lathe(x, z, [(max(r*sin(pi*i/12), .0005), y-r*sq*cos(pi*i/12)) for i in range(13)], c, n, close=False)
    def dome(s, x, z, r, y, c, sq=1., fl=None, n=48): s.lathe(x, z, [(max(r*cos(pi/2*i/12), .0005), y+r*sq*sin(pi/2*i/12)) for i in range(13)], c, n, fl, close=False)
    def onion(s, x, z, r, y, c, h=2., fl=None, n=40, fin=GOLD):
        P = [(.80, 0), (.93, .10), (1.0, .22), (1.0, .34), (.93, .46), (.78, .58), (.56, .69), (.34, .78), (.17, .86), (.07, .93), (.02, 1)]
        s.lathe(x, z, [(p*r, y+q*r*h) for p, q in P], c, n, fl, close=False)
        if fin: s.finial(x, z, y+r*h*.97, r*.75, fin)
    def finial(s, x, z, y, h, c=GOLD): s.lathe(x, z, [(h*.10, y), (h*.05, y+h*.12), (h*.16, y+h*.24), (h*.05, y+h*.36), (h*.10, y+h*.46), (h*.03, y+h*.56), (.0005, y+h)], c, 12, close=False)
    def tube(s, P, r, c, n=8, closed=False, r1=None, caps=True):
        P = [Vector(p) for p in P]; m = len(P); V = []; F = []; up = Vector((0, 1, 0)); prev = None
        for i, p in enumerate(P):
            t = (P[(i+1) % m]-P[i-1]) if closed else (P[min(i+1, m-1)]-P[max(i-1, 0)]); t.normalize()
            if prev is None: a = t.cross(up if abs(t.y) < .95 else Vector((1, 0, 0))); a.normalize()
            else: a = prev-t*prev.dot(t); a.normalize()
            prev = a; b = t.cross(a); q = r if r1 is None else r+(r1-r)*i/(m-1)
            V += [p+(a*cos(TAU*k/n)+b*sin(TAU*k/n))*q for k in range(n)]
        for i in range(m if closed else m-1):
            j = (i+1) % m
            for k in range(n): l = (k+1) % n; F.append([i*n+k, i*n+l, j*n+l, j*n+k])
        s.add(V, F, c, True)
        if caps and not closed: s.add(V[:n], [list(range(n))[::-1]], c); s.add(V[-n:], [list(range(n))], c)
    def rod(s, a, b, r, c, n=8): s.tube([a, b], r, c, n)
    # --- classical column: base, tapered fluted shaft, capital
    def col(s, x, z, r, h, y, c, flute=True, cap="doric"):
        s.box(x, z, r*2.7, r*2.7, r*.45, y, c); s.lathe(x, z, [(r*1.25, y+r*.45), (r*1.3, y+r*.65), (r*1.1, y+r*.9)], c, 20)
        s.lathe(x, z, [(r, y+r*.85), (r*.98, y+h*.4), (r*.82, y+h-r*1.1)], c, 32 if flute else 20, (12, .1) if flute else None)
        if cap == "doric": s.lathe(x, z, [(r*.86, y+h-r*1.15), (r*1.3, y+h-r*.6)], c, 20)
        else: s.lathe(x, z, [(r*.86, y+h-r*1.8), (r*1.0, y+h-r*1.3), (r*1.45, y+h-r*.6)], c, 24, (8, .16))
        s.box(x, z, r*2.75, r*2.75, r*.6, y+h-r*.6, c)
    # --- tiled roof plane. A,B eave left/right (seen from outside), C,D ridge right/left
    def slope(s, A, B, C, D, c, rib=.045, row=.055, amp=.009, sag=0., th=.022, trim=None):
        rib, row, amp, th = max(rib*1.75, .05), max(row*3.2, .15), amp*1.7, max(th*1.35, .018)
        A, B, C, D = map(Vector, (A, B, C, D)); U = (B-A).normalized(); W = (B-A).length; mid = (D+C)/2-(A+B)/2; Up = mid-U*mid.dot(U); Ln = Up.length
        Nn = U.cross(Up).normalized(); Nn = Nn if Nn.y > 0 else -Nn; lo1 = (D-A).dot(U); hi1 = (C-A).dot(U)
        nr = max(2, round(W/rib)); nw = max(2, round(Ln/row)); us = [W*i/(nr*4) for i in range(nr*4+1)]; V = []; F = []; ts = []
        for j in range(nw): ts += [(j/nw, amp*.9), ((j+1)/nw-.0001, 0)]
        k = len(us)
        for t, st in ts:
            lo, hi = lo1*t, W+(hi1-W)*t; base = A+Up*t+Vector((0, -sag*sin(pi*t)*Ln, 0))
            for i, u in enumerate(us):
                bump = amp*abs(sin(pi*u/(W/nr))) ; V.append(base+U*min(max(u, lo), hi)+Nn*(bump+st))
        for j in range(len(ts)-1):
            for i in range(k-1): F.append([j*k+i, j*k+i+1, (j+1)*k+i+1, (j+1)*k+i])
        s.add(V, F, c, True)
        E = [A-Nn*th, B-Nn*th]; s.add([E[0], E[1], B+Nn*amp, A+Nn*amp], [[0, 1, 2, 3]], trim or c)
        for a, b, e in ((A, D, -U), (B, C, U)):  # closed verge
            Q = []; 
            for q in range(7): t = q/6; p = a.lerp(b, t)+Vector((0, -sag*sin(pi*t)*Ln, 0)); Q += [p+Nn*(amp+.004), p-Nn*th]
            s.add(Q, [[2*q, 2*q+1, 2*q+3, 2*q+2] for q in range(6)], trim or c)
    def roof(s, x, z, w, d, h, y, c, along="x", wall=None, hip=0, sag=0., ridge=None, rib=.045, row=.055, amp=.009, trim=None, th=.022):
        """gable/hip roof; `along` = ridge axis"""
        with s.at(x, z, y, swap=(along == "z")):
            if along == "z": w, d = d, w
            a, b = w/2, d/2; r = a-hip; R0, R1 = (-r, h, 0), (r, h, 0); kw = dict(rib=rib, row=row, amp=amp, sag=sag, th=th, trim=trim)
            s.slope((-a, 0, b), (a, 0, b), R1, R0, c, **kw); s.slope((a, 0, -b), (-a, 0, -b), R0, R1, c, **kw)
            if hip: s.slope((a, 0, b), (a, 0, -b), R1, R1, c, **kw); s.slope((-a, 0, -b), (-a, 0, b), R0, R0, c, **kw)
            elif wall:
                for q in (1, -1):
                    p = [(b*.9, -th), (-b*.9, -th)]+[(-b*.9*(1-t), h*t*.97-sag*sin(pi*t)*math.hypot(b, h)-th*.6) for t in (0, .25, .5, .75, 1)][1:]+[(b*.9*(1-t), h*t*.97-sag*sin(pi*t)*math.hypot(b, h)-th*.6) for t in (.75, .5, .25)]
                    s.ext(p, q*(a-.05), q*(a-.02), wall, "zy", 0)
            rc = ridge or c
            if r > .01: s.tube([(-r-.006, h+.006, 0), (r+.006, h+.006, 0)], amp*1.5+.004, rc, 8)
            if hip:
                for q in (-1, 1):
                    for t in (-1, 1): s.tube([(q*a, .008, t*b)]+[(q*(a+(r-a)*k), h*k-sag*sin(pi*k)*math.hypot(b, h)+.008, t*b*(1-k)) for k in (.25, .5, .75, 1)], amp*1.2+.003, rc, 6)
    def pyr(s, x, z, w, d, h, y, c, sag=0., **kw):
        a, b = w/2, d/2; t = (x, y+h, z); P = [(x-a, y, z+b), (x+a, y, z+b), (x+a, y, z-b), (x-a, y, z-b)]
        for i in range(4): s.slope(P[i], P[(i+1) % 4], t, t, c, sag=sag, **kw)
        Ln = math.hypot(a, h)
        for p in P: s.tube([Vector(p).lerp(Vector(t), k)+Vector((0, .008-sag*sin(pi*k)*Ln, 0)) for k in (0, .25, .5, .75, 1)], .01, kw.get("trim") or c, 6)
    # --- openings on faces: face 'z' (z=k) or 'x' (x=k)
    def opening(s, face, k, u, v, w, h, c=GLASS, frame=None, arch=0, t=.012, sill=True, mull=True, dep=.012):
        q = (lambda a, b, o: (a, b, k+o)) if face == "z" else (lambda a, b, o: (k+o, b, a))
        t *= 1.3; dep *= 1.5; P = archpts(u, v, w, h, arch); O = inset(P, -t); n = len(P); fl = face == "x"
        def af(V, F, m): s.add(V, [f[::-1] for f in F] if fl else F, m)
        af([q(*p, .002) for p in P], [list(range(n))], c)
        if frame:
            V = [q(*p, .002) for p in P]+[q(*p, dep) for p in P]+[q(*p, dep) for p in O]+[q(*p, 0) for p in O]; F = []
            for a in range(3):
                for i in range(n): j = (i+1) % n; F.append([a*n+i, a*n+j, (a+1)*n+j, (a+1)*n+i][::-1])
            af(V, F, frame)
            if mull and w > .062:
                for (a, b, c1, d) in ((u-.006, v, u+.006, v+h*.97), (u-w/2, v+h*.5-.006, u+w/2, v+h*.5+.006)): af([q(a, b, .006), q(c1, b, .006), q(c1, d, .006), q(a, d, .006)], [[0, 1, 2, 3]], frame)
            if sill:
                if face == "z": s.box(u, k+dep*.8, w+t*3, dep*2.2, t*.9, v-t*.9, frame)
                else: s.box(k+dep*.8, u, dep*2.2, w+t*3, t*.9, v-t*.9, frame)
    def wins(s, x, z, w, d, y, h, nx, nz, rows=1, c=GLASS, frame="#fffaf0", arch=0, fill=.5, hf=.62, base=.2, **kw):
        for face, n, L0, k in (("z", nx, w, z+d/2), ("x", nz, d, x+w/2)):
            if not n: continue
            n = n if n < 3 else max(2, round(n*.68)); rows = rows if rows < 5 else round(rows*.62)
            st = L0/n; o = (x if face == "z" else z)-L0/2
            for r in range(rows):
                for i in range(n): s.opening(face, k, o+st*(i+.5), y+h/rows*(r+base), st*fill, h/rows*hf, c, frame, arch, **{"t": min(.014, st*.10), **kw})
    def ringwin(s, x, z, r, y, n, w, h, c=GLASS, frame="#fffaf0", arch=1, a0=0, t=.007, **kw):
        for i in range(n):
            with s.at(x, z, 0, r=a0+360*i/n): s.opening("z", r, 0, y, w, h, c, frame, arch, t=t, **{"sill": False, "mull": False, "dep": .008, **kw})
    def loft(s, secs, c, n=32, cap=True):
        """stack of closed sections: list of point lists (same length)"""
        V = [p for q in secs for p in q]; m = len(secs[0]); F = [[j*m+i, j*m+(i+1) % m, (j+1)*m+(i+1) % m, (j+1)*m+i][::-1] for j in range(len(secs)-1) for i in range(m)]
        s.add(V, F, c, True)
        if cap: s.add(secs[-1], [list(range(m))[::-1]], c); s.add(secs[0], [list(range(m))], c)
    def snow(s, A, B, C, D, lo=.45, seed=1, th=.014, n=26, c="#f6faff:snow"):
        """thick snow lying on the upper part of a roof plane"""
        A, B, C, D = map(Vector, (A, B, C, D)); N0 = (B-A).cross(D-A).normalized(); N0 = N0 if N0.y > 0 else -N0; V = []; m = 7
        for i in range(n+1):
            u = i/n; a, b = A.lerp(B, u), D.lerp(C, u); l0 = lo+.16*noise.noise((u*5, seed*3.1, 0))+.07*noise.noise((u*13, seed, 2)); e = min(1, min(u, 1-u)*14)**.5
            for j in range(m+1): t = j/m; q = l0+(1.0-l0)*t; V.append(a.lerp(b, q)+N0*(.010+th*e*min(1, t*5)**.5))
            V.append(a.lerp(b, l0)-N0*.004)
        k = m+2; F = [[i*k+j, (i+1)*k+j, (i+1)*k+j+1, i*k+j+1] for i in range(n) for j in range(m)]+[[i*k, i*k+m+1, (i+1)*k+m+1, (i+1)*k] for i in range(n)]
        s.add(V, F, c, True)
    def crenel(s, x, z, w, d, y, c, n=10, h=.05, t=.03):
        for face, L0 in (("x", w), ("z", d)):
            m = max(3, round(n*L0/max(w, d)))
            for i in range(m) if face == "x" else range(1, m-1):
                o = -L0/2+t/2+(L0-t)*i/(m-1)
                for q in (-1, 1): s.box(x+(o if face == "x" else q*(w/2-t/2)), z+(q*(d/2-t/2) if face == "x" else o), min(t*1.3, L0/m*.6), min(t*1.3, L0/m*.6), h, y, c, .004)
    def steps(s, x, z, w, d, h, y, c, n=4, to="z"):
        """stairs descending toward +z or +x; d = run"""
        for i in range(n):
            q = d*(1-i/n)
            if to == "z": s.box(x, z+q/2, w, q, h/n, y+h*i/n, c, .004)
            else: s.box(x+q/2, z, q, w, h/n, y+h*i/n, c, .004)
    def flag(s, x, z, y, h, c, c2=None, w=.2, pole="#f4efe6"):
        s.cyl(x, z, .007, .006, h, y, pole, 8); s.ball(x, z, .012, y+h, GOLD)
        for i, col in enumerate([c, c2 or c]):
            V = []; F = []; hh = w*.6; y0 = y+h-.01-hh*(i+1)/2
            for k in range(9): t = k/8; o = sin(t*7)*.018*t; V += [(x+w*t*.8, y0-.02*t, z-w*t*.5+o), (x+w*t*.8, y0+hh/2-.02*t, z-w*t*.5+o)]
            s.add(V, [[2*k, 2*k+2, 2*k+3, 2*k+1] for k in range(8)], col, True)
    def merge(s, o, M):
        inv = {i: c for c, i in o.slots.items()}; b = len(s.v); s.v += [M @ v for v in o.v]; flip = M.determinant() < 0
        for f, m, q in zip(o.f, o.m, o.sm): s.f.append([b+j for j in (reversed(f) if flip else f)]); s.m.append(s.slots.setdefault(inv[m], len(s.slots))); s.sm.append(q)
    # --- output
    def mesh(s, name="m"):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(TOB @ v) for v in s.v], [], s.f)
        for c in s.slots: me.materials.append(mat(c))
        me.polygons.foreach_set("material_index", s.m); me.polygons.foreach_set("use_smooth", s.sm); me.update(); return me
    def build(s, name="obj", coll=None, catcher=False):
        coll = coll or bpy.context.scene.collection; R = []
        if s.v: o = bpy.data.objects.new(name, s.mesh(name)); coll.objects.link(o); R.append(o)
        for i, (me, M) in enumerate(s.inst): o = bpy.data.objects.new(f"{name}.{i}", me); o.matrix_world = TOB @ M @ TOB.inverted(); coll.objects.link(o); R.append(o)
        return R

# ---------- nature prototypes (authored once, instanced)
_P = {}
def proto(key, fn):
    if key not in _P:
        g = G(); fn(g)
        for me, M in g.inst: g.merge(_G[me.name], M)
        _P[key] = g.mesh(str(key)[:50]); _G[_P[key].name] = g
    return _P[key]
_G = {}
def leaves(g, blobs, cols, n=1500, size=.03, seed=1, squash=1., inner=True):
    R = random.Random(seed); tot = sum(b[3]**2 for b in blobs); ymin = min(b[1]-b[3] for b in blobs); ymax = max(b[1]+b[3] for b in blobs)
    if inner:
        for x, y, z, r in blobs: g.ball(x, z, r*.86, y, cols[0], squash, 12)
    for x, y, z, r in blobs:
        for _ in range(int(n*r*r/tot)):
            d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()
            if d.y < -.55: d.y = -d.y
            p = Vector((x, y, z))+Vector((d.x*r, d.y*r*squash, d.z*r))*R.uniform(.86, 1.06)
            if any((p-Vector(b[:3])).length < b[3]*.8 for b in blobs): continue
            nrm = (d+Vector((R.gauss(0, .5), R.gauss(0, .5)+.2, R.gauss(0, .5)))).normalized(); a = nrm.cross(Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1)))).normalized(); b = nrm.cross(a); q = size*R.uniform(.7, 1.25)
            t = (p.y-ymin)/(ymax-ymin)*.75+d.y*.18+R.uniform(-.16, .22); c = cols[min(len(cols)-1, max(0, int(t*len(cols))))]
            g.add([p-a*q, p-b*q*.55+nrm*q*.12, p+a*q, p+b*q*.55+nrm*q*.12], [[0, 1, 2, 3]], c)
def shades(c): return [dim(c, .3)+":leaf", dim(c, .12)+":leaf", c+":leaf", lit(c, .1)+":leaf"]
def clay(g, B, c, n=34, m=22, lump=.05, seed=0, squash=1.):
    """one smooth lump that wraps a cluster of balls"""
    O = sum((Vector(b[:3]) for b in B), Vector())/len(B); V = []; o = Vector((seed*1.7, 3, seed)); rm = max(b[3] for b in B)
    for j in range(m+1):
        p = pi*j/m
        for i in range(n):
            a = TAU*i/n; d = Vector((sin(p)*cos(a), -cos(p), sin(p)*sin(a))); ts = []
            for x, y, z, r in B:
                e = Vector((x, y, z))-O; q = d.dot(e); k = r*r-e.length_squared+q*q; ts.append(q+max(k, 0)**.5 if k > 0 else q*.8)
            t = math.log(sum(math.exp(min(60, u*14/rm)) for u in ts))*rm/14; t *= 1+lump*noise.noise(d*2.3+o)*2; V.append((O.x+d.x*t, O.y+d.y*t*squash, O.z+d.z*t))
    g.add(V, [[j*n+i, (j+1)*n+i, (j+1)*n+(i+1) % n, j*n+(i+1) % n] for j in range(m) for i in range(n)], c, True)
def tree(c, v=0):
    def f(g):
        H = [.16, .21, .13][v % 3]; g.tube([(0, 0, 0), (.004, H*.6, 0), (0, H*1.5, 0)], .036, "#8a5f42:wood", 12, r1=.026); g.lathe(0, 0, [(.052, 0), (.036, .035)], "#8a5f42:wood", 14, close=False)
        B = [[(0, H+.13, 0, .15), (.045, H+.23, .02, .115), (-.05, H+.2, -.03, .11), (.03, H+.1, .06, .115)], [(0, H+.13, 0, .145), (0, H+.24, 0, .12), (-.05, H+.12, .05, .11)], [(0, H+.12, 0, .16), (.07, H+.12, -.03, .115), (-.07, H+.13, .04, .115), (0, H+.21, 0, .115)]][v % 3]; clay(g, B, c+":leaf", seed=v)
    return proto(("tree", c, v % 3), f)
def bush(c, fl=None, v=0):
    def f(g):
        B = [[(0, .045, 0, .08), (.075, .035, .02, .06), (-.07, .04, .0, .062), (.01, .03, .06, .055)], [(0, .05, 0, .085), (.06, .035, .04, .062), (-.05, .035, .04, .06)], [(-.05, .045, 0, .07), (.05, .05, 0, .075), (0, .03, .05, .06)]][v % 3]; clay(g, B, c+":leaf", 30, 18, .04, v+5); R = random.Random(v+9)
        if fl:
            for i in range(9):
                b = R.choice(B); d = Vector((R.gauss(0, 1), abs(R.gauss(0, 1))+.5, R.gauss(0, 1))).normalized()*b[3]*1.0; g.ball(b[0]+d.x, b[2]+d.z, .0125, b[1]+d.y, fl, .8, 8)
    return proto(("bush", c, fl, v % 3), f)
def palm(c, v=0):
    def f(g):
        R = random.Random(v); lean = [.09, -.07, .05][v % 3]; H = [.52, .44, .6][v % 3]; N = 7; P = [Vector((lean*(i/N)**1.8, H*i/N, lean*.4*(i/N)**2)) for i in range(N+1)]
        for i in range(N): r = .034-.012*i/N; g.tube([P[i], P[i].lerp(P[i+1], 1.02)], r*.9, "#b98a5a:wood", 12, r1=r*1.14)
        top = P[-1]; [g.ball(top.x+cos(q)*.034, top.z+sin(q)*.034, .026, top.y-.022, "#8a5a2e", 1, 12) for q in (0, 2.1, 4.2)]
        for i in range(9):
            q = TAU*i/9+R.uniform(-.1, .1); up = [.2, .1, .27][i % 3]; Ln = R.uniform(.29, .33); side = Vector((-sin(q), 0, cos(q))); S = []; n = 13
            for k in range(n):
                t = k/(n-1); p = top+Vector((cos(q)*Ln*t, up*t*1.5-(.2+up*1.05)*t*t*1.45, sin(q)*Ln*t)); w = .062*sin(pi*min(1, t*.84+.12))**.75*(1 if k % 2 else .8)+.003; S.append([p+Vector((0, .013, 0)), p+side*w-Vector((0, w*.55, 0)), p+side*w-Vector((0, w*.55+.012, 0)), p-Vector((0, .006, 0)), p-side*w-Vector((0, w*.55+.012, 0)), p-side*w-Vector((0, w*.55, 0))])
            V = [x for a in S for x in a]; F = [[k*6+j, k*6+(j+1) % 6, (k+1)*6+(j+1) % 6, (k+1)*6+j] for k in range(n-1) for j in range(6)]; g.add(V, F, [c, dim(c, .1), lit(c, .08)][i % 3]+":leaf")
    return proto(("palm", c, v % 3), f)
def pine(c, snow=False, v=0):
    def f(g):
        g.cyl(0, 0, .034, .03, .12, 0, "#7d5a42:wood", 12); H = [1, 1.12, .9][v % 3]
        for j, (r, y, h) in enumerate(((.19, .09, .2), (.155, .21, .19), (.115, .33, .18), (.075, .44, .15))):
            y *= H; g.lathe(0, 0, [(r*.55, y-.004), (r*.92, y-.012), (r, y+.006), (r*.93, y+.03), (r*.55, y+h*.58), (.004, y+h)], (c if j % 2 else dim(c, .06))+":leaf", 26, (9, .05), close=False)
            if snow: g.lathe(0, 0, [(r*.80, y+.056), (r*.84, y+.062), (r*.80, y+.078), (r*.5, y+h*.64+.012), (.004, y+h+.016)], "#f6faff:snow", 26, (7, .12), close=False)
    return proto(("pine", c, snow, v % 3), f)
def cypress(c, v=0):
    def f(g): g.cyl(0, 0, .02, .018, .08, 0, "#8a5f42:wood", 10); g.lathe(0, 0, [(.02, .05), (.052, .075), (.07, .15), (.072, .26), (.06, .42), (.038, .58), (.014, .7), (.001, .74)], c+":leaf", 26, (5, .06), close=False)
    return proto(("cyp", c, v % 2), f)
def cactus(c="#4f9a5e", v=0):
    def f(g):
        cs = c+":leaf"
        def arm(P, r):
            g.tube(P, r, cs, 16); e = P[-1]; g.ball(e[0], e[2], r, e[1], cs, 1, 12)
            for k in range(8): q = TAU*k/8; g.tube([(p[0]+cos(q)*r, p[1], p[2]+sin(q)*r) for p in P if abs(p[0]-e[0]) < .002 and abs(p[2]-e[2]) < .002], .0045, lit(c, .28)+":leaf", 5)
        arm([(0, 0, 0), (0, .2, 0), (0, .46, 0)], .042); arm([(.03, .2, 0), (.1, .205, 0), (.128, .23, 0), (.13, .26, 0), (.13, .36, 0)], .028); arm([(-.03, .27, 0), (-.09, .275, 0), (-.112, .3, 0), (-.113, .32, 0), (-.113, .4, 0)], .025)
        for x, y in ((0, .5), (.13, .388), (-.113, .425)): 
            for k in range(5): g.ball(x+cos(k*1.26)*.012, sin(k*1.26)*.012, .01, y, "#ff5f8f", .7, 8)
    return proto(("cactus", c), f)
def rock(c="#9aa3ad", v=0):
    def f(g):
        R = random.Random(v+40)
        for x, z, r, h in [(0, 0, .11, .8), (.1, .05, .06, .7), (-.07, .08, .05, .6)]:
            V = []; F = []; n, m = 11, 7; o = Vector((R.random()*9, v, 0))
            for j in range(m+1):
                for i in range(n): a = TAU*i/n; b = pi/2*j/m; d = Vector((cos(a)*cos(b), sin(b), sin(a)*cos(b))); k = r*(1+.45*noise.noise(d*1.6+o)); V.append((x+d.x*k, d.y*k*h, z+d.z*k))
            for j in range(m):
                for i in range(n): F.append([j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i][::-1])
            g.add(V, F, c+":stone")
    return proto(("rock", c, v % 4), f)
def tuft(c, v=0):
    """fallen leaves and chunky grass blades, a few per lawn"""
    def f(g):
        R = random.Random(v); [g.tube([(0, 0, 0), (cos(q)*.008, .022, sin(q)*.008), (cos(q)*.02, .042, sin(q)*.02)], .0065, c+":leaf", 6, r1=.001) for q in (v, v+2.1, v+4.2)]
    return proto(("tuft", c, v % 4), f)
def lamp(c="#3d4a56"):
    def f(g): g.lathe(0, 0, [(.03, 0), (.028, .015), (.014, .03), (.010, .05), (.009, .26), (.018, .27), (.018, .28), (.004, .285)], c, 14); g.ball(0, 0, .034, .312, "#fbf3cf:glow", 1, 18)
    return proto(("lamp", c), f)
def person(v=0):
    """big-headed vinyl figure"""
    def f(g):
        R = random.Random(v*7+1); sk = ["#f2c39b", "#d99a6c", "#a86d47", "#f6d0ae"][v % 4]; sh = ["#e2574c", "#3d7fc4", "#f0b33a", "#4c9a63", "#8a63b8", "#f4efe6", "#e07a9c"][v % 7]; pt = ["#3b4a63", "#6b4a3a", "#48505c"][v % 3]; hr = ["#3a2c2a", "#7a4a2a", "#e8b04a", "#a33b2c", "#2b2f3a"][v % 5]
        [g.lathe(q*.014, 0, [(.013, 0), (.012, .035)], pt, 12) for q in (-1, 1)]; g.lathe(0, 0, [(.026, .03), (.032, .045), (.026, .075), (.014, .092)], sh, 18); [g.tube([(q*.024, .078, 0), (q*.038, .058, .006), (q*.036, .042, .014)], .0085, sh if q > 0 else sk, 8) for q in (-1, 1)]
        g.ball(0, 0, .038, .125, sk, .95, 20); g.ball(0, -.007, .041, .134, hr, .92, 20); g.ball(0, .036, .006, .12, sk, 1, 8); [g.ball(q*.014, .034, .0042, .128, "#2b2430", 1.3, 6) for q in (-1, 1)]
        if v % 3 == 1: [g.ball(q*.036, -.02, .017, .135, hr, 1, 10) for q in (-1, 1)]
        if v % 4 == 2: g.lathe(0, 0, [(.056, .15), (.04, .154), (.036, .178), (.001, .184)], "#f3d9a0", 18, close=False)
    return proto(("person", v % 28), f)
# ---------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _M.clear(); _P.clear(); _G.clear(); addon_utils.enable("cycles", default_set=True)
def setup(w, h, ox=0., oy=0., wide=18.6626, spp=64, transparent=False, sun=2.75, sky=.92, warm="#fff0d8", skyc="#c4d9f2"):
    """orthographic isometric camera; screen centre looks at world point `ox` right, `oy` up (in authored screen units of world/true scale)"""
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; cy = sc.cycles; cy.device = "CPU"; cy.samples = spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"
    cy.max_bounces = 5; cy.diffuse_bounces = 3; cy.glossy_bounces = 2; cy.transmission_bounces = 2; cy.caustics_reflective = False; cy.caustics_refractive = False; cy.sample_clamp_indirect = 4
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = transparent; sc.render.threads_mode = "AUTO"; sc.render.use_persistent_data = False
    sc.view_settings.view_transform = "Khronos PBR Neutral"; sc.view_settings.exposure = 0; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"; sc.render.image_settings.compression = 60
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.ortho_scale = wide; cam.clip_end = 200; co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
    f = Vector((-1, 1, -1)).normalized(); r = Vector((1, 1, 0)).normalized(); u = r.cross(f)
    co.matrix_world = Matrix((( r.x, u.x, -f.x, 0), (r.y, u.y, -f.y, 0), (r.z, u.z, -f.z, 0), (0, 0, 0, 1))); co.location = -f*60+r*ox+u*oy
    s = bpy.data.lights.new("sun", "SUN"); s.energy = sun; s.angle = math.radians(11); s.color = lin(warm); so = bpy.data.objects.new("sun", s); d = TOB @ Vector((-.42, 1.05, .62)); so.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); sc.collection.objects.link(so)
    wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; n = wd.node_tree; bg = next(q for q in n.nodes if q.type == "BACKGROUND"); bg.inputs[1].default_value = sky
    tc = n.nodes.new("ShaderNodeTexCoord"); sp = n.nodes.new("ShaderNodeSeparateXYZ"); rp = n.nodes.new("ShaderNodeValToRGB"); n.links.new(tc.outputs["Generated"], sp.inputs[0]); n.links.new(sp.outputs[2], rp.inputs[0]); n.links.new(rp.outputs[0], bg.inputs[0])
    e = rp.color_ramp.elements; e[0].position = .0; e[0].color = (*lin("#f3e2cf"), 1); e[1].position = .75; e[1].color = (*lin(skyc), 1)
    return sc
def render(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
def catcher(y=0., s=40):
    me = bpy.data.meshes.new("catch"); me.from_pydata([(-s, -s, y), (s, -s, y), (s, s, y), (-s, s, y)], [], [[0, 1, 2, 3]]); o = bpy.data.objects.new("catch", me); bpy.context.scene.collection.objects.link(o); o.is_shadow_catcher = True; return o
