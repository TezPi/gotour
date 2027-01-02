"""Vinyl-toy sculpting: rounded solids that melt into each other, then a mesh.

Characters are authored in millimetres like tools/art/miniatures (+Y up, +Z
toward the viewer) and converted to Blender axes at 100 mm per unit.
"""
import math

import numpy as np
from skimage.measure import marching_cubes

FAR = 60.0


def lin(h):
    v = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4).astype(np.float32)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def turn(a):
    (sx, sy, sz), (cx, cy, cz) = np.sin(a), np.cos(a)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
            @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
            @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(np.float32)


class Solid:
    """A signed distance `f(points)` with a box, a paint and a blend radius."""

    def __init__(self, f, lo, hi, color, k):
        self.f, self.lo, self.hi, self.color, self.k = f, np.array(lo, float), np.array(hi, float), color, k
        self.part = None


def on(part, *solids):
    """Name the joint these solids move with when the toy becomes a game piece."""
    for s in solids:
        s.part = part
    return solids


def ell(color, c, r, a=(0, 0, 0), k=6, e=2.0, clip=None):
    """(Super)ellipsoid; `clip=(point, normal)` keeps the side against the normal."""
    c, r, m = np.array(c, np.float32), np.array(r, np.float32), turn(a)

    def f(p):
        q = np.abs((p - c) @ m) / r + 1e-5
        n = (q ** e).sum(-1) ** (1 / e)
        g = np.sqrt((((q / n[..., None]) ** (e - 1) / r) ** 2).sum(-1))
        d = (n - 1) / g
        if clip:
            d = np.maximum(d, (p - np.array(clip[0], np.float32)) @ np.array(clip[1], np.float32))
        return d
    reach = np.abs(m) @ r if e == 2 else np.full(3, r.max() * 1.3) if any(a) else r
    return Solid(f, c - reach, c + reach, color, k)


def taper(p, a, b, ra, rb):
    """Distance to the hull of two balls. The nearest ball sits off the plain
    projection by the slope; ignoring that leaves a ridge at every joint."""
    ba = b - a
    length = max(1e-3, float(np.linalg.norm(ba)))
    slope = min(.95, max(-.95, (rb - ra) / length))
    q = p - a
    x = q @ (ba / length)
    h = np.sqrt(np.maximum((q * q).sum(-1) - x * x, 0))
    t = np.clip(x + h * slope / math.sqrt(1 - slope * slope), 0, length)
    return np.hypot(h, x - t) - (ra + (rb - ra) * t / length)


def cone(color, a, b, ra, rb, k=6):
    a, b = np.array(a, np.float32), np.array(b, np.float32)

    def f(p):
        return taper(p, a, b, ra, rb)
    r = max(ra, rb)
    return Solid(f, np.minimum(a, b) - r, np.maximum(a, b) + r, color, k)


def spline(points, radii, n=14, closed=False):
    P = np.array(points, float)
    R = np.full(len(P), radii, float) if np.isscalar(radii) else np.array(radii, float)
    Q = np.vstack([P[-1:], P, P[:2]]) if closed else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    S = np.concatenate([R, R[:1]]) if closed else R
    out, rad = [], []
    for i in range(len(P) if closed else len(P) - 1):
        a, b, c, d = Q[i:i + 4]
        for t in np.arange(n) / n:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            rad.append(S[i] + (S[i + 1] - S[i]) * t)
    return np.vstack(out + [P[0] if closed else P[-1]]), np.append(rad, S[-1])


def tube(color, points, radii, k=6, n=14, closed=False, flat=None):
    """Tapered tube along a spline. `flat=(origin, scale)` squashes it in depth."""
    P, R = spline(points, radii, n, closed)
    if flat is not None:
        P = P.copy()
        P[:, 2] = flat[0] + (P[:, 2] - flat[0]) / flat[1]
    A, B = P[:-1].astype(np.float32), P[1:].astype(np.float32)

    def f(p):
        q = p
        if flat is not None:
            q = p.copy()
            q[..., 2] = flat[0] + (p[..., 2] - flat[0]) / flat[1]
        best = np.full(q.shape[:-1], 1e3, np.float32)
        for a, b, ra, rb in zip(A, B, R[:-1], R[1:]):
            np.minimum(best, taper(q, a, b, ra, rb), out=best)
        return best * (min(1, flat[1]) if flat is not None else 1)
    lo, hi = (P - R[:, None]).min(0), (P + R[:, None]).max(0)
    if flat is not None:
        lo[2], hi[2] = (flat[0] + (v - flat[0]) * flat[1] for v in (lo[2], hi[2]))
    return Solid(f, lo, hi, color, k)


