"""The studio toys as game pieces: eight jointed parts each, light enough for the board.

  python tools/art/cast-photo/game.py [name ...]

Needs numpy, scikit-image and meshoptimizer, not Blender or the photo studio.
Writes public/assets/miniatures/cast.glb; name characters and an --out file to
try a few.
"""
import argparse
import ctypes
import json
import os
import struct
import sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np  # noqa: E402
from cast import CAST, Toy  # noqa: E402
from meshoptimizer._loader import lib  # noqa: E402
from sculpt import Piece, dome, step  # noqa: E402

UNIT = .00135  # Board units per sculpt millimetre.
VOXEL = 1.6
HEAD = {"mane", "manecurl", "ears", "horn", "crest", "scarf", "hair"}
EYES = {"spark", "lids", "smile"}
JOINTS = {
    "head": (0, 148, 0), "armL": (-46, 114, 0), "armR": (46, 114, 0),
    "legL": (-31, 54, 0), "legR": (31, 54, 0), "tail": (0, 48, -38), "body": (0, 0, 0),
}
OWN_JOINTS = {
    "guardian": {"head": (0, 148, 10), "armL": (-40, 84, 28), "armR": (40, 84, 28),
                 "legL": (-46, 84, -88), "legR": (46, 84, -88), "tail": (20, 92, -100)},
    "indigo": {"armL": (-40, 124, 0), "armR": (40, 124, 0), "legL": (-27, 52, 0), "legR": (27, 52, 0)},
}
MATERIALS = ("vinyl", "gloss", "eye", "horn", "gold", "cloth", "hair")


def part_of(piece, solid):
    if piece.name in EYES:
        return "eyes"
    return solid.part or ("head" if piece.name in HEAD or (solid.lo + solid.hi)[1] > 280 else "body")


def outward(v, t):
    """Cycles shades both sides of a face; the board draws only the outer one."""
    a, b, c = (v[t[:, i]] - v.mean(0) for i in range(3))
    return t if (a * np.cross(b, c)).sum() > 0 else t[:, ::-1]


def normals(v, t):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    face, n = np.cross(b - a, c - a), np.zeros_like(v)
    for i in range(3):
        np.add.at(n, t[:, i], face)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]


def shine(rgb, n):
    """Metal without a mirror: the studio's bright sky and dark horizon, painted on."""
    up = n[:, 1]
    k = .62 + .55 * step(.05, .75, up) - .30 * np.exp(-((up + .08) / .16) ** 2) + .12 * step(-.2, -.9, up)
    return rgb * k[:, None]


def shaded(rgb, v, n, solids):
    """Bake contact shade: how soon the toy itself blocks the way out."""
    dark = np.zeros(len(v), np.float32)
    for d, w in ((4, .5), (9, .3), (18, .2)):
        near = np.full(len(v), 1e3, np.float32)
        p = v + n * d
        for piece in solids:
            np.minimum(near, piece.value(p), out=near)
        dark += w * np.clip((d - near) / d, 0, 1)
    # Shade keeps its hue: dark channels fall faster than bright ones.
    return rgb ** (1 + .45 * dark[:, None]) * (1 - .42 * dark[:, None])


def mesh_tool(name, *args):
    """Call meshoptimizer directly: its Python wrapper passes 64-bit sizes as 32-bit."""
    call = getattr(lib, "meshopt_" + name)
    call.restype, call.argtypes = ctypes.c_size_t, None
    return call(*[a.ctypes.data_as(ctypes.c_void_p) if isinstance(a, np.ndarray)
                  else ctypes.c_float(a) if isinstance(a, float) else ctypes.c_size_t(a) for a in args])


def simplify(v, t, look, error, paint=60, sheen=2):
    """Fewest triangles within `error` mm of the sculpt. Paint and normals count
    as distance too, so colour edges and highlights stay in place."""
    extent = float(np.ptp(v, 0).max())
    weights = np.array([paint / extent] * 3 + [sheen / extent] * 3, np.float32)
    small = np.zeros(t.size, np.uint32)
    count = mesh_tool("simplifyWithAttributes", small, t.ravel(), t.size, v, len(v), 12, look, look.shape[1] * 4,
                      weights, len(weights), 0, 0, float(error / extent), 0, 0)
    small = small[:count]
    order = np.zeros_like(small)
    mesh_tool("optimizeVertexCache", order, small, count, len(v))
    return order


