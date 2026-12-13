import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { getBounds, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { createServer } from 'vite'
import { Vector3 } from 'three'

// Verify the interpolated surface beneath the walks and landmark bases.
function checkGarden(plan, { geometry, rise }) {
  function profile(line, closed = false) {
    const segments = closed ? [...line, line[0]] : line
    return segments.slice(1).flatMap((end, i) => {
      const start = segments[i]
      const steps = Math.ceil(Math.hypot(end[0] - start[0], end[1] - start[1])) || 1
      return Array.from({ length: steps + 1 }, (_, j) =>
        rise(start.map((coord, k) => coord + (end[k] - coord) * j / steps)))
    })
  }
  const flat = [
    ...plan.gardenPaths.flatMap(path => profile(path.points)),
    ...[plan.cuihuWater, plan.westGardenWater, plan.golfGreen].flatMap(ring => profile(ring, true)),
    ...[plan.mottoStonePosition, plan.petrifiedWoodPosition, plan.sailsPosition].map(rise),
  ]
  assert(flat.every(h => Math.abs(h) < .001), 'The garden slopes overlap a path, pond or landmark')
  for (const path of plan.gardenStepPaths) {
    const heights = profile(path)
    assert(heights.every(Number.isFinite) && Math.max(...heights) - Math.min(...heights) > .2,
      'Missing relief along the stones')
    // Each interval is at most one plan unit. Catch steep spikes beside
    // the channels, where a sharp transition can expose a whole tread.
    const limit = plan.distanceToWorld(1) * .5
    assert(heights.slice(1).every((h,i) => Math.abs(h - heights[i]) < limit),
      'Check the slope of the bank under the stepping stones')
  }
  geometry.dispose()
}

// A single clump in oblique sun should darken two different places. Check
// projection, smooth falloff and the zero border sampled outside the garden.
function checkCanopy(plan, gardenLight) {
  const [x, z] = plan.toWorld(plan.sailsPosition)
  const light = gardenLight(new Vector3(1, 2, 1))
  light.cover(new Vector3(x, 6, z), 2)
  const { mask, origin, span } = light.bake()
  const { width, height, data } = mask.image
  const read = (dx, dz, channel) => {
    const i = Math.floor((x + dx - origin.x) * width / span.x)
    const j = Math.floor((z + dz - origin.y) * height / span.y)
    return data[2 * (j * width + i) + channel]
  }
  assert(read(-3,-3,0) > read(-2,-3,0) && read(-2,-3,0) > read(-1,-3,0), 'Abrupt or misplaced sun shadow')
  assert(read(0,0,1) > read(-3,-3,1), 'Overhead shade should stay below the tree')
  assert(!data[0] && !data[1] && !data.at(-1) && !data.at(-2), 'Canopy shadow outside garden')
  mask.dispose()
}

// Re-open the compressed, self-contained web asset, including after manual Blender edits.
export async function checkModel(path) {
  await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const root = (await io.read(path)).getRoot()
  assert.equal(root.listScenes().length, 1)
  assert(root.listExtensionsRequired().some(ext => ext.extensionName === 'EXT_meshopt_compression'))
  assert(root.listTextures().every(t => t.getImage()?.length && !t.getURI()), 'Expected embedded textures')
  assert(root.listMaterials().some(m => m.getName() === 'Glazing' && m.getBaseColorTexture()))
  assert(root.listMaterials().some(m => m.getName() === 'Masonry' && m.getNormalTexture()))

  const vite = await createServer({
    configFile: false, appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  let plan
  try {
    plan = await vite.ssrLoadModule('/src/data/campus.ts')
    const { gardenTerrain } = await vite.ssrLoadModule('/src/map/gardenTerrain.ts')
    checkGarden(plan, gardenTerrain())
    const { gardenLight } = await vite.ssrLoadModule('/src/map/gardenLight.ts')
    checkCanopy(plan, gardenLight)
  } finally {
    await vite.close()
  }
  const points = new Map(plan.places.map(p => [p.id, p]))
  const buildings = plan.places.filter(p => p.category === 'building').map(p => p.id)
  const outlined = [...buildings, 'hall', 'auditorium', 'garden-veranda']
  const expected = [...outlined, 'gate', 'bridge', 'pavilion', 'observatory']
  const outlines = new Set()
  const bounds = new Map()
  const triangles = { base: 0, near: 0, far: 0 }
  const classroomPanes = new Set()
  root.listScenes()[0].traverse(node => {
    const mesh = node.getMesh()
    if (!mesh) return
    const { campus, layer, pick, outline } = node.getExtras()
    const name = node.getName()
    assert(points.has(campus) || campus === 'fence', 'Unknown location for ' + name)
    assert(Object.hasOwn(triangles, layer), 'Missing layer on ' + name)
    for (const primitive of mesh.listPrimitives()) {
      assert.equal(primitive.getMode(), 4, 'Only triangle meshes are supported')
      const position = primitive.getAttribute('POSITION')
      assert(position?.getCount() && primitive.getAttribute('NORMAL'), name)
      const material = primitive.getMaterial()
      if (material?.getBaseColorTexture() || material?.getNormalTexture()) {
        const uv = primitive.getAttribute('TEXCOORD_0')
        assert(uv && uv.getCount() === position.getCount() && uv.getArray().every(Number.isFinite),
          'Missing or invalid surface UVs on ' + name)
        if (material.getName() === 'BoxueGlazing') {
          assert.equal(campus, 'boxue')
          const pair = []
          for (let i = 0; i < uv.getCount(); i++) {
            const [u,v] = uv.getElement(i, pair)
            classroomPanes.add(Math.floor(u*4) + 4*Math.floor(v*4))
          }
        }
      }
      const faces = (primitive.getIndices() || position).getCount() / 3
      assert(Number.isInteger(faces) && faces > 0, name)
      triangles[layer] += faces
    }
    const box = getBounds(node)
    assert([...box.min, ...box.max].every(Number.isFinite), name)
    if (layer === 'base' && pick) {
      const previous = bounds.get(campus)
      if (previous) {
        for (const i of [0, 1, 2]) {
          box.min[i] = Math.min(previous.min[i], box.min[i])
          box.max[i] = Math.max(previous.max[i], box.max[i])
        }
      }
      bounds.set(campus, box)
    }
    if (outline) {
      const [ring, height] = JSON.parse(outline)
      assert(ring.length >= 3 && ring.every(p => p.length === 2 && p.every(Number.isFinite)))
      assert(height > 0 && Number.isFinite(height))
      assert(!outlines.has(campus), 'Duplicate outline for ' + campus)
      outlines.add(campus)
    }
  })
  // Catch common export errors such as lost picking metadata, wrong units or a flipped north axis.
  for (const id of expected) {
    const place = points.get(id)
    const box = bounds.get(id)
    assert(box, 'No selectable base for ' + id)
    const [x, z] = plan.toWorld(place.at)
    for (const [i, value] of [[0,x], [2,z]]) {
      assert(value >= box.min[i]-2 && value <= box.max[i]+2, id + ' is misaligned with its label')
    }
    assert(Math.abs(box.max[1] - place.height) < 5, 'Check the height of ' + id)
  }
  for (const id of outlined) assert(outlines.has(id), 'Missing outline for ' + id)
  assert(classroomPanes.size > 1, 'Missing classroom texture or lost window variation')
  assert(triangles.near && triangles.far)
  console.log('Checked', bounds.size, 'selectable locations,', outlines.size, 'outlines,',
    root.listTextures().length, 'textures,', statSync(path).size, 'bytes')
  console.log('Triangles in overview:', triangles.base + triangles.far, 'close-up:', triangles.base + triangles.near)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await checkModel('src/models/campus.glb')
