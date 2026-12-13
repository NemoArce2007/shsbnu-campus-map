"""Small repeatable PBR surfaces in metres. No photographs or external texture files."""
from functools import lru_cache
from pathlib import Path

import bpy
import numpy as np

CACHE = Path('.blender-build')
PAINT = {}
TILES = {}
SIZE = 256


@lru_cache(None)
def linear(code):
    rgb = bytes.fromhex(PAINT.get(code, code).removeprefix('#'))
    return tuple((c / 255 / 12.92 if c <= 10 else ((c / 255 + .055) / 1.055) ** 2.4) for c in rgb)


def image(name, pixels, data=False):
    h, w, _ = pixels.shape
    img = bpy.data.images.new(name, w, h, alpha=False, is_data=data)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[:, :, :3] = np.clip(pixels, 0, 1)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = str((CACHE / (name + '.png')).resolve())
    img.file_format = 'PNG'
    img.save()
    img.pack()
    return img


def tile(name, width, height, albedo, relief=None):
    normal = None
    if relief is not None:
        def slope(axis, span):
            return (np.roll(relief, 1, axis) - np.roll(relief, -1, axis)) * SIZE / (2 * span)
        n = np.stack((slope(1, width), slope(0, height), np.ones_like(relief)), -1)
        normal = image(name + '-normal', .5 + .5 * n / np.linalg.norm(n, axis=-1, keepdims=True), True)
    TILES[name] = (width, height, image(name, albedo), normal)


def palettes(plan):
    PAINT.update(plan['paint'])
    PAINT.update(studyBrick='#cc8371', diningBrick='#b76551', salmonBrick='#c57867',
                 scienceBrick='#cf8e79', staffBrick='#d88959', lime='#b0b766',
                 grayRoof='#7e8489', greenMembrane='#498271', foliageRoof='#586d46', metalDeck='#92a5bb',
                 glassBlue='#97c8e0', glassReflect='#aed3e7', glassDark='#749fbb')
    rng = np.random.default_rng(1953)
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    grain = rng.normal(0, .033, x.shape)
    # Half-bond red brick. Mortar is recessed and slightly less saturated.
    row = (y * 16).astype(int)
    u = (x * 8 + row * .5) % 8
    shade = rng.uniform(.79, 1.065, (16, 8))[row, u.astype(int)]
    edge = np.minimum(np.abs((u + .5) % 1 - .5) * .245, np.abs((y * 16 + .5) % 1 - .5) * .079)
    brick = np.clip((edge - .002 + grain * .02) / .005, 0, 1)
    albedo = (shade + grain * 1.8)[:, :, None] * (.79 + .21 * brick[:, :, None])
    tile('Masonry', 1.96, 1.264, albedo + (1-brick[:, :, None]) * [.05, .24, .43], brick * .004 + grain * .006)
    # Continuous granite and standing seams; low frequency changes survive at map scale.
    line = np.abs((x * 6 + .5) % 1 - .5)
    joint = np.abs((y * 3 + .5) % 1 - .5)
    panel = rng.uniform(.91, 1, (3, 6))[(y * 3).astype(int), (x * 6).astype(int)]
    tile('Cladding', 5.4, 3.6, (panel - .32 * (np.minimum(line, joint) < .013) + grain * .37)[:, :, None],
         .009 * np.minimum(1, np.minimum(line, joint) * 34))
    # Tileable mottling and oxidation at the standing seams.
    a, b = 2*np.pi*x, 2*np.pi*y
    patina = .092*np.cos(2*a + np.sin(3*b)) * np.sin(b + np.cos(a))
    patina += .024*np.sin(7*a + 3*np.sin(6*b))*np.cos(5*b + 2*np.sin(4*a))
    streak = .035*np.sin(a*14 + np.sin(2*b)) + grain*.95 + patina
    seam = np.clip(1 - line * 32, 0, 1)
    tile('Roofing', 4.8, 5.6, (.90 + streak + .11*seam - .21*(line < .023) - .08*(joint < .011))[:, :, None],
         .022 * seam + grain * .012)
    tile('Stone', 1.44, .72, (.86 + grain * 2 + .057*np.cos(42*x+np.sin(19*y)) -
                             .27 * ((x < .007) | (y < .011)))[:, :, None], grain * .006)
    # Jointed polished granite on the gate, with light mineral flecks.
    flecks = rng.random(x.shape) > .965
    veins = np.cos(37*x+9*y+np.sin(y*17)+grain)
    tile('Polished', 1.4, .68, (.90 + .036 * veins + grain*1.75 + flecks*.32 -
                               .31*((x<.009)|(y<.013)))[:, :, None] * [1.,.98,.92])
    PAINT.update(polishedStone='#574d49')
    # Four different panes, with independent roller blinds, mullion shade and soft
    # silhouettes. The web material adds the moving Fresnel highlight.
    horizon = .31 + .05*np.sin(x*32) + .046*np.sin(x*19) + grain * .33
    sky = np.clip((y-horizon)*12, 0, 1)
    uv = (x*4) % 1
    shade = np.minimum(1, np.minimum(1-y, np.minimum(uv,1-uv))*9)
    slot = (x*4).astype(int)
    blind = (y > np.choose(slot, [.97, .72, .94, .51])) * (.16 + .052 * np.sin(280*y))
    val = (.15 + .30*y + .118*sky + blind + .024*np.sin(x*85) + grain*.19) * (.39+.61*shade)
    drape = np.clip((np.choose(slot, [.18,-1,.38,-1]) - uv + .034*np.sin(5*y))*98, 0, 1)
    cloth = .48+.11*np.sin(41*uv+2*y)+.063*np.sin(131*uv+3*y)
    tile('Glazing', 1, 1, val[:, :, None] * [.9, .96, 1.0] +
         (drape * cloth * shade)[:, :, None]*[.97,.77,.59])


