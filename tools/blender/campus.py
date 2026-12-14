"""Run in Blender 4.5 LTS. Build a new scene or publish a hand-edited copy."""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
out = Path('.blender-build').resolve()
scene = bpy.context.scene


def export():
    # Keep the context, camera and lighting in the master only.
    bpy.ops.object.select_all(action='DESELECT')
    for obj in list(bpy.data.collections['Campus · GLB'].all_objects):
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/'architecture.glb'), export_format='GLB',
        use_selection=True, export_extras=True, export_yup=True, export_vertex_color='ACTIVE',
        export_all_vertex_colors=False, export_apply=True, export_cameras=False,
        export_lights=False, export_animations=False, export_image_format='AUTO')


def setup():
    from geometry import PLAN, at
    scene.unit_settings.system = 'METRIC'
    scene.name = '北京师大二附中 · 高中本部'
    scene.world.color = (.34,.43,.55)
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs[0].default_value = (.64,.79,1,1)
    sky.inputs[1].default_value = 1.42
    # Warm diffuse skylight, with a clearer blue zenith above the roof line.
    world = scene.world.node_tree
    vector = world.nodes.new('ShaderNodeTexCoord')
    axes = world.nodes.new('ShaderNodeSeparateXYZ')
    ramp = world.nodes.new('ShaderNodeValToRGB')
    world.links.new(vector.outputs['Generated'], axes.inputs[0])
    world.links.new(axes.outputs['Z'], ramp.inputs[0])
    ramp.color_ramp.elements[0].color = (.84,.91,1.,1.)
    ramp.color_ramp.elements[1].position = .7
    ramp.color_ramp.elements[1].color = (.18,.44,.9,1.)
    world.links.new(ramp.outputs['Color'], sky.inputs[0])
    sun = bpy.data.lights.new('午后日光',type='SUN')
    sun.energy, sun.angle = 3.65, .068
    sunlight = bpy.data.objects.new(sun.name, sun)
    scene.collection.objects.link(sunlight)
    sunlight.rotation_euler = Vector((-123,155,-190)).to_track_quat('-Z','Y').to_euler()
    studio = bpy.data.collections.new('摄影机与渲染背景')
    scene.collection.children.link(studio)
    def shot(name, point, offset, lens):
        settings = bpy.data.cameras.new(name)
        settings.lens = lens
        settings.clip_end = 2500
        camera = bpy.data.objects.new(name, settings)
        studio.objects.link(camera)
        camera.location = point + Vector(offset)
        camera.rotation_euler = (-Vector(offset)).to_track_quat('-Z','Y').to_euler()
        return camera
    scene.camera = camera = shot('校园全景', Vector((0,0,4)), (-154,-338,314), 40)
    camera.data.shift_y = -.035
    x, south, _ = PLAN['pavilion']
    shot('祖冲之亭', Vector((x+.82,-south,2.36)), (1.21,6.29,.04), 19.5)
    # Soft bounce from the paving on the north side of the pavilion.
    bounce = bpy.data.lights.new('步道漫反射',type='AREA')
    bounce.energy, bounce.shape, bounce.size = 385, 'DISK', 4.8
    fill = bpy.data.objects.new(bounce.name,bounce)
    studio.objects.link(fill)
    fill.location = Vector((x+1.7,-south+5.3,2.9))
    fill.rotation_euler = Vector((-.6,-4,-.6)).to_track_quat('-Z','Y').to_euler()
    shot('方正广场', at((493,199),11.15), (-34,7.1,-6), 24)
    shot('主席台', at((415,434),6.6), (-39,6,-3), 24)
    shot('艺术宫', at((849,454),7.5), (-25,4,-4), 24)
    a,b = PLAN['bridge']
    shot('翠湖桥', at(a,1.12).lerp(at(b,1.12),.5), (-12,-3.4,3.12), 29)
    shot('学校大门', at((58,177),3.6), (-20,8,-.8), 26)
    shot('博学楼', at((689,203),10.5), (-21,-79,37), 28)
    shot('博学楼南门', at((669,243),2.14), (0,-8.2,.12), 24)
    shot('中心花园', at((689,386),2), (12,-73,91), 40)
    shot('学子履印', at((633,301),1.31), (-10.07,.92,1.16), 24)
    shot('桥头', at((732,329),1.04), (-1.60,9.16,.71), 24)
    shot('天文馆', at(PLAN['observatory'],22.4), (-7,-12,8), 38)
    # An unselected studio floor receives the model's shadow in Cycles only.
    floor = bpy.data.meshes.new('背景')
    floor.from_pydata([(x,y,-5.1) for x,y in ((-2000,-2000),(2000,-2000),(2000,2000),(-2000,2000))],
                      [], [(0,1,2,3)])
    matte = bpy.data.materials.new('雾蓝')
    matte.diffuse_color = (.65,.78,.90,1)
    floor.materials.append(matte)
    base = bpy.data.objects.new('背景 · 仅渲染', floor)
    studio.objects.link(base)
    base.hide_viewport = True
    # Changing render visibility invalidates Blender's live collection iterator.
    for obj in list(bpy.data.collections['Campus · GLB'].all_objects):
        if obj.get('layer') == 'far':
            obj.hide_render = True
    scene.render.resolution_x, scene.render.resolution_y = 2560,1440
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'AgX'
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_distance = 245
            space.region_3d.view_rotation = camera.rotation_euler.to_quaternion()
            space.clip_end = 2000
            space.shading.light = 'STUDIO'
            space.shading.color_type = 'VERTEX'
            space.shading.show_cavity = True
            space.overlay.show_overlays = False


if '--publish' in sys.argv:
    export()
else:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    from geometry import PLAN, assemble
    from materials import palettes
    from site_mesh import import_part
    import architecture
    import frontages
    import landmarks

    palettes(PLAN)
    architecture.build()
    landmarks.build()
    frontages.build()
    assemble()
    for item in PLAN['meshes']:
        if not item['reference']:
            import_part(item)
    export()
    if '--quick' not in sys.argv:
        for item in PLAN['meshes']:
            if item['reference']:
                import_part(item)
        setup()
        bpy.ops.object.select_all(action='DESELECT')
        bpy.ops.file.pack_all()
        scene.render.filepath = '//campus-render.png'
        scene.render.image_settings.file_format = 'PNG'
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(out/'shsbnu-campus.blend'), compress=True)
