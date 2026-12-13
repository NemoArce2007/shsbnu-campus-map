"""Small repeatable PBR surfaces in metres. No photographs or external texture files."""
from functools import lru_cache
from pathlib import Path

import bpy
import numpy as np

CACHE = Path('.blender-build')
PAINT = {}
TILES = {}
SIZE = 256
PANE_COUNT = 8


def pane_uv(index, a=0., b=1.):
    # Inset the UVs so that smaller mip levels still see this room.
    l, r = ((index + .032 + .936*t) / PANE_COUNT for t in (a, b))
    return [(l,.016), (r,.016), (r,.984), (l,.984)]


def noise(rng, x, y, nx, ny):
    """Periodic value noise, optionally stretched in the direction of runoff."""
    grid = rng.uniform(-1, 1, (ny, nx))
    u, v = x * nx, y * ny
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)

    def mix(a, b, t):
        return a + (b-a) * (t*t*(3-2*t))

    def row(k):
        return mix(grid[k % ny, i % nx], grid[k % ny, (i+1) % nx], u-i)
    return mix(row(j), row(j+1), v-j)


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
            return (np.roll(relief, 1, axis) - np.roll(relief, -1, axis)) * relief.shape[axis] / (2 * span)
        n = np.stack((slope(1, width), slope(0, height), np.ones_like(relief)), -1)
        normal = image(name + '-normal', .5 + .5 * n / np.linalg.norm(n, axis=-1, keepdims=True), True)
    TILES[name] = (width, height, image(name, albedo), normal)


def classroom_uv(index):
    # Match the 4 x 4 atlas and leave a border for mip filtering.
    row, col = divmod(index, 4)
    return [((col+x)/4, (row+y)/4) for x,y in ((.035,.025),(.965,.025),(.965,.975),(.035,.975))]


