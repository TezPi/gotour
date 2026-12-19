"""Run with Blender 5.2 -b --factory-startup --python-exit-code 1 -P tools/art/miniatures/build.py."""
from pathlib import Path
import bpy
import sys
import json
import struct

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
sys.dont_write_bytecode = True
from characters import COATS, mascot
from scenery import scenery
from houses import houses

root = here.parents[2]
out = root / "public/assets/miniatures"
out.mkdir(parents=True, exist_ok=True)
assert bpy.app.background and not bpy.data.filepath and "--factory-startup" in sys.argv
scene = bpy.context.scene
for obj in list(scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
material = bpy.data.materials.new("Satin")
material.use_nodes = True
nodes = material.node_tree.nodes
paint = nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Paint"
shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
material.node_tree.links.new(paint.outputs["Color"], shader.inputs["Base Color"])
shader.inputs["Roughness"].default_value = .57


def export(asset, models):
    bpy.ops.object.select_all(action="DESELECT")
    offsets = []
    for i, (name, forms) in enumerate(models):
        collection = bpy.data.collections.new(name)
        scene.collection.children.link(collection)
        count = 0
        for f in forms:
            obj = f.finish(collection, material)
            obj.select_set(True)
            if asset == "cast":
                # The unit in the source sheets is independent of board-space units.
                obj.location *= .0011
                for v in obj.data.vertices:
                    v.co *= .0011
            offsets.append((obj, i))
            count += sum(len(p.vertices)-2 for p in obj.data.polygons)
        print(name, count, "triangles")
    bpy.context.view_layer.update()
    dest = out / (asset+".glb")
    bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB', use_selection=True,
        export_vertex_color='ACTIVE', export_materials='NONE', export_active_vertex_color_when_no_material=True,
        export_animations=False, export_meshopt_compression_enable=True, export_meshopt_extension='EXT_meshopt_compression')
    data = dest.read_bytes()
    doc = json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    assert 'EXT_meshopt_compression' in doc['extensionsUsed']
    assert all('COLOR_0' in mesh['primitives'][0]['attributes'] for mesh in doc['meshes'])
    print(asset, len(data), "bytes", len(doc["meshes"]), "meshes")
    for obj, i in offsets:
        obj.location.x += (i%5-2)*1.12
        obj.location.y += (i//5)*1.1 + {"cast":0, "scenery":2.2, "houses":4.4}[asset]


if "--houses-only" not in sys.argv:
    export("cast", ((name, mascot(name)) for name in COATS))
    export("scenery", scenery())
export("houses", houses())
# Readable colours for the editable scene. In the game the owner and light
# determine these colours on the unpainted trim and glass layers instead.
for obj in scene.objects:
    if obj.name.startswith("home"):
        obj.location.x *= .48
        obj.location.y = (obj.location.y-4.4)*.5 + (0 if "--houses-only" in sys.argv else 4.4)
        if obj.name.endswith(("_trim","_glass")):
            layer = obj.data.color_attributes["Paint"]
            tint = (.84,.18,.08) if obj.name.endswith("_trim") else (.06,.31,.56)
            for pixel in layer.data:
                pixel.color = (*[pixel.color[i]*v for i,v in enumerate(tint)], 1)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        view = area.spaces.active
        view.shading.color_type = 'VERTEX'
        view.overlay.show_overlays = False
        if "--houses-only" in sys.argv:
            view.region_3d.view_distance = 3.8
            view.region_3d.view_location = (0,.82,.15)
folder = root / ".local/miniatures"
folder.mkdir(parents=True, exist_ok=True)
revision = 1
label = "Houses" if "--houses-only" in sys.argv else "GoTour"
while (filename := folder / f"{label}-{revision:03d}.blend").exists():
    revision += 1
bpy.ops.wm.save_as_mainfile(filepath=str(filename), copy=True, compress=True)
print(filename)
