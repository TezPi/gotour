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
        obj.location.y += (i//5)*1.1 + (2.2 if asset == "scenery" else 0)


export("cast", ((name, mascot(name)) for name in COATS))
export("scenery", scenery())
folder = root / ".local/miniatures"
folder.mkdir(parents=True, exist_ok=True)
revision = 1
while (filename := folder / f"GoTour-{revision:03d}.blend").exists():
    revision += 1
bpy.ops.wm.save_as_mainfile(filepath=str(filename), copy=True, compress=True)
print(filename)