def melt(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


class Piece:
    """Solids of one material: `add` melts, `cut` carves, `paint` sprays a mask."""

    def __init__(self, name, material):
        self.name, self.material, self.ops, self.sprays = name, material, [], []

    def add(self, *solids):
        self.ops += [(s, True) for s in solids]
        return self

    def cut(self, *solids):
        self.ops += [(s, False) for s in solids]
        return self

    def paint(self, mask, color):
        self.sprays.append((mask, color))
        return self

    def value(self, p):
        p = np.asarray(p, np.float32)
        d = np.full(p.shape[:-1], 1e3, np.float32)
        for s, union in self.ops:
            d = melt(d, s.f(p), s.k) if union else -melt(-d, s.f(p), s.k)
        return d

    def front(self, x, y, lift=0.0):
        """Surface point facing the viewer at (x, y) and its outward normal."""
        z = np.linspace(170, -60, 461)
        d = self.value(np.stack([np.full_like(z, x), np.full_like(z, y), z], -1))
        inside = np.nonzero(d < 0)[0]
        assert len(inside), f"{self.name}: nothing at {x}, {y}"
        i = inside[0]
        z0 = z[i - 1] + (z[i] - z[i - 1]) * d[i - 1] / (d[i - 1] - d[i])
        p = np.array([x, y, z0])
        e = np.eye(3) * .8
        n = self.value(p + e) - self.value(p - e)
        n = n / np.linalg.norm(n)
        return p + n * lift, n

    def trace(self, color, points, r, lift=0.0, k=2, n=4):
        """A tube drawn on the front surface through (x, y) points."""
        flat, rad = spline([(x, y, 0) for x, y in points], r, n)
        return tube(color, [self.front(x, y, lift)[0] for x, y, _ in flat], rad, k, 1)

    def build(self, h):
        solids = [s for s, union in self.ops if union]
        lo = np.min([s.lo for s in solids], 0) - 3 * h
        hi = np.max([s.hi for s in solids], 0) + 3 * h
        # Only blocks near a surface get every voxel; deep ones keep one value.
        n = 4
        shape = np.ceil((hi - lo) / (n * h)).astype(int) + 1
        field = np.full((*shape, n, n, n), FAR, np.float32)
        cell = np.stack(np.meshgrid(*[np.arange(n)] * 3, indexing="ij"), -1) * h
        for s, union in self.ops:
            reach = s.k + 8 * h
            a = np.clip(((s.lo - reach - lo) / (n * h)).astype(int), 0, shape)
            b = np.clip(((s.hi + reach - lo) / (n * h)).astype(int) + 1, 0, shape)
            if (b <= a).any():
                continue
            at = np.stack(np.meshgrid(*map(np.arange, a, b), indexing="ij"), -1).reshape(-1, 3)
            corner = (lo + at * n * h).astype(np.float32)
            mid = s.f(corner + (n - 1) * h / 2)
            near = np.abs(mid) < reach
            deep = mid <= -reach
            for ids, d in ((at[near], s.f((corner[near][:, None, None, None] + cell).astype(np.float32))),
                           (at[deep], mid[deep][:, None, None, None])):
                b = tuple(ids.T)
                field[b] = melt(field[b], d, s.k) if union else -melt(-field[b], d, s.k)
        field = field.transpose(0, 3, 1, 4, 2, 5).reshape(shape * n)
        v, t, _, _ = marching_cubes(field, 0, spacing=(h, h, h), gradient_direction="ascent", allow_degenerate=False)
        v = (v + lo).astype(np.float32)
        return self.crisp(v, t, self.colors(v))

    def crisp(self, v, t, rgb, rounds=2):
        """Split triangles along paint edges only, so a printed line stays sharp
        without a finer grid everywhere."""
        for _ in range(rounds):
            e = np.sort(t[:, [[0, 1], [1, 2], [2, 0]]], -1)
            hot = np.abs(rgb[e[..., 0]] - rgb[e[..., 1]]).max(-1) > .05
            if not hot.any():
                break
            pairs, ids = np.unique(e[hot], axis=0, return_inverse=True)
            mid = np.full(hot.shape, -1)
            mid[hot] = ids.ravel() + len(v)
            m = v[pairs].mean(1)
            d, g = self.value(m), [self.value(m + o) - self.value(m - o) for o in np.eye(3, dtype=np.float32) * .3]
            g = np.stack(g, -1)
            m = m - g / np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None] * np.clip(d, -.2, .2)[:, None]
            v, rgb = np.concatenate([v, m]), np.concatenate([rgb, self.colors(m)])
            count, out = hot.sum(1), [t[~hot.any(1)]]
            # Turn each triangle so its split edges come first, then cut it.
            turn = np.where(count == 1, hot.argmax(1), np.where(count == 2, (np.argmin(hot, 1) + 1) % 3, 0))
            order = (turn[:, None] + np.arange(3)) % 3
            (A, B, C), (x, y, z) = np.take_along_axis(t, order, 1).T, np.take_along_axis(mid, order, 1).T
            for n, cuts in ((1, ((A, x, C), (x, B, C))), (2, ((x, B, y), (A, x, y), (A, y, C))),
                            (3, ((A, x, z), (x, B, y), (z, y, C), (x, y, z)))):
                out += [np.stack(c, -1)[count == n] for c in cuts]
            t = np.concatenate(out)
        return v, t, rgb

    def colors(self, v):
        solids = [s for s, union in self.ops if union]
        best = np.full(len(v), 1e3, np.float32)
        ds = []
        for s in solids:
            near = np.nonzero(((v > s.lo - 9) & (v < s.hi + 9)).all(1))[0]
            d = s.f(v[near])
            best[near] = np.minimum(best[near], d)
            ds.append((s, near, d))
        rgb, w = np.zeros((len(v), 3), np.float32), np.full(len(v), 1e-9, np.float32)
        for s, near, d in ds:
            g = np.exp(-(d - best[near]) / .55)
            c = s.color(v[near]) if callable(s.color) else lin(s.color)
            rgb[near] += c * g[:, None]
            w[near] += g
        rgb /= w[:, None]
        for mask, color in self.sprays:
            m = np.clip(mask(v), 0, 1)[:, None]
            rgb = rgb * (1 - m) + (color(v) if callable(color) else lin(color)) * m
        for s, union in self.ops:
            if not union and s.color:
                near = np.nonzero(((v > s.lo - 3) & (v < s.hi + 3)).all(1))[0]
                m = 1 - step(.1, 1.3, s.f(v[near]))[:, None]
                rgb[near] = rgb[near] * (1 - m) + lin(s.color) * m
        return rgb

    def mesh(self, h, parent=None):
        return to_mesh(self.name, *self.build(h), self.material, parent)


