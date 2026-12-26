"""Blender 4.3, metres. Run from the project root with blender -b -t 2 -P scripts/sculpt-face.py."""
import bpy
from math import sin, cos, exp, pi
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
# In game coordinates the player is on +Z. Put the seam behind the head.
def blender(x, y, z):
    return (x, -z, y)

def bell(x, y, w, h):
    return exp(-((x / w) ** 2 + (y / h) ** 2))

cols, rows = 36, 28
vertices, faces, uv = [], [], []
keys = {k: [] for k in ("Blink", "Brow", "Smile", "Jaw")}
for j in range(rows + 1):
    lat = pi * (.5 - j / rows)
    for i in range(cols + 1):
        lon = pi * (2 * i / cols - 1)
        x, y, z = .215 * sin(lon) * cos(lat), .215 * sin(lat), .215 * cos(lon) * cos(lat)
        front = max(0, cos(lon))
        a = abs(x)
        cheek = bell(a - .109, y + .05, .064, .06) * front
        orbit = bell(a - .075, y - .035, .05, .047) * front
        brow = bell(a - .08, y - .097, .054, .03) * front
        jaw = max(0, -sin(lat)) ** 2
        # Soft cheek plane, narrower jaw, chin and a shelf under each brow.
        x *= 1 + .048 * cheek - .115 * jaw
        z += .024 * cheek - .008 * orbit + .008 * brow + .013 * bell(x, y + .152, .09, .043) * front
        vertices.append(blender(x, y, z))
        uv.append((.5 + lon / 1.96, .5 + lat / 1.84))
        keys["Blink"].append(blender(x, y + (.035 - y) * orbit * .42, z + .006 * orbit))
        keys["Brow"].append(blender(x, y + .014 * brow, z + .003 * brow))
        keys["Smile"].append(blender(x * (1 + .036 * cheek), y + .01 * cheek, z + .006 * cheek))
        keys["Jaw"].append(blender(x, y - .024 * jaw, z - .009 * jaw))
        if i and j:
            n = len(vertices) - 1
            faces.append((n - cols - 2, n - 1, n, n - cols - 1))

mesh = bpy.data.meshes.new("Cheeks and jaw")
mesh.from_pydata(vertices, [], faces)
layer = mesh.uv_layers.new()
for poly in mesh.polygons:
    poly.use_smooth = True
    for loop in poly.loop_indices:
        layer.data[loop].uv = uv[mesh.loops[loop].vertex_index]
obj = bpy.data.objects.new("Face", mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
obj.shape_key_add(name="Basis")
for name, coords in keys.items():
    shape = obj.shape_key_add(name=name)
    for v, co in zip(shape.data, coords):
        v.co = co
out = Path(__file__).resolve().parents[1] / "public" / "models" / "face.glb"
out.parent.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_morph_normal=False,
                          export_animations=False, export_materials='NONE')
