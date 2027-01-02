"""Studio photo of one cast member.

  TEZPI_3D=/path/to/tezpi-3d-motion python photo.py calico out.png --size 800x1000 --spp 32 --voxel 1.6

  ... photo.py calico public/assets/miniatures/calico.webp --portrait --size 256x256

--portrait frames the face on a transparent ground for the player cards.
Needs the tezpi-3d-motion skill (kit3d.py, studio HDRIs) plus bpy, numpy and
scikit-image. The skill is not part of this repository.
"""
import argparse
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.environ["TEZPI_3D"], "scripts")]
import numpy as np  # noqa: E402
from kit3d import C, area, bump, cam, grid, lin, mat, quality, reset, save, studio, use  # noqa: E402
from cast import CAST, make  # noqa: E402

PAPER = {
    "calico": "#f2a99c", "scholar": "#fbbf3a", "indigo": "#f0c3a8", "tangerine": "#f3dcae", "mint": "#86d3c2",
    "ruby": "#f3c49c", "sun": "#58a6dc", "guardian": "#9a8bd0", "lion": "#e6d9c8",
}


def sweep(color):
    """Seamless paper: a floor that curves up into the wall."""
    q = np.linspace(0, math.pi / 2, 40)
    prof = [(-16, 0)] + [(4 + 4 * math.sin(a), 4 - 4 * math.cos(a)) for a in q] + [(8, 20)]
    V = [(x, y, z) for y, z in prof for x in np.linspace(-26, 26, 3)]
    m, t, b = mat("paper", Roughness=.78)
    # The camera sees the full colour; light bounced onto the toy is mostly
    # neutral, as with white flags just out of frame.
    c = np.array(lin(color)[:3])
    path, blend = t.nodes.new("ShaderNodeLightPath"), t.nodes.new("ShaderNodeMix")
    blend.data_type = "RGBA"
    blend.inputs[6].default_value = (*c, 1)
    blend.inputs[7].default_value = (*(c * .25 + c.mean() * .75), 1)
    t.links.new(path.outputs["Is Diffuse Ray"], blend.inputs[0])
    t.links.new(blend.outputs[2], b.inputs["Base Color"])
    bump(m, 90, .06, .004)
    return use(grid("paper", V, 3, len(prof), False), m)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("name", choices=CAST)
    a.add_argument("out")
    a.add_argument("--size", default="800x1000")
    a.add_argument("--spp", type=int, default=32)
    a.add_argument("--voxel", type=float, default=1.6)
    a.add_argument("--turn", type=float, default=-16)
    a.add_argument("--portrait", action="store_true")
    a.add_argument("--threads", type=int, default=0)
    a.add_argument("--crop", help="x0,y0,x1,y1 as fractions from the bottom left, to inspect a part at full size")
    o = a.parse_args()
    w, h = map(int, o.size.split("x"))
    reset(w, h, o.spp, o.portrait)
    quality(o.spp)
    if o.threads:
        C.scene.render.threads_mode, C.scene.render.threads = "FIXED", o.threads
    if o.crop:
        k = C.scene.render
        k.use_border = k.use_crop_to_border = True
        k.border_min_x, k.border_min_y, k.border_max_x, k.border_max_y = map(float, o.crop.split(","))
    warm, cool = (1, .94, .86), (.80, .90, 1)
    studio([(150, 40, 17, 30, warm, 4.2), (16, 24, 6, 44, cool, 3.2)], "studio_small_08", .14,
           amb=(.22, .21, .2) if o.portrait else (.05, .05, .055))
    if not o.portrait:
        sweep(PAPER[o.name])
    root = make(o.name, o.voxel, tail=not o.portrait)
    root.rotation_euler.z = math.radians(o.turn)
    area((-5.2, -6.5, 7.5), (0, 0, 1.6), 2.4, 400, warm)
    area((5.5, -3.0, 4.0), (0, 0, 1.8), 2.2, 60, cool)
    area((3.4, 4.4, 5.6), (0, 0, 2.4), 1.6, 230, (1, .97, .92))
    if o.portrait:
        # The same scale for everyone, hung from the tip of the ears or horns.
        # Without the tail, whose tip would float in at the edge.
        top = max((q.matrix_world @ v.co).z for q in root.children for v in q.data.vertices)
        cam((0, -15.5, top - .5), (0, 0, top - 1.44), 172)
        k = C.scene.render.image_settings
        k.file_format, k.color_mode, k.quality = "WEBP", "RGBA", 90
    else:
        cam((0, -15.5, 3.0), (0, 0, 1.80), 112, f=6.3, dist=14.9)
    save(os.path.abspath(o.out))


main()