def to_mesh(name, v, t, rgb, material, parent=None):
    import bpy  # The game build stops at plain arrays.
    m = bpy.data.meshes.new(name)
    co = np.stack([v[:, 0], -v[:, 2], v[:, 1]], -1).astype(np.float32) * .01
    m.vertices.add(len(co))
    m.vertices.foreach_set("co", co.ravel())
    m.loops.add(t.size)
    m.loops.foreach_set("vertex_index", t.astype(np.int32).ravel())
    m.polygons.add(len(t))
    m.polygons.foreach_set("loop_start", np.arange(0, t.size, t.shape[1], dtype=np.int32))
    m.update(calc_edges=True)
    assert not m.validate(), name
    m.shade_smooth()
    col = m.color_attributes.new("Paint", "FLOAT_COLOR", "POINT")
    col.data.foreach_set("color", np.column_stack([rgb, np.ones(len(rgb), np.float32)]).astype(np.float32).ravel())
    m.materials.append(material)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    o.parent = parent
    return o


def frame(n):
    z = np.array(n) / np.linalg.norm(n)
    x = np.cross([0, 1, 0], z)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(z, x), z], 1)


def dome(center, normal, r, bands):
    """A lacquered cap with ring-exact paint: bands = [(radius 0..1, color)]."""
    q = np.unique(np.concatenate([np.linspace(0, 1, 40)] + [[b - .006, b + .006] for b, _ in bands if b < 1]))
    q = q[(q >= 0) & (q <= 1)]
    a = np.linspace(0, 2 * np.pi, 96, endpoint=False)
    rx, ry, rz = r
    V, Col = [], []
    for u in q:
        z = math.sqrt(max(0, 1 - (u * .995) ** 2.6))
        V.append(np.stack([np.cos(a) * u * rx, np.sin(a) * u * ry, np.full_like(a, z * rz)], -1))
        color = next(c for b, c in bands if u <= b + 1e-6)
        Col.append(np.array([color(u, x) for x in a]) if callable(color) else np.repeat(lin(color)[None], len(a), 0))
    V, Col = np.concatenate(V), np.concatenate(Col).astype(np.float32)
    n = len(a)
    T = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(1, len(q) - 1) for i in range(n)]
    T = np.array(T)
    # The centre ring collapses to a point; start the fan at ring one.
    fan = np.array([[0, n + i, n + (i + 1) % n] for i in range(n)])
    T = np.concatenate([fan, T[:, [0, 1, 2]], T[:, [0, 2, 3]]])
    used = np.unique(T)
    back = np.zeros(len(V), int)
    back[used] = np.arange(len(used))
    P = np.array(center) + V[used] @ frame(normal).T
    return P.astype(np.float32), back[T], Col[used]


if __name__ == "__main__":
    a, b = np.array([0, 0, 0], np.float32), np.array([30, 10, -5], np.float32)
    p = np.random.default_rng(1).uniform(-40, 60, (500, 3)).astype(np.float32)
    u = np.linspace(0, 1, 4001)[:, None]
    balls = np.linalg.norm(p[:, None] - (a + u * (b - a)), axis=-1) - (18 - 14 * u[:, 0])
    assert np.abs(taper(p, a, b, 18, 4) - balls.min(1)).max() < .01
    toy = Piece("ball", None).add(ell("ffffff", (0, 0, 0), (20, 20, 20)))
    toy.paint(lambda v: (v[:, 0] > 3.1) & (v[:, 1] < v[:, 2]), "c02010")
    v, t, rgb = toy.build(1.5)
    edges = {(int(i), int(j)) for f in t for i, j in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))}
    assert len(edges) == t.size and all((j, i) in edges for i, j in edges), "split mesh has holes"
    assert np.abs(np.linalg.norm(v, axis=1) - 20).max() < .1, "split points left the surface"
    print("taper, paint edges ok", len(t))
