"""Blender mesh tools. Author in board space (+Y up, +Z toward the viewer)."""
from math import cos, sin, pi, copysign
from mathutils import Vector, Euler
from functools import lru_cache
import bpy
import bmesh

TAU = pi * 2


@lru_cache(None)
def rgb(hexcode):
    def linear(v):
        c = int(v, 16) / 255
        return c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(linear(hexcode[i:i+2]) for i in (0, 2, 4))


def mix(a, b, t):
    t = min(1, max(0, t))
    return tuple(v * (1-t) + u * t for v, u in zip(rgb(a), rgb(b)))


def axes(p):
    return p[0], -p[2], p[1]


def power(x, p):
    return copysign(abs(x)**p, x)


class Form:
    """One coloured mesh per moving part or independently tinted material."""

    def __init__(self, name, pivot=(0, 0, 0)):
        self.name = name
        self.pivot = Vector(pivot)
        self.vertices, self.colors, self.faces = [], [], []

    def rings(self, rings, color, center=(0, 0, 0), angle=(0, 0, 0)):
        origin, rotation = Vector(center), Euler(angle).to_matrix()
        previous = None
        for ring in rings:
            row = []
            for point in ring:
                p = origin + rotation @ Vector(point)
                row.append(len(self.vertices))
                self.vertices.append(axes(p - self.pivot))
                self.colors.append((*((color(*p)) if callable(color) else rgb(color)), 1))
            if previous is None:
                if len(row) > 1:
                    self.faces.append(row[::-1])
            else:
                for i in range(max(len(previous), len(row))):
                    if len(previous) == 1:
                        self.faces.append((previous[0], row[i], row[i-1]))
                    elif len(row) == 1:
                        self.faces.append((previous[i-1], previous[i], row[0]))
                    else:
                        self.faces.append((previous[i-1], previous[i], row[i], row[i-1]))
            previous = row
        if len(previous) > 1:
            self.faces.append(previous)

    def lathe(self, c, center, profile, n=16, angle=(0, 0, 0), power_xy=1, pleats=0):
        rings = []
        for y, rx, rz, *shift in profile:
            dx, dz = shift or (0, 0)
            ring = []
            for j in range(n if rx else 1):
                a = TAU*j/n
                k = 1 + pleats*cos(12*a)
                ring.append((dx + rx*k*power(cos(a), power_xy), y, dz + rz*k*power(sin(a), power_xy)))
            rings.append(ring)
        self.rings(rings, c, center, angle)

    def oval(self, c, center, size, angle=(0, 0, 0), n=12, m=8, softness=1, taper=0):
        x, y, z = size
        profile = []
        for i in range(m+1):
            a = pi*(i/m - .5)
            k = 0 if i in (0, m) else power(cos(a), softness)*(1 - taper*sin(a))
            profile.append((power(sin(a), softness)*y, k*x, k*z))
        self.lathe(c, center, profile, n, angle, softness)

    def block(self, c, center, size, bevel=0, angle=(0, 0, 0)):
        x, y, z = [d/2 for d in size]
        b = min(bevel, x*.8, y*.8, z*.8)
        if not b:
            rings = [[(-x, h, -z), (x, h, -z), (x, h, z), (-x, h, z)] for h in (-y, y)]
        else:
            rings = []
            for h, r in ((-y, b*.18), (-y+b, b), (y-b, b), (y, b*.18)):
                row = []
                for i, (sx, sz) in enumerate(((1,1), (-1,1), (-1,-1), (1,-1))):
                    for a in (i*pi/2, (i+1)*pi/2):
                        row.append((sx*(x-b) + r*cos(a), h, sz*(z-b) + r*sin(a)))
                rings.append(row)
        self.rings(rings, c, center, angle)

    def stroke(self, c, path, radius, n=7):
        """Parallel transport along a tapered path, including pointed ends."""
        points = [Vector(p) for p in path]
        normal = None
        rings = []
        for i, p in enumerate(points):
            tangent = (points[min(i+1, len(points)-1)] - points[max(0, i-1)]).normalized()
            if normal is None:
                normal = tangent.orthogonal().normalized()
            binormal = tangent.cross(normal).normalized()
            normal = binormal.cross(tangent)
            r = radius[i] if isinstance(radius, (tuple, list)) else radius
            rings.append([p + r*(cos(TAU*j/n)*normal + sin(TAU*j/n)*binormal)
                          for j in range(n if r else 1)])
        self.rings(rings, c)

    def finish(self, collection, material):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        assert not mesh.validate(), self.name
        paint = mesh.color_attributes.new(name="Paint", type="BYTE_COLOR", domain="POINT")
        paint.data.foreach_set("color", [v for color in self.colors for v in color])
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        for face in bm.faces:
            face.smooth = True
        assert all(e.is_manifold for e in bm.edges), self.name
        assert all(f.calc_area() > 1e-12 for f in bm.faces), self.name
        bm.to_mesh(mesh)
        bm.free()
        mesh.set_sharp_from_angle(angle=1.03)
        mesh.materials.append(material)
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = axes(self.pivot)
        collection.objects.link(obj)
        return obj