@lru_cache(None)
def material(name, tex=None, alpha=False, opacity=1., rough=.79, metal=0.):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    tree = mat.node_tree
    nodes, link = tree.nodes, tree.links.new
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Alpha'].default_value = opacity
    tint = nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Color'
    tint.location = (-680, 80)
    color = tint.outputs['Color']
    if name in TILES or tex:
        base = nodes.new('ShaderNodeTexImage')
        base.location = (-720, 420)
        if tex:
            base.image = bpy.data.images.load(str((CACHE / tex).resolve()), check_existing=True)
            base.image.pack()
            if alpha:
                link(base.outputs['Alpha'], bsdf.inputs['Alpha'])
        else:
            _, _, base.image, normal = TILES[name]
            if normal:
                height = nodes.new('ShaderNodeTexImage')
                height.image = normal
                height.location = (-720, -190)
                bump = nodes.new('ShaderNodeNormalMap')
                bump.location = (-300, -190)
                link(height.outputs['Color'], bump.inputs['Color'])
                link(bump.outputs['Normal'], bsdf.inputs['Normal'])
        blend = nodes.new('ShaderNodeMixRGB')
        blend.blend_type = 'MULTIPLY'
        blend.inputs[0].default_value = 1
        link(base.outputs['Color'], blend.inputs[1])
        link(color, blend.inputs[2])
        blend.location = (-290, 330)
        color = blend.outputs[0]
    link(color, bsdf.inputs['Base Color'])
    return mat


def finish(name):
    if name == 'DoorGlass':
        return material(name, opacity=.29, rough=.19, metal=.24)
    if name == 'Polished':
        return material(name, rough=.22, metal=.21)
    if name == 'Glazing':
        return material(name, rough=.23, metal=.12)
    if name == 'Alloy':
        return material(name, rough=.4, metal=.33)
    if name == 'Roofing':
        return material(name, rough=.59, metal=.09)
    return material(name)


@lru_cache(None)
def lake_material():
    # Object coordinates in metres keep one ripple scale in the pond and both streams.
    mat = material('翠湖 · 水波', rough=.135, metal=.24)
    tree = mat.node_tree
    nodes, link = tree.nodes, tree.links.new
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['IOR'].default_value = 1.333
    coords = nodes.new('ShaderNodeTexCoord')
    coords.location = (-940,-270)
    stretch = nodes.new('ShaderNodeVectorMath')
    stretch.operation = 'MULTIPLY'
    stretch.location = (-730,-270)
    stretch.inputs[1].default_value = (1.45,1,3.8)
    link(coords.outputs['Object'],stretch.inputs[0])
    noise = nodes.new('ShaderNodeTexNoise')
    noise.location = (-515,-270)
    noise.inputs['Scale'].default_value = 1.22
    noise.inputs['Detail'].default_value = 2.
    noise.inputs['Roughness'].default_value = .42
    noise.inputs['Distortion'].default_value = .32
    link(stretch.outputs[0],noise.inputs['Vector'])
    ripple = nodes.new('ShaderNodeBump')
    ripple.location = (-275,-245)
    ripple.inputs['Distance'].default_value = .046
    ripple.inputs['Strength'].default_value = .62
    link(noise.outputs['Fac'],ripple.inputs['Height'])
    link(ripple.outputs['Normal'],bsdf.inputs['Normal'])
    return mat