def figure(name, error):
    toy = Toy({m: m for m in MATERIALS})
    CAST[name](toy)
    pieces = [p for p in toy.pieces if p.ops]
    chunks, solids = defaultdict(list), defaultdict(list)
    for p in pieces:
        tags = [part_of(p, s) for s, _ in p.ops]
        for tag in dict.fromkeys(tags):
            q = Piece(p.name, p.material)
            q.ops, q.sprays = [op for op, own in zip(p.ops, tags) if own == tag], p.sprays
            solids[tag].append(q)
            chunks[tag].append((q, *q.build(VOXEL if p.name in ("skin", "mane", "scarf") else 1.0)))
    chunks["eyes"] += [(None, *dome(*d)) for d in toy.domes]
    chunks["body"] += [(None, v, np.concatenate([t[:, :3], t[:, [0, 2, 3]]]), rgb) for _, v, t, rgb, _ in toy.raw]
    joints = JOINTS | OWN_JOINTS.get(name, {})
    out, total = [], 0
    for tag, meshes in sorted(chunks.items()):
        V, T, N, RGB, at = [], [], [], [], 0
        for piece, v, t, rgb in meshes:
            t = outward(v, t)
            n = normals(v, t)
            if piece and piece.material == "gold":
                rgb = shine(rgb, n)
            # Nobody sees what sits inside a sibling that never moves apart.
            buried = np.zeros(len(v), bool)
            for other in solids["head" if tag == "eyes" else tag]:
                if other is not piece:
                    buried |= other.value(v) < -2
            t = t[~buried[t].all(1)]
            V, N, RGB = V + [v], N + [n], RGB + [rgb]
            T.append(t + at)
            at += len(v)
        v, n, rgb = (np.concatenate(a).astype(np.float32) for a in (V, N, RGB))
        t = np.concatenate(T).astype(np.uint32)
        # Positions carry the shape; paint and normals keep edges and sheen in place.
        look = np.ascontiguousarray(np.concatenate([np.clip(rgb, 0, 1) ** .45, n], 1), dtype=np.float32)
        # Faces are read first, and eyes are where they are read.
        t = simplify(v, t, look, error * (.3 if tag == "eyes" else 1))
        # Number the vertices by first use, which also packs best.
        used, first, t = np.unique(t, return_index=True, return_inverse=True)
        rank = np.argsort(first)
        used, t = used[rank], np.argsort(rank)[t].reshape(-1, 3)
        v, n, rgb = v[used], n[used], rgb[used]
        if tag != "eyes":
            rgb = shaded(rgb, v, n, [s for group in solids.values() for s in group])
        joint = joints[tag] if tag != "eyes" else (0, float((v[:, 1].min() + v[:, 1].max()) / 2), 0)
        out.append((f"{name}_{tag}", v, t, n, rgb, np.array(joint)))
        total += len(t)
    # Mascot.tsx looks these up by name, and indices are 16-bit.
    assert {t.split("_")[1] for t, *_ in out} == {*JOINTS, "eyes"} - ({"tail"} if name == "indigo" else set()), name
    assert all(len(v) < 65536 for _, v, *_ in out), name
    # Melted soles dip a few millimetres; stand the toy on the ground.
    sole = np.array([0, min(p[1][:, 1].min() for p in out), 0], np.float32)
    out = [(tag, v - sole, t, n, rgb, joint - sole) for tag, v, t, n, rgb, joint in out]
    print(f"{name:10} {total:6} triangles ", " ".join(f"{a[0].split('_')[1]} {len(a[2])}" for a in out), flush=True)
    return out


