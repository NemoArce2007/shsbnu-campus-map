"""Bring surveyed details and a linked copy of the live landscape into the editable file."""
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
import numpy as np

from geometry import PLAN, SITE, model_object, tint_mesh, unwrap, local_origin
from materials import material, lake_material

DATA = Path('.blender-build/geometry.bin').read_bytes()
Y_UP = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
GROUPS = {}


def read(data, length, dtype='<f4'):
    offset, size = data
    return np.frombuffer(DATA, dtype=dtype, count=size, offset=offset).reshape(-1,length)


def matrix(row):
    return Matrix(np.asarray(row).reshape(4,4).T.tolist())


def import_part(item):
    attrs, mats = item['attrs'], item['mats']
    site, key = item['reference'], item['id']
    name = item['name'] if site else PLAN['names'].get(key, key)
    mesh = bpy.data.meshes.new(name)
    mat = mats[0]
    positions = read(attrs['position'], 3)
    indices = (read(item['index'], 1, '<u4').ravel() if item['index'] else np.arange(len(positions)))
    if item['line']:
        edges = indices.reshape(-1,2) if item['segments'] else np.column_stack([indices[:-1], indices[1:]])
        mesh.from_pydata(positions.tolist(), edges.tolist(), [])
    else:
        mesh.from_pydata(positions.tolist(), [], indices.reshape(-1,3).tolist())
        if 'uv' in attrs:
            uv = read(attrs['uv'], 2)[indices] * np.asarray(mat.get('repeat', [1,1]))
            unwrap(mesh, uv)
    if item['groups']:
        for group in item['groups']:
            first = group['start']//3
            for poly in mesh.polygons[first:first+group['count']//3]:
                poly.material_index = group['materialIndex']
    if 'normal' in attrs:
        mesh.normals_split_custom_set_from_vertices(read(attrs['normal'],3).tolist())
    rgb = read(attrs['color'],3) if 'color' in attrs else np.ones_like(positions)
    if len(mats) == 1:
        rgb = rgb * np.array(mat['color'])
    else:
        for group in item['groups']:
            sl = slice(group['start'],group['start']+group['count'])
            rgb[indices[sl]] = mats[group['materialIndex']]['color']
    tint_mesh(mesh, rgb)
    for desc in mats:
        if desc['name'] == '湖水':
            mesh.materials.append(lake_material())
            continue
        tex = desc.get('tex')
        name = 'Enamel' if not tex else 'Surface · ' + tex
        mesh.materials.append(material(name, tex, desc['alpha'], desc['opacity'],
                                      desc.get('rough',.75),desc.get('metal',0)))
    mesh.update()
    transform = Y_UP @ matrix(item['matrix'])
    if site:
        # Trees, banks and path stones share meshes, not copies of their triangle data.
        matrices = read(item['instances'],16) if 'instances' in item else [None]
        label = PLAN['names'].get(key, '地面与周边')
        if 'instances' in item:
            label = '树冠与灌木' if item.get('tints') and len(positions)>100 else '铺装、驳岸与小品'
        if label not in GROUPS:
            group = bpy.data.collections.new('参考 · ' + label)
            SITE.children.link(group)
            GROUPS[label] = group
        variants = {}
        for index, row in enumerate(matrices):
            if item.get('tints'):
                dye = tuple(np.round(read(item['tints'],3)[index]*48)/48)
                if dye not in variants:
                    copy = mesh.copy()
                    copy.color_attributes.remove(copy.color_attributes['Color'])
                    tint_mesh(copy, rgb*np.array(dye))
                    variants[dye] = copy
                prototype = variants[dye]
            else:
                prototype = mesh
            obj = bpy.data.objects.new('环境 · ' + item['name'], prototype)
            GROUPS[label].objects.link(obj)
            obj.matrix_world = transform if row is None else transform @ matrix(row)
    else:
        is_fence = key == 'fence'
        obj = bpy.data.objects.new(PLAN['names'].get(key,key) + ' · ' + (mat['name'] or '细部'),mesh)
        mesh.transform(transform)
        local_origin(obj)
        model_object(key, obj, 'far' if is_fence else 'base', not is_fence)