def classroom_glass():
    """Rooms behind the glass. Exterior reflections are added by the viewer."""
    y, x = np.mgrid[0:768,0:384]
    room = (y//192)*4 + x//96
    u, v = (x%96+.5)/96, (y%192+.5)/192
    # Dark interiors, desaturated sky light, and light from the opposite wall.
    light = np.choose(room%4, [.047,.15,.294,.455]) * (.83 + .27*v)
    rear = (v>.31) & (v<.69) & ((u+.27*room) % .58 > .062)
    light += rear * (.023 + .012*(room%3))
    tint = light[:,:,None]*[.81,.90,.97]
    # Rollers at different stops, including the weighted bar and its shadow.
    stop = np.choose(np.clip(room-4,0,7), [.66,.49,.31,.19,.055,.08,.38,.56])
    fabric = .525 + .018*np.cos(158*v) + .028*np.sin(15*u + room)
    fabric *= 1 - .43*np.exp(-((v-stop)/.014)**2)
    linen = np.where((room%2==0)[:,:,None], [1.,.86,.71], [.74,.81,.83])
    roller = (room>=4) & (room<12) & (v>stop)
    tint = np.where(roller[:,:,None], fabric[:,:,None]*linen, tint)
    # Curtains drawn in from the jamb, with vertical folds and a soft edge.
    fold = u + .036*np.sin(3.7*v+room) + .045*v
    edge = np.choose(room%4, [.19,.41,.75,1.12])
    pleat = .435+.092*np.cos(48*fold)+.058*np.cos(96*fold+v*2)
    mix = (room>=12)*np.clip((edge-fold)*47, 0, 1)
    tint += mix[:,:,None]*(pleat[:,:,None]*[1.,.91,.74]-tint)
    reveal = .51+.49*np.clip((np.minimum(u,1-u)-.032)*10,0,1)
    reveal *= (.31+.69*np.clip((.976-v)*3.8,0,1))*(.5+.5*np.clip(v*10,0,1))
    tile('BoxueGlazing', 1, 1, tint*reveal[:,:,None])


def palettes(plan):
    PAINT.update(plan['paint'])
    PAINT.update(studyBrick='#dc9887', diningBrick='#b06f62', salmonBrick='#bd8375',
                 scienceBrick='#da9986', staffBrick='#ca8b6a', lime='#b0b766',
                 grayRoof='#7e8489', greenMembrane='#5b8278', foliageRoof='#586d46', metalDeck='#92a5bb',
                 glassBlue='#97abbc', glassReflect='#aebdca', glassDark='#778894')
    rng = np.random.default_rng(1953)
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    grain = rng.normal(0, .033, x.shape)
    # Staggered clay courses. Preserve the size in metres, but break up
    # individual brick edges and use a separate relief for the recessed joints.
    v, u = np.mgrid[0:384, 0:512] / np.array([384,512])[:,None,None]
    pores = rng.normal(0, .051, u.shape)
    fire = noise(rng,u,v,41,31)
    weather = noise(rng,u,v,13,3)*.045 + noise(rng,u,v,30,6)*.029
    course = v*20 + .013*fire
    row = np.floor(course).astype(int) % 20
    col = u*10 + .5*row + .006*fire
    slot = np.floor(col).astype(int) % 10
    edge = np.minimum(np.abs((col+.5)%1-.5)*.245, np.abs((course+.5)%1-.5)*.079)
    edge += pores*.016
    brick = np.clip((edge-.0028)/.0043, 0, 1)
    clay = rng.uniform(.82, 1.04, (20,10))[row,slot] + pores*.74 + .052*fire + weather*.75
    heat = rng.uniform(-.075,.075,(20,10))[row,slot] + fire*.042
    fired = clay[:,:,None] * (1 + heat[:,:,None]*[-.19,.45,1.])
    joint = (.71 + pores + .14*fire)[:,:,None] * [.92,1.3,1.37]
    color = joint + (fired-joint)*brick[:,:,None]
    color *= (1-.18*np.exp(-((edge-.004)/.002)**2))[:,:,None]
    tile('Masonry', 2.45, 1.58, color, brick*.0031 + pores*.006 + fire*.0014)
    # Continuous granite and standing seams; low frequency changes survive at map scale.
    line = np.abs((x * 6 + .5) % 1 - .5)
    joint = np.abs((y * 3 + .5) % 1 - .5)
    panel = rng.uniform(.91, 1, (3, 6))[(y * 3).astype(int), (x * 6).astype(int)]
    tile('Cladding', 5.4, 3.6, (panel - .32 * (np.minimum(line, joint) < .013) + grain * .37)[:, :, None],
         .009 * np.minimum(1, np.minimum(line, joint) * 34))
    # Tileable mottling and oxidation at the standing seams.
    patina = .088*noise(rng,x,y,4,4) + .035*noise(rng,x,y,18,21)
    streak = .043*noise(rng,x,y,63,3) + grain*.69 + patina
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
    # Eight bays with different light levels, shadowed heads, drawn fabric,
    # and partly lowered blinds. Reflections are added in world space at runtime.
    v, x = np.mgrid[0:256, 0:1024] / np.array([256,1024])[:,None,None]
    u = x*PANE_COUNT % 1
    bay = (x*PANE_COUNT).astype(int)
    head = np.clip((1-v)*4.2, 0, 1)
    edges = np.clip(np.minimum(u,1-u)*11, 0, 1)
    ao = (.49+.51*edges) * (.26+.74*head) * (.61+.39*np.clip(v*9,0,1))
    depth = np.choose(bay,[.036,.073,.142,.216,.106,.08,.116,.17])
    light = depth * (.65+.33*v+.07*np.cos(u*7+bay)) + .007*noise(rng,u,v,16,9)
    # Dim second row of windows across the classroom.
    rear = ((u+.09*bay) % .54 > .053) & (v > .4) & (v < .74)
    light += rear * .046 * (bay % 3 == 1)
    blind = (v > np.choose(bay,[1,1,1,1,.74,.44,1,.09])) * (.38+.11*np.sin(241*v))
    fold = u+.022*np.sin(v*5+bay*1.3)
    drape = (fold < np.choose(bay,[-1,-1,.09,-1,.23,-1,.48,.13])) | ((bay==6)&(fold>.86))
    cloth = .36 + .19*np.sin(60*fold) + .095*np.sin(142*fold + v*3)
    tint = light[:,:,None]*[.79,.87,1.] + (blind+drape*cloth)[:,:,None]*[1.,.85,.70]
    tile('Glazing', 1, 1, tint * ao[:,:,None])
    classroom_glass()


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
    if name in ('Glazing', 'BoxueGlazing'):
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