class Glb:
    """A binary glTF of plain meshes: float positions, 8-bit octahedral normals
    and 16-bit linear paint, all packed with EXT_meshopt_compression."""

    def __init__(self):
        self.packed, self.raw, self.doc = b"", 0, {
            "asset": {"version": "2.0", "generator": "tools/art/cast-photo/game.py"},
            "extensionsUsed": ["EXT_meshopt_compression", "KHR_mesh_quantization"],
            "extensionsRequired": ["EXT_meshopt_compression", "KHR_mesh_quantization"],
            "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [],
        }
        mesh_tool("encodeVertexVersion", 0)
        mesh_tool("encodeIndexVersion", 1)

    def accessor(self, data, kind, code, faces=False, octahedral=False, **more):
        data = np.ascontiguousarray(data)
        count, stride = len(data), data.dtype.itemsize if faces else data.strides[0]
        what = "Index" if faces else "Vertex"
        room = mesh_tool(f"encode{what}BufferBound", count, data.max() + 1 if faces else stride)
        pack = np.zeros(room, np.uint8)
        size = mesh_tool("encodeIndexBuffer", pack, room, data.astype(np.uint32), count) if faces else \
            mesh_tool("encodeVertexBuffer", pack, room, data, count, stride)
        assert size, "meshoptimizer could not pack a buffer"
        rule = {"buffer": 0, "byteOffset": len(self.packed), "byteLength": size, "byteStride": stride,
                "mode": "TRIANGLES" if faces else "ATTRIBUTES", "count": count}
        if octahedral:
            rule["filter"] = "OCTAHEDRAL"
        view = {"buffer": 1, "byteOffset": self.raw, "byteLength": data.nbytes, "extensions": {"EXT_meshopt_compression": rule}}
        if not faces:
            view["byteStride"] = stride
        self.packed += pack[:size].tobytes() + b"\0" * (-size % 4)
        self.raw += data.nbytes + -data.nbytes % 4
        self.doc["bufferViews"].append(view)
        self.doc["accessors"].append({"bufferView": len(self.doc["bufferViews"]) - 1, "componentType": code,
                                      "count": count, "type": kind, **more})
        return len(self.doc["accessors"]) - 1

    def add(self, name, v, t, n, rgb, joint):
        # A 1/16384 grid is .05 mm of sculpt and leaves few bits to pack.
        v = (np.round((v - joint) * UNIT * 16384) / 16384).astype(np.float32)
        octahedral = np.zeros((len(v), 4), np.int8)
        mesh_tool("encodeFilterOct", octahedral, len(v), 4, 8, np.column_stack([n, np.zeros(len(v))]).astype(np.float32))
        paint = np.column_stack([np.clip(rgb, 0, 1), np.ones(len(v))]) * 65535 + .5
        self.doc["meshes"].append({"name": name, "primitives": [{
            "attributes": {
                "POSITION": self.accessor(v, "VEC3", 5126, min=v.min(0).tolist(), max=v.max(0).tolist()),
                "NORMAL": self.accessor(octahedral, "VEC3", 5120, octahedral=True, normalized=True),
                "COLOR_0": self.accessor(paint.astype(np.uint16), "VEC4", 5123, normalized=True)},
            "indices": self.accessor(t.ravel().astype(np.uint16), "SCALAR", 5123, faces=True)}]})
        self.doc["scenes"][0]["nodes"].append(len(self.doc["nodes"]))
        self.doc["nodes"].append({"name": name, "mesh": len(self.doc["meshes"]) - 1,
                                  "translation": [round(float(x) * UNIT, 6) for x in joint]})

    def save(self, dest):
        self.doc["buffers"] = [{"byteLength": len(self.packed)},
                               {"byteLength": self.raw, "extensions": {"EXT_meshopt_compression": {"fallback": True}}}]
        doc = json.dumps(self.doc, separators=(",", ":")).encode()
        doc += b" " * (-len(doc) % 4)
        with open(dest, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(doc) + len(self.packed)))
            f.write(struct.pack("<II", len(doc), 0x4E4F534A) + doc)
            f.write(struct.pack("<II", len(self.packed), 0x004E4942) + self.packed)
        return 28 + len(doc) + len(self.packed)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("names", nargs="*", default=list(CAST))
    a.add_argument("--out", default=os.path.join(HERE, "../../../public/assets/miniatures/cast.glb"))
    a.add_argument("--error", type=float, default=.5, help="millimetres of sculpt the simplifier may lose")
    o = a.parse_args()
    glb = Glb()
    with ProcessPoolExecutor() as pool:
        for parts in pool.map(figure, o.names, [o.error] * len(o.names)):
            for part in parts:
                glb.add(*part)
    print(glb.save(o.out), "bytes", len(glb.doc["meshes"]), "meshes")


if __name__ == "__main__":
    main()
