import * as THREE from 'three'
import { canopy, type Foliage } from './canopy'
import { seeded } from './buildingMaterials'
import { details } from './detailGeometry'
import { atHeight } from './geometry'
import { gardenStepPaths, type Point } from '../data/campus'

export function planting(map: THREE.Group, shade: (point: Point, radius: number) => void,
  rise: (p: Point) => number, sprays: Foliage) {
  const grove = canopy(rise, sprays)
  const stems = details()
  function lamp(p: Point) {
    const at = (h: number) => atHeight(p, h + rise(p))
    stems.rod(at(0.12), at(0.4), 0.13, '#877e6c', 0.095)
    stems.rod(at(0.37), at(2.56), 0.053, '#9c9687', 0.042)
    stems.rod(at(2.49), at(2.58), 0.1, '#8a8169', 0.18, 12)
    stems.rod(at(2.58), at(2.87), 0.144, '#ffebbc', 0.18, 12)
    stems.rod(at(2.85), at(2.92), 0.23, '#867b66', 0.12, 12)
    stems.rod(at(2.92), at(3.03), 0.07, '#917f5f')
    stems.rod(at(3.03), at(3.14), 0.39, '#c0b290', 0.13, 20)
    shade(p, 0.45)
  }
  function planter(p: Point) {
    const base = atHeight(p, 0.29)
    stems.box(base.x, base.y, base.z, 1.58, 0.42, 1.31, '#795035', 0.06)
    for (const h of [0.21, 0.36, 0.51]) stems.box(base.x, h, base.z, 1.62, 0.04, 1.34, '#b7875d', 0.06)
    stems.box(base.x, 0.54, base.z, 1.48, 0.05, 1.21, '#514532', 0.06)
  }
  function gardenTree(p: Point, radius: number, height: number, tint: number) {
    grove.tree(p, radius, height, tint)
    shade(p, radius * 1.65)
  }
  function tree(p: Point, scale: number, tint: number, avenue = false) {
    const radius = (avenue ? 1.87 : 2.55) * scale
    grove.tree(p, radius, (avenue ? 4.58 : 4.2) * scale, tint, true)
    shade(p, radius * 1.53)
  }
  function bush(p: Point, y: number, r: number, height: number, tint: number) {
    grove.shrub(p, r, y + height * .82, tint)
    shade(p, r * 1.6)
  }
  function finish() {
    grove.finish(map)
    map.add(stems.mesh())
  }
  return { tree, gardenTree, bush, lamp, planter, finish }
}

// Small clumps of arching leaves frame the statue and the waterline.
// Build a single near-view mesh, with no transparent billboard sorting.
export function gardenGrass(rise: (p: Point) => number) {
  const random = seeded(17435)
  const vertices: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const root = new THREE.Color('#455d22')
  const tip = new THREE.Color('#a5bd55')
  const tint = new THREE.Color()
  const blade = [[0.01, 0, -1], [0.01, 0, 1], [0.29, 0.76, -0.52], [0.29, 0.76, 0.52], [0.83, 0.91, 0]]
  function tuft(p: Point, a: number, scale: number, blades: number) {
    const base = atHeight(p, 0.095 + rise(p))
    for (let j = 0; j < blades; j++) {
      const k = vertices.length / 3
      const h = scale * (0.13 + random() * 0.24)
      const w = scale * (0.011 + random() * 0.015)
      const angle = a + j * 2.4
      const dx = Math.sin(angle), dz = Math.cos(angle)
      for (const [u, y, v] of blade) {
        vertices.push(base.x + dx * u * h - dz * v * w, base.y + h * y, base.z + dz * u * h + dx * v * w)
        tint.lerpColors(root, tip, y * (0.61 + random() * 0.39))
        colors.push(tint.r, tint.g, tint.b)
      }
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4)
    }
  }
  for (const [x, z, radius, count] of [
    [769, 267, 4.8, 190], [778, 273, 5.3, 220], [764, 261, 2.6, 70],
    [772, 265, 3.5, 122], [744, 265, 3.1, 86], [779, 280, 5.3, 102],
    [771, 273, 3.4, 87], [767.5, 275, 2.1, 36], [748, 267, 2.4, 32],
    [751, 297, 3.5, 32], [775, 300, 3.1, 41], [764, 349, 2.8, 37],
    [685, 347, 4.8, 39], [610, 346, 3.9, 31], [638, 350, 4, 39],
    [601, 307, 3.9, 48], [611, 306, 2.6, 29], [617, 301, 2.1, 21],
    [629, 305, 3.5, 49], [629, 323, 3.8, 48], [639, 319, 3.7, 34],
    [645, 288, 3.8, 38], [677, 382, 4.1, 51], [652, 414, 4.8, 33],
  ]) {
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(random()) * radius
      const a = random() * Math.PI * 2
      const p: Point = [x + r * Math.sin(a), z + r * Math.cos(a)]
      // Include the tips of the arching blades when clearing the plinth.
      if (Math.abs(p[0] - 772) < 2.64 && Math.abs(p[1] - 271) < 2.32) continue
      tuft(p, a, 1, 13)
    }
  }

  // A low sward to either side of the 2.08 m bridge approach. Follow the
  // pavement in plan coordinates and taper the east patch along the lake.
  root.set('#263c20')
  tip.set('#87a34d')
  for (const side of [-1, 1]) {
    for (let i = 0; i < 1420; i++) {
      const t = random()
      const span = 5.05 + 13 * random()
      if (side > 0 && span > 17 - Math.max(0, t - .62) * 31) continue
      const p: Point = [724 + 4 * t + side * span, 288 + 26.6 * t]
      const height = .76 + .1 * Math.sin(p[0]) + .16 * random()
      tuft(p, random() * 6.28, height, 7)
    }
  }
  // A broken, shorter fringe beside 学子履印, clear of the flat treads.
  tip.set('#a6b864')
  for (let i = 0; i < 900; i++) {
    const j = i % 3
    const [a, b] = [gardenStepPaths[0][j], gardenStepPaths[0][j + 1]]
    const t = random()
    const x = a[0] + (b[0] - a[0]) * t
    const z = a[1] + (b[1] - a[1]) * t + (i % 2 ? 1 : -1) * (2.85 + 3 * random())
    tuft([x, z], random() * 6.28, .29 + .21 * random(), 5)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }))
  mesh.receiveShadow = true
  return mesh
}
