// Read the same metre-scale plan, doors and roof surveys as the WebGL fallback.
// Keep raw vertex buffers out of JSON, including the one shared tree prototype.
import { createCanvas } from '@napi-rs/canvas'
import { closeSync, mkdirSync, openSync, writeFileSync, writeSync } from 'node:fs'
import { createServer } from 'vite'
import * as THREE from 'three'

const out = '.blender-build/'
const file = out + 'layout.json'

export async function collect() {
  mkdirSync(out, { recursive: true })
  globalThis.document = {
    createElement(kind) {
      if (kind === 'canvas') return createCanvas(32, 32)
      throw new Error('Expected a drawing canvas, got ' + kind)
    },
  }
  const vite = await createServer({
    configFile: false, appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  const fd = openSync(out + 'geometry.bin', 'w')
  let offset = 0
  function buffer(array) {
    const data = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
    const start = offset
    offset += writeSync(fd, data)
    return [start, array.length]
  }
  try {
    const { createCampusScene } = await vite.ssrLoadModule('/src/map/campusScene.ts')
    const { addCampusBuildings } = await vite.ssrLoadModule('/src/map/campusBuildings.ts')
    const { addPavilion } = await vite.ssrLoadModule('/src/map/pavilion.ts')
    const { paint } = await vite.ssrLoadModule('/src/map/buildingMaterials.ts')
    const plan = await vite.ssrLoadModule('/src/data/campus.ts')
    const structures = new THREE.Group()
    const survey = {
      paint, masses: [], boxes: [], windows: [], meshes: [], traces: {},
      names: Object.fromEntries(plan.places.map(p => [p.id, p.name])),
      scale: plan.distanceToWorld(1), origin: plan.toWorld([0, 0]),
      bridge: plan.bridgeLandings, observatory: plan.observatoryPosition,
      bounds: plan.mapBounds, veranda: plan.longPavilionRing, gym: plan.footprint(665145000).slice(0, 4),
    }
    const { scene, lake, updateDetail } = createCampusScene((_, mark, highlight) => {
      const tag = (node, id) => { node.userData.place = id }
      addCampusBuildings(structures, tag, (id, points, y) => { survey.traces[id] = [points, y] }, survey)
      const pavilion = new THREE.Group()
      addPavilion(pavilion, tag)
      const roof = pavilion.children[0]
      survey.pavilion = [roof.position.x, roof.position.z, roof.rotation.y]
      roof.name = 'pavilion'
      // Retain the bronze portrait and hand-lettered plaque at their surveyed transforms.
      roof.userData.replace = true
      structures.add(roof)
      return () => {}
    })
    updateDetail(40)
    const images = new Map()
    const materials = new Map()
    function describe(mat) {
      if (materials.has(mat)) return materials.get(mat)
      const t = mat.map
      if (t && !images.has(t)) {
        const file = 'map-' + images.size + '.png'
        if (t.isDataTexture) {
          const { width, height, data } = t.image
          const canvas = createCanvas(width, height)
          const context = canvas.getContext('2d')
          const pixels = context.createImageData(width, height)
          pixels.data.set(data)
          context.putImageData(pixels, 0, 0)
          writeFileSync(out + file, canvas.toBuffer('image/png'))
        } else writeFileSync(out + file, t.image.toBuffer('image/png'))
        images.set(t, file)
      }
      const data = {
        name: mat === lake.material ? '湖水' : mat.name,
        color: mat.color.toArray(), rough: mat.roughness, metal: mat.metalness,
        tex: images.get(t), repeat: t?.repeat.toArray(), alpha: mat.transparent || !!mat.alphaTest,
        opacity: mat.opacity, id: materials.size,
      }
      materials.set(mat, data)
      return data
    }
    function capture(root, reference) {
      root.updateMatrixWorld(true)
      root.traverse(mesh => {
        if (!(mesh.isMesh || mesh.isLine) || mesh.userData.replace || mesh.material.isShadowMaterial) return
        const g = mesh.geometry
        if (!g.attributes.position || g.attributes.position.count === 0) return
        let owner = mesh
        while (owner.parent && !owner.name && !owner.userData.place) owner = owner.parent
        const id = owner.userData.place || owner.name
        // Rebuild the rolled metal dome and the entire barrel roof as profiled sections.
        if (!reference && (id === 'observatory' || mesh.isLine ||
          (id === 'gym' && ['silverRoof', 'flashing'].includes(mesh.material.name)))) return
        const attrs = {}
        for (const key of ['position','color','uv','normal']) {
          const attr = g.attributes[key]
          if (!attr) continue
          if (!attr.array.every(Number.isFinite)) throw Error(`Non-finite ${key} on ${id || g.type}`)
          attrs[key] = buffer(new Float32Array(attr.array))
        }
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        survey.meshes.push({
          id: reference ? id : id || (mesh.material.name === 'foliageRoof' ? 'auditorium' : 'innovation'),
          name: reference ? (survey.names[id] || mesh.material.name || '地景') : id, reference, attrs,
          index: g.index && buffer(new Uint32Array(g.index.array)),
          line: !!mesh.isLine, segments: !!mesh.isLineSegments,
          mats: materials.map(describe), groups: materials.length > 1 ? g.groups : [],
          matrix: mesh.matrixWorld.toArray(), instances: mesh.instanceMatrix && buffer(mesh.instanceMatrix.array),
          tints: mesh.instanceColor && buffer(mesh.instanceColor.array),
        })
      })
    }
    capture(structures, false)
    capture(scene, true)
    lake.dispose()
    writeFileSync(file, JSON.stringify(survey))
    console.log('Plan:', survey.masses.length, 'volumes,', survey.windows.length, 'openings,', survey.boxes.length, 'sections')
  } finally {
    closeSync(fd)
    await vite.close()
    delete globalThis.document
  }
}
