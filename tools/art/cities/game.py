"""Packs one designed city into a Meshopt GLB for the live board.

    python game.py th public/assets/cities/th.glb

Needs bpy, numpy and meshoptimizer. The forms come from the same authoring files
as the art renders; this file only draws them with fewer segments, paints soft
contact shade into the vertices and stores each repeated model once.
"""
import ctypes, json, math, random, struct, sys, zlib
from pathlib import Path
import bpy  # noqa: F401  (must load before mathutils)
import numpy as np
from meshoptimizer._loader import lib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = Path(__file__).parent; sys.path.insert(0, str(HERE))
import kit
from kit import G, Matrix, TAU, cos, pi, proto, sin
LIFT = .3  # the design's tile tops sit at 0, the game's at LOT_TOP

# ---------- fewer segments: a circle keeps what a 1080p screen can show
near = lambda r, n, lo=6: min(n, max(lo, math.ceil(3.2*math.sqrt(100*abs(r)))))
zoom = lambda s: getattr(s, "zoom", 1)
_lathe, _tube, _ext, _snow = G.lathe, G.tube, G.ext, G.snow
def lathe(s, x, z, prof, c, n=48, fl=None, a0=0, a1=TAU, close=True):
    m = near((1.5*zoom(s) if zoom(s) > 1 else 1)*max(r for r, _ in prof), n); m = max(m, min(n, fl[0]*3)) if fl else m
    spin(s, x, z, prof, c, m, fl, a0, a1, close)
def spin(s, x, z, prof, c, *a, **k):
    """the art kit turns a rising profile inside out, which only its renderer forgives"""
    n = len(s.f); _lathe(s, x, z, prof, c, *a, **k); prof = [p[:2] for p in prof]
    if sum((p[0]**2+q[0]**2)*(q[1]-p[1])+1e-4*(p[0]-q[0]) for p, q in zip(prof, prof[1:])) > 0: s.f[n:] = [f if len(f) > 4 else f[::-1] for f in s.f[n:]]
def tube(s, P, r, c, n=8, closed=False, r1=None, caps=True):
    P = list(P); q = r*zoom(s); k = 4 if q < .014 else 5 if q < .03 else 7; P = P[::2]+([] if closed or len(P) % 2 else P[-1:]) if len(P) > 12 else P
    _tube(s, P, r, c, min(n, k), closed, r1, caps and r > .012)
def frus(s, x, z, w1, d1, w2, d2, h, y, c, bev=None, cap=None):
    """a box with only its top edge eased; undersides never show"""
    m = min(w1, d1, h); b = 0 if max(w1, d1, h) < .16 or m < .03 or bev == 0 else min(.014, m*.2)
    ring = lambda w, d, yy: [(x-w/2, yy, z-d/2), (x+w/2, yy, z-d/2), (x+w/2, yy, z+d/2), (x-w/2, yy, z+d/2)]
    R = [ring(w1, d1, y), ring(w2, d2, y+h-b)]+([ring(w2-2*b, d2-2*b, y+h)] if b else [])
    V = [p for r in R for p in r]; F = [[k+(i+1) % 4, k+i, k+4+i, k+4+(i+1) % 4] for k in range(0, len(V)-4, 4) for i in range(4)]
    s.add(V, F, c); s.add(R[-1], [[3, 2, 1, 0]], cap or c)
def ext(s, p, a, b, c, pl="xz", bev=None, cap=None, smooth=False):
    big = max(max(u[0] for u in p)-min(u[0] for u in p), max(u[1] for u in p)-min(u[1] for u in p))
    _ext(s, p, a, b, c, pl, 0 if big < .3 or abs(b-a) < .03 else bev, cap, smooth)
def ball(s, x, z, r, y, c, sq=1, n=20):
    q = r*zoom(s); k = 4 if q < .02 else 6 if q < .07 else 9
    s.lathe(x, z, [(max(r*sin(pi*i/k), .0005), y-r*sq*cos(pi*i/k)) for i in range(k+1)], c, n if q > .02 else 6, close=False)
