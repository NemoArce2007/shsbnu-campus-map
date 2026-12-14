"""Blender Z-up construction, in real-world metres. North is +Y."""
import json
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import numpy as np

from materials import TILES, finish, linear

PLAN = json.loads(Path('.blender-build/layout.json').read_text(encoding='utf8'))
X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
MODEL = bpy.data.collections.new('Campus · GLB')
SITE = bpy.data.collections.new('Site · Three.js')
SCENE = bpy.context.scene
for collection in (MODEL, SITE):
    SCENE.collection.children.link(collection)
PARTS = {}
TRACES = PLAN['traces']
GROUPS = {}
PROXIES = []


def at(point, z=0):
    x, y = PLAN['origin']
    s = PLAN['scale']
    return Vector((x + s*point[0], -y - s*point[1], z))


def collection(key):
    if key not in GROUPS:
        name = PLAN['names'].get(key, '校园围墙')
        group = bpy.data.collections.new(name + ' · ' + key)
        MODEL.children.link(group)
        GROUPS[key] = group
    return GROUPS[key]


def model_object(key, obj, layer='base', pick=True):
    collection(key).objects.link(obj)
    obj['campus'] = key
    obj['layer'] = layer
    obj['pick'] = pick
    if key in TRACES and pick and layer == 'base':
        obj['outline'] = json.dumps(TRACES.pop(key), separators=(',', ':'))


def tint_mesh(mesh, colors):
    data = np.empty((len(colors), 4), dtype=np.float32)
    data[:, :3] = colors
    data[:, 3] = 1
    attr = mesh.color_attributes.new(name='Color', type='BYTE_COLOR', domain='POINT')
    attr.data.foreach_set('color', data.ravel())
    mesh.color_attributes.active_color = attr


def unwrap(mesh, uv):
    coords = mesh.uv_layers.new(name='UVMap')
    coords.data.foreach_set('uv', np.ascontiguousarray(uv, dtype=np.float32).ravel())


def local_origin(obj):
    # Give each editable piece a useful pivot, including when re-exporting by hand.
    mesh = obj.data
    center = sum((Vector(v) for v in obj.bound_box), Vector()) / 8
    mesh.transform(Matrix.Translation(-center))
    obj.location = center


class Part:
    def __init__(self, key, label, layer, surface, pick):
        self.key, self.label, self.layer, self.surface, self.pick = key, label, layer, surface, pick
        self.vertices, self.faces, self.colors, self.uv = [], [], [], []
        self.tile = TILES.get(surface, (1.,1.))[:2]

    def face(self, points, color, uv=None, shades=None):
        n = len(points)
        index = len(self.vertices)
        self.vertices.extend(points)
        self.faces.append(tuple(range(index, index+n)))
        rgb = linear(color)
        if shades is None:
            self.colors.extend([rgb]*n)
        else:
            self.colors.extend(tuple(t*v for v in rgb) for t in shades)
        if uv is not None:
            self.uv.extend(uv)
        elif self.surface in TILES:
            a, b = self.tile
            self.uv.extend((p.x/a, p.y/b) for p in points)

    def box(self, center, w, d, h, color, axis=X, up=Z):
        u, v, n = axis*(abs(w)*.5), up.cross(axis)*(abs(d)*.5), up*(abs(h)*.5)
        vertices = [center + dx*u + dy*v + dz*n for dz in [-1, 1]
                    for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        k = len(self.vertices)
        self.vertices.extend(vertices)
        self.faces.extend(tuple(k+i for i in f) for f in (
            (3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)))
        rgb = linear(color)
        self.colors.extend([tuple(x*.79 for x in rgb)]*4 + [rgb]*4)

    def rod(self, a, b, base, color, top=None, sides=8):
        diff = b-a
        if diff.length < .0001:
            return
        v = diff.normalized()
        u = v.orthogonal().normalized()
        w = v.cross(u)
        radius = base if top is None else top
        section = [u*cos(tau*i/sides) + w*sin(tau*i/sides) for i in range(sides)]
        lo, hi = [a+p*base for p in section], [b+p*radius for p in section]
        for i in range(sides):
            self.face([lo[i-1],lo[i],hi[i],hi[i-1]],color)
        self.face(lo[::-1],color)
        self.face(hi,color)

    def connect(self, lower, upper, color, shade=None):
        for i in range(len(lower)-1):
            self.face([lower[i],lower[i+1],upper[i+1],upper[i]],color,shades=shade)

    def bake(self, tree):
        # Integrate visible sky over the outward-facing hemisphere of the
        # facade. Close reveals and tall buildings across a courtyard block
        # different amounts of diffuse light. The moving shadow stays in WebGL.
        directions = []
        for i in range(32):
            z = (i + .5)/32
            r = (1-z*z)**.5
            directions.append(Vector((r*cos(2.4*i), r*sin(2.4*i), z)))
        for face in self.faces:
            a,b,c = (self.vertices[i] for i in face[:3])
            n = (b-a).cross(c-a).normalized()
            rays = [(d,n.dot(d)) for d in directions if n.dot(d) > 0]
            total = sum(weight for _,weight in rays)
            if total < .001:
                continue
            for i in face:
                p = self.vertices[i] + .085*n + .035*Z
                near, sky = 0., 0.
                for d,weight in rays:
                    dist = tree.ray_cast(p,d,38)[3]
                    if dist is None:
                        continue
                    near += weight * max(0.,1-dist/6)
                    sky += weight * (1-dist/38)
                # Leave a small amount of warmer light bounced off the paving.
                exposure = 1 - .32*near/total - .45*sky/total
                bounce = .061*max(0., 1-p.z/7)*(1-abs(n.z))
                self.colors[i] = tuple(x*(exposure + bounce*t) for x,t in zip(self.colors[i],(1,.79,.53)))

    def create(self):
        name = PLAN['names'].get(self.key, self.key) + ' · ' + self.label
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        tint_mesh(mesh, self.colors)
        if self.uv:
            unwrap(mesh, self.uv)
        mesh.materials.append(finish(self.surface))
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        model_object(self.key, obj, self.layer, self.pick)
        local_origin(obj)


def part(key, label, surface='Paint', layer='base', pick=False):
    k = (key, label, layer, surface, pick)
    if k not in PARTS:
        PARTS[k] = Part(*k)
    return PARTS[k]


def assemble():
    points, faces = [], []
    for v in PROXIES:
        faces.append(tuple(range(len(points),len(points)+len(v))))
        points.extend(v)
    tree = BVHTree.FromPolygons(points, faces)
    for piece in PARTS.values():
        if not piece.vertices:
            continue
        if piece.label in ('外墙','屋面','勒脚'):
            piece.bake(tree)
        piece.create()
    assert not TRACES, 'Missing outlines for ' + str(TRACES.keys())