def dome(s, x, z, r, y, c, sq=1., fl=None, n=48):
    k = 5 if r < .12 else 8; s.lathe(x, z, [(max(r*cos(pi/2*i/k), .0005), y+r*sq*sin(pi/2*i/k)) for i in range(k+1)], c, n, fl, close=False)
def opening(s, face, k, u, v, w, h, c=kit.GLASS, frame=None, arch=0, t=.012, sill=True, mull=True, dep=.012):
    """pane, a flat frame with an outer edge, one crossbar pair and the sill"""
    q = (lambda a, b, o: (a, b, k+o)) if face == "z" else (lambda a, b, o: (k+o, b, a)); t *= 1.3; dep *= 1.5
    P = kit.archpts(u, v, w, h, arch, 3); O = kit.inset(P, -t); n = len(P); fl = face == "x"
    af = lambda V, F, m: s.add(V, [f[::-1] for f in F] if fl else F, m); af([q(*p, .003) for p in P], [list(range(n))], c)
    if not frame: return
    V = [q(*p, dep) for p in P]+[q(*p, dep) for p in O]+[q(*p, 0) for p in O]
    af(V, [[a*n+i, a*n+(i+1) % n, (a+1)*n+(i+1) % n, (a+1)*n+i][::-1] for a in range(2) for i in range(n)], frame)
    if mull and w > .062:
        for a, b, c1, d in ((u-.006, v, u+.006, v+h*.97), (u-w/2, v+h*.5-.006, u+w/2, v+h*.5+.006)): af([q(a, b, .007), q(c1, b, .007), q(c1, d, .007), q(a, d, .007)], [[0, 1, 2, 3]], frame)
    if sill: s.box(u, k+dep*.8, w+t*3, dep*2.2, t*.9, v-t*.9, frame) if face == "z" else s.box(k+dep*.8, u, dep*2.2, w+t*3, t*.9, v-t*.9, frame)
def slope(s, A, B, C, D, c, rib=.045, row=.055, amp=.009, sag=0., th=.022, trim=None):
    """the same fat tiles with two facets per rib"""
    rib, row, amp, th = max(rib*1.75, .05), max(row*3.2, .15), amp*1.7, max(th*1.35, .018); A, B, C, D = map(Vector, (A, B, C, D))
    U = (B-A).normalized(); W = (B-A).length; mid = (D+C)/2-(A+B)/2; Up = mid-U*mid.dot(U); Ln = Up.length; N = U.cross(Up).normalized(); N = N if N.y > 0 else -N
    lo1, hi1 = (D-A).dot(U), (C-A).dot(U); nr = max(2, round(W/rib)); nw = max(1 if not sag else 2, round(Ln/row)); k = nr*2+1; V = []; ts = [t for j in range(nw) for t in ((j/nw, amp*.9), ((j+1)/nw-.0001, 0))]
    for t, st in ts: lo, hi = lo1*t, W+(hi1-W)*t; V += [A+Up*t+Vector((0, -sag*sin(pi*t)*Ln, 0))+U*min(max(W*i/(k-1), lo), hi)+N*(amp*(i % 2)+st) for i in range(k)]
    s.add(V, [[j*k+i, j*k+i+1, (j+1)*k+i+1, (j+1)*k+i] for j in range(len(ts)-1) for i in range(k-1)], c, True)
    s.add([A-N*th, B-N*th, B+N*amp, A+N*amp], [[0, 1, 2, 3]], trim or c); m = 3 if sag else 1
    for a, b in ((A, D), (B, C)):
        Q = [q for i in range(m+1) for p in [a.lerp(b, i/m)+Vector((0, -sag*sin(pi*i/m)*Ln, 0))] for q in (p+N*(amp+.004), p-N*th)]; s.add(Q, [[2*q, 2*q+1, 2*q+3, 2*q+2] for q in range(m)], trim or c)
def snow(s, *a, **k): _snow(s, *a, **{**k, "n": 12})
for f in (lathe, tube, frus, ext, ball, dome, opening, slope, snow): setattr(G, f.__name__, f)
_wins = G.wins
def wins(s, x, z, w, d, *a, **k):
    """the art only dressed the two faces its camera saw; the live board turns"""
    _wins(s, x, z, w, d, *a, **k)
    with s.at(x, z, 0, r=180): _wins(s, 0, 0, w, d, *a, **k)
G.wins = wins
G.rod = lambda s, a, b, r, c, n=8: s.tube([a, b], r, c, n)
_clay = kit.clay; kit.clay = lambda g, B, c, n=34, m=22, *a, **k: _clay(g, B, c, 13, 8, *a, **k)
_proto = kit.proto  # people are drawn small and seen large: count their segments at that size
kit.proto = lambda key, f: _proto(key, (lambda g: (setattr(g, "zoom", 2.3), f(g))) if key[0] == "person" else f)
import city, heroes1, heroes2, houses, parks, scene  # noqa: E402  (they copy the kit's names)
city.GAME = scene.heroes2.GAME = True

# ---------- triangles, normals and painted contact shade
KINDS = {"grass": "matte", "leaf": "matte", "glass": "glass", "glow": "glow", "pool": "water", "gold": "metal", "metal": "metal"}
def paint(spec):
    """the material tint of the art kit, as linear vertex paint"""
    c, _, kind = spec.partition(":")
    if kind == "grass" or kind[:3] == "mow": c = kit.tone(kit.mix(c, "#7c9a3e", .42), .92)
    elif kind == "leaf": c = kit.tone(kit.mix(c, "#8a9a35", .22), .95)
    elif kind not in ("glow", "gold", "pool"): c = kit.tone(c)
    return KINDS.get("grass" if kind[:3] == "mow" else kind, "solid"), kit.lin(c)
SKY = [Vector((cos(i*2.39996)*r, sin(i*2.39996)*r, math.sqrt(1-r*r))) for i in range(24) for r in [math.sqrt((i+.5)/24)]]
def shade(tree, p, n, reach):
    """share of the near sky each vertex cannot see"""
    a = n.cross(Vector((0, 1, 0)) if abs(n.y) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(a); o = p+n*.004; q = 0
    for d in SKY:
        h = tree.ray_cast(o, a*d.x+b*d.y+n*d.z, reach)
        if h[0] is not None: q += 1-h[3]/reach
    return q/len(SKY)
def facing(tree, p, n, pane=False):
    """the art drew both sides of every face, the game draws one: (turn it round, draw it twice)"""
    if n.length < 1e-12: return False, False
    n = n.normalized(); a = n.cross(Vector((0, 1, 0)) if abs(n.y) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(a); D = SKY[1::3]
    off = .009 if pane else .0015  # past the bars that lie on the glass
    sees = lambda m: sum(tree.ray_cast(p+m*off, a*d.x+b*d.y+m*d.z, 6.)[0] is None for d in D)/len(D)
    back = sees(-n)
    if back < .2: return False, False  # solid behind it: right way out
    front = sees(n); return front < back*.3, front >= back*.3
def split(g, floor=0., reach=.32, tint=paint):
    """one builder -> {kind: (positions, normals, colours, triangles)}"""
    V = g.v; F = [[i for j, i in enumerate(f) if (V[i]-V[f[j-1]]).length > 1e-7] for f in g.f]
    keep = [i for i, f in enumerate(F) if len(f) > 2]; w = 60
    tree = BVHTree.FromPolygons(list(V)+[Vector((x*w, floor-.001, z*w)) for x, z in ((-1, -1), (-1, 1), (1, 1), (1, -1))], [F[i] for i in keep]+[[len(V)+j for j in range(4)]])
    N = {}; S = {}; TWIN = {}; name = {i: c for c, i in g.slots.items()}
    for i in keep[:]:
        f = F[i]; n = Vector()
        for j in range(len(f)): a, b = V[f[j-1]], V[f[j]]; n += Vector(((a.y-b.y)*(a.z+b.z), (a.z-b.z)*(a.x+b.x), (a.x-b.x)*(a.y+b.y)))
        N[i] = n; turn, sheet = facing(tree, sum((V[j] for j in f), Vector())/len(f), n, tint(name[g.m[i]])[0] == "glass")
        if turn: F[i] = f[::-1]; N[i] = -n
        if sheet: TWIN[len(F)] = i; N[len(F)] = -n; keep.append(len(F)); F.append(f[::-1])
    for i in keep:
        f, n = F[i], N[i]
        if i not in TWIN and g.sm[i]:
            for j in f: S[j] = S.get(j, Vector())+n
    out = {}; seen = {}; dark = {}
    for i in keep:
        o = TWIN.get(i, i); kind, rgb = tint(name[g.m[o]]); P, Q, C, I = out.setdefault(kind, ([], [], [], [])); f = F[i]; ids = []
        if N[i].length < 1e-12: continue
        # paint blends across a whole face: a wide one keeps only its share of the contact shade
        wide = round(min(1, 2*reach/max((V[f[j]]-V[f[j-1]]).length for j in range(len(f))))*8)/8
        for j in f:
            n = (S[j]*(1 if o == i else -1) if g.sm[o] and S[j].length > 1e-9 else N[i]).normalized(); p = V[j]; k = (kind, round(p.x, 4), round(p.y, 4), round(p.z, 4), round(n.x, 1), round(n.y, 1), round(n.z, 1)); key = k+(wide, *rgb)
            if key not in seen:
                if k not in dark: dark[k] = 0 if kind == "glow" else round(shade(tree, p, n, reach)*16)/16
                seen[key] = len(P); P.append(p[:]); Q.append(n[:]); q = dark[k]*wide; C.append([v*(1-q*(.36-.06*e)) for e, v in enumerate(rgb)])
            ids.append(seen[key])
        # ear clipping only where a cap is concave
        T = [(0, a, a+1) for a in range(1, len(ids)-1)] if len(ids) < 5 or convex([V[j] for j in f], N[i]) else ears([V[j] for j in f])
        I += [ids[a] for t in T for a in t]
    return out
def backs(g):
    """repeat the two drawn facades on the two far faces, but nothing the design's own view would show"""
    q = G(); q.merge(g, Matrix.Identity(4)); key = lambda f: tuple(sorted((round(q.v[i].x, 3), round(q.v[i].y, 3), round(q.v[i].z, 3)) for i in f)); have = {key(f) for f in q.f}
    ex, ez = max(v.x for v in q.v), max(v.z for v in q.v); n = len(q.v); F = list(zip(q.f, q.m, q.sm)); q.v += [Vector((-v.x, v.y, -v.z)) for v in q.v]
    tree = BVHTree.FromPolygons(q.v, [f for f, *_ in F]); eye = Vector((1, 1, 1)).normalized(); far = []; part = list(range(n))
    def root(i):
        while part[i] != i: part[i] = part[part[i]]; i = part[i]
        return i
    for f, *_ in F:
        for i in f[1:]: part[root(i)] = root(f[0])
    for f, m, sm in F:
        c = sum((q.v[i] for i in f), Vector())/len(f); r = [i+n for i in f]
        if (c.x > ex*.6 or c.z > ez*.6) and key(r) not in have: far.append((r, m, sm, root(f[0])))
    seen = {o for r, m, sm, o in far for i in r if tree.ray_cast(q.v[i]+eye*.01, eye)[0] is None}
    for r, m, sm, o in far:
        if o not in seen: q.f.append(r); q.m.append(m); q.sm.append(sm)
    return q
BUILT = ("('flat", "('tower", "('house", "('hotel")
def convex(P, n): return all((P[i-1]-P[i-2]).cross(P[i]-P[i-1]).dot(n) >= -1e-12 for i in range(len(P)))
def ears(P):
    from mathutils.geometry import tessellate_polygon
    n = Vector()
    for i in range(len(P)): n += P[i-1].cross(P[i])
    return [t if (P[t[1]]-P[t[0]]).cross(P[t[2]]-P[t[0]]).dot(n) > 0 else t[::-1] for t in tessellate_polygon([P])]

# ---------- packing
def tool(name, *args):
    """meshoptimizer's Python wrapper passes 64-bit sizes as 32-bit, so call it directly"""
    f = getattr(lib, "meshopt_"+name); f.restype, f.argtypes = ctypes.c_size_t, None
    return f(*[a.ctypes.data_as(ctypes.c_void_p) if isinstance(a, np.ndarray) else ctypes.c_size_t(a) for a in args])
class Glb:
    def __init__(s):
        s.packed, s.raw, X = b"", 0, ["EXT_meshopt_compression", "KHR_mesh_quantization"]; s.tris = 0; s.spots = []; s.grid = []
        s.doc = dict(asset=dict(version="2.0", generator="tools/art/cities/game.py"), extensionsUsed=X, extensionsRequired=X, scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[dict(name=k) for k in ("solid", "glass", "glow", "water", "metal", "trim", "matte")])
        tool("encodeVertexVersion", 0); tool("encodeIndexVersion", 1)
    def accessor(s, data, kind, code, faces=False, **more):
        data = np.ascontiguousarray(data); count = len(data); stride = data.dtype.itemsize if faces else data.strides[0]; what = "Index" if faces else "Vertex"
        room = tool(f"encode{what}BufferBound", count, int(data.max())+1 if faces else stride); pack = np.zeros(room, np.uint8)
        size = tool("encodeIndexBuffer", pack, room, data.astype(np.uint32), count) if faces else tool("encodeVertexBuffer", pack, room, data, count, stride); assert size
        view = dict(buffer=1, byteOffset=s.raw, byteLength=data.nbytes, extensions=dict(EXT_meshopt_compression=dict(buffer=0, byteOffset=len(s.packed), byteLength=size, byteStride=stride, mode="TRIANGLES" if faces else "ATTRIBUTES", count=count)))
        if not faces: view["byteStride"] = stride
        s.packed += pack[:size].tobytes()+b"\0"*(-size % 4); s.raw += data.nbytes+-data.nbytes % 4; s.doc["bufferViews"].append(view)
        s.doc["accessors"].append(dict(bufferView=len(s.doc["bufferViews"])-1, componentType=code, count=count, type=kind, **more)); return len(s.doc["accessors"])-1
    def mesh(s, name, parts, exact=False):
        """returns (mesh index, scale): positions are 16-bit on a grid of its own"""
        top = max(abs(x) for P, *_ in parts.values() for p in P for x in p); k = top/32767; k = 1/8192 if exact else k; prims = []
        for kind, (P, N, C, I) in parts.items():
            if not I: continue
            n = len(P); I = np.array(I, np.uint32); order = np.zeros(n, np.uint32); tool("optimizeVertexCache", I, I.copy(), len(I), n); m = tool("optimizeVertexFetchRemap", order, I, len(I), n); I = order[I]; back = np.argsort(order)[:m]
            v = np.zeros((m, 4), np.int16); v[:, :3] = np.round(np.array(P)[back]/k); v = (v[:, :3]*k).astype(np.float32) if exact else v; q = np.zeros((m, 4), np.int8); q[:, :3] = np.round(np.array(N)[back]*127); c = np.full((m, 4), 65535, np.uint16); c[:, :3] = np.round(np.clip(np.array(C)[back], 0, 1)*1023)*64; s.tris += len(I)//3
            prims.append(dict(material=[a["name"] for a in s.doc["materials"]].index(kind), attributes=dict(POSITION=s.accessor(v, "VEC3", 5126 if exact else 5122, min=v[:, :3].min(0).tolist(), max=v[:, :3].max(0).tolist()), NORMAL=s.accessor(q, "VEC3", 5120, normalized=True), COLOR_0=s.accessor(c, "VEC4", 5123, normalized=True)),
                              indices=s.accessor(I if m > 65535 else I.astype(np.uint16), "SCALAR", 5125 if m > 65535 else 5123, faces=True)))
        s.doc["meshes"].append(dict(name=name, primitives=prims)); s.grid.append(k); s.spots.append(sprinkle(np.concatenate([np.array(P)[np.array(I)].reshape(-1, 3, 3) for P, _, _, I in parts.values() if I]), *((.08, .25) if name in ("city", "town") else (.03, .06)))); return len(s.doc["meshes"])-1, k
    def node(s, **d): s.doc["nodes"].append(d); return len(s.doc["nodes"])-1
    def picture(s, png):
        s.doc["bufferViews"].append(dict(buffer=0, byteOffset=len(s.packed), byteLength=len(png))); s.packed += png+b"\0"*(-len(png) % 4)
        s.doc.update(images=[dict(name="sky", mimeType="image/png", bufferView=len(s.doc["bufferViews"])-1)], samplers=[dict(magFilter=9729, minFilter=9729, wrapS=33071, wrapT=33071)], textures=[dict(source=0, sampler=0)])
    def save(s, dest):
        s.doc["buffers"] = [dict(byteLength=len(s.packed)), dict(byteLength=s.raw, extensions=dict(EXT_meshopt_compression=dict(fallback=True)))]
        doc = json.dumps(s.doc, separators=(",", ":")).encode(); doc += b" "*(-len(doc) % 4)
        Path(dest).write_bytes(struct.pack("<III", 0x46546C67, 2, 28+len(doc)+len(s.packed))+struct.pack("<II", len(doc), 0x4E4F534A)+doc+struct.pack("<II", len(s.packed), 0x004E4942)+s.packed); return 28+len(doc)+len(s.packed)
def sprinkle(T, gap, low):
    """points spread over the triangles that rise above the ground, enough to draw their height map"""
    T = T.astype(np.float32); T = T[T[:, :, 1].max(1) > T[:, :, 1].min()+low]; n = np.clip(np.ceil(np.linalg.norm(T-T[:, [1, 2, 0]], axis=2).max(1)/gap), 1, 400).astype(int); R = [np.zeros((0, 3), np.float32)]
    for m in np.unique(n): a, b = np.meshgrid(np.arange(m+1), np.arange(m+1)); k = a+b <= m; w = (np.stack([a[k], b[k], m-a[k]-b[k]], 1)/m).astype(np.float32); R.append(np.einsum("pk,tkc->tpc", w, T[n == m]).reshape(-1, 3))
    return np.concatenate(R)
SIZE, SPAN, LEVELS = 256, 14., (.02, 1., 2.7)  # as `CITY_SKY` in CityModel.tsx reads it
def sky(b, roots):
    """how much sky each spot of the city sees at three heights over its ground: tall blocks shade the street"""
    H = np.full((2, SIZE, SIZE), -9., np.float32); g = (np.arange(SIZE)+.5)/SIZE*2*SPAN-SPAN; base = np.where(np.maximum(*np.abs(np.meshgrid(g, g))) < 5.18, LIFT, LIFT-.42)
    for name, up in roots:
        for c in next(n for n in b.doc["nodes"] if n.get("name") == name)["children"]:
            c = b.doc["nodes"][c]; me = b.doc["meshes"][c["mesh"]]["name"]
            if any(w in me for w in ("person", "leaf", "tuft", "lamp", "cactus")): continue
            M = np.array(c["matrix"]).reshape(4, 4).T; k = abs(np.linalg.det(M[:3, :3]))**(1/3); P = b.spots[c["mesh"]] @ (M[:3, :3]/b.grid[c["mesh"]]).T+M[:3, 3]; q = ((P[:, [2, 0]]+SPAN)/(2*SPAN)*SIZE).astype(int); ok = ((q >= 0) & (q < SIZE)).all(1)
            np.maximum.at(H[0 if me in ("city", "town") or any(w in me for w in ("flat", "tower", "house", "hotel", "park", "stall")) else 1], tuple(q[ok].T), P[ok, 1]+up)
    H[1] = np.maximum(*H); out = []
    for y in LEVELS:
        see = np.zeros((2, SIZE, SIZE)); y = base+y
        for a in np.arange(24)*TAU/24:
            t = np.zeros((2, SIZE, SIZE))
            for d in sorted({round(1.22**i, 1) for i in range(1, 22)}):
                i = np.clip(np.arange(SIZE)+round(sin(a)*d), 0, SIZE-1); j = np.clip(np.arange(SIZE)+round(cos(a)*d), 0, SIZE-1); t = np.maximum(t, (H[:, i][:, :, j]-y)/(d*2*SPAN/SIZE))
            see += 1/(1+t*t)/24
        v = see.mean(0); inside = H[0] > y+.05  # a wall reads the open air in front of it, never the room behind
        for _ in range(4):
            w = np.pad(~inside, 1).astype(float); u = np.pad(v*~inside, 1); near = lambda m: sum(m[1+i:SIZE+1+i, 1+j:SIZE+1+j] for i in (-1, 0, 1) for j in (-1, 0, 1)); n = near(w); f = inside & (n > 0); v = np.where(f, near(u)/np.maximum(n, 1), v); inside = inside & ~f
        out.append(np.where(inside, 1, v))
    row = (np.stack(out, 2)*255).round().astype(np.uint8); part = lambda k, d: struct.pack(">I", len(d))+k+d+struct.pack(">I", zlib.crc32(k+d))
    up = np.concatenate([row[:1], row[1:]-row[:-1]]); raw = b"".join(b"\2"+r_.tobytes() for r_ in up)  # each row stores its step from the last
    return b"\x89PNG\r\n\x1a\n"+part(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2, 0, 0, 0))+part(b"IDAT", zlib.compress(raw, 9))+part(b"IEND", b"")
MIRROR = Matrix.Scale(-1, 4, (1, 0, 0))
def group(b, name, g, y=0., floor=0., k=1., shared={}, at=None, **kw):
    """a named node: its own forms once, then every repeated model by reference; `at` = (x, y, z, turn) parks it"""
    kids = []; root = Matrix.Translation((0, y, 0)) @ Matrix.Scale(k, 4)
    def put(m, s, M): W = root @ M @ Matrix.Scale(s, 4); kids.append(b.node(mesh=m, matrix=[float(f"{W[r][c]:.5g}") for c in range(4) for r in range(4)]))
    if g.f: put(*b.mesh(name, split(g, floor, **kw)), Matrix.Identity(4))
    for me, M in g.inst:
        flip = M.determinant() < 0; key = (id(b), me.name, flip)
        if key not in shared:
            src = kit._G[me.name]; q = G(); q.merge(backs(src) if me.name.startswith(BUILT) else src, MIRROR if flip else Matrix.Identity(4)); shared[key] = b.mesh(me.name, split(q, **(dict(kw, reach=1e-4) if "'person" in me.name else kw)))  # nested heads would shade each other black
        put(*shared[key], M @ MIRROR if flip else M)
    pose = dict(translation=[round(v, 4) for v in at[:3]], rotation=[0, round(sin(math.radians(at[3])/2), 5), 0, round(cos(math.radians(at[3])/2), 5)]) if at else {}; b.doc["scenes"][0]["nodes"].append(b.node(name=name, children=kids, **pose))

def owned(make):
    """street houses: whatever follows the region colour becomes a layer the owner tints"""
    lo, hi = (kit._G[make(c).name] for c in ("#010203", "#fdfeff")); names = lambda g: {i: c for c, i in g.slots.items()}; A, B = names(lo), names(hi); rule = {}
    for i in B:
        a, b = kit.rgb(A[i]), kit.rgb(B[i]); follow = sum(q-p for p, q in zip(a, b))/3/250; kind = B[i][7:]
        rule[B[i]] = paint(B[i]) if follow < .02 else ("trim", kit.lin(B[i])) if follow > .7 else paint(kit.mix(A[i][:7], B[i][:7], .92)+kind)
    return hi, lambda c: (rule[c][0] if rule[c][0] in ("trim", "glass") else "solid", rule[c][1])
PIECE = 10.1/9.72*1.15  # the game draws its pieces this much larger on a 32-tile board (BUILDING_GROWTH)
def street(b, name, makes):
    """distinct designs, in plain float positions, that come out at the design's size"""
    seen = set(); n = 0
    for make in makes:
        g, tint = owned(make); P = np.array([v[:] for v in g.v]); look = P.round(3).tobytes()+repr(sorted(g.slots)).encode()
        if look in seen: continue
        seen.add(look); q = G(); q.merge(backs(g), Matrix.Scale(1/PIECE, 4))
        parts = split(q, reach=.12, tint=tint); parts.setdefault("glass", ([(i*1e-3, .1, 0) for i in range(3)], [(0, 1, 0)]*3, [(0, 0, 0)]*3, [0, 1, 2]))  # shuttered: the game still expects panes
        m, _ = b.mesh(f"{name}{n}", parts, exact=True); b.doc["scenes"][0]["nodes"].append(b.node(name=f"{name}{n}", mesh=m)); n += 1
def outward():
    """round shapes must face out: culled the wrong way, a head shows the inside of its own skull"""
    for name, draw in dict(lathe=lambda g: g.lathe(0, 0, [(.1, 0), (.12, .1), (.05, .2)], "#fff", 16), ball=lambda g: g.ball(0, 0, .1, .1, "#fff"), dome=lambda g: g.dome(0, 0, .2, 0, "#fff"), tube=lambda g: g.tube([(0, 0, 0), (0, .2, .1)], .05, "#fff"), box=lambda g: g.box(0, 0, .2, .2, .2, 0, "#fff")).items():
        g = G(); draw(g); assert sum(g.v[f[0]].dot(g.v[f[i]].cross(g.v[f[i+1]])) for f in g.f for i in range(1, len(f)-1)) > 0, f"{name} is inside out"
def main(k, dest):
    outward()
    b = Glb(); group(b, "city", city.city(k), LIFT, scene.LD.GY-.1)
    for i, (me, q, x, y, z, r) in enumerate(city.RIDES): p = G(); p.put(me, 0, 0, 0, q); group(b, f"ride{i}", p, at=(x, y+LIFT, z, r))
    for i, o in enumerate(city.YARDS): group(b, f"yard{i}", o, LIFT, scene.LD.GY-.1)
    group(b, "town", scene.town(k, live=True))
    b.picture(sky(b, (("city", 0.), ("town", LIFT))))
    F = scene.pieces(k); solo = lambda n: proto((n, k), F[n])
    for n in ("wheel", "chest", "safe"): p = G(); p.put(solo(n), 0, 0, 0, *scene.POSE[n]); group(b, n, p)
    for n, x, sw in (("spa0", 0, False), ("spa1", -1, True), ("spa3", 1, True)):  # as each side of the board shows it
        p = G()
        with p.at(swap=sw): p.inst.append((solo("spa"), p.M @ scene.spaM(k, x, sw)))
        group(b, n, p)
    for n in ("island", "arena", "airport", "start"): p = G(); F[n](p); group(b, n, p)
    for i, (c, x, z, r) in enumerate(scene.MINI): p = G(); scene.car(p, 0, 0, 0, c); group(b, f"mini{i}", p, at=(x, .012, z, r))
    street(b, "home", [lambda c, v=v: houses.house(k, c, v) for v in range(4)]); street(b, "hotel", [lambda c: houses.hotel(k, c)])
    layers = lambda n: {b.doc["materials"][p["material"]]["name"] for p in b.doc["meshes"][b.doc["nodes"][n]["mesh"]]["primitives"]}; roots = {b.doc["nodes"][n]["name"]: n for n in b.doc["scenes"][0]["nodes"]}
    assert {"city", "town", "ride11", "wheel", "chest", "safe", "spa0", "spa1", "spa3", "island", "arena", "airport", "start", "mini9", "home0", "hotel0"} <= set(roots) and all(layers(n) == {"solid", "trim", "glass"} for k_, n in roots.items() if k_[:3] == "hom" or k_[:3] == "hot"), "the game expects these nodes and layers"
    size = b.save(dest); inst = sum(len(n.get("children", ())) for n in b.doc["nodes"]); print(k, f"{size/1e6:.2f} MB", b.tris, "unique triangles", inst, "placements")
if __name__ == "__main__": main(*sys.argv[1:])
