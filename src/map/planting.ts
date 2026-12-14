import * as THREE from 'three'
import { canopy, type Foliage, type GardenHabit } from './canopy'
import { seeded } from './buildingMaterials'
import { details } from './detailGeometry'
import { atHeight } from './geometry'
import { sward } from './sward'
import { gap } from './gardenTerrain'
import { gardenStepPaths, westGardenWater, cuihuWater, type Point } from '../data/campus'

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
  function treePit(p: Point) {
    const { x, z } = atHeight(p, 0)
    stems.box(x, .064, z, 1.4, .06, 1.4, '#a59e8f', .055)
    stems.box(x, .094, z, 1.26, .025, 1.26, '#514535', .055)
  }
  function gardenTree(p: Point, radius: number, height: number, tint: number, habit?: GardenHabit) {
    grove.tree(p, radius, height, tint, false, habit)
    shade(p, radius * .74)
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
  return { tree, gardenTree, bush, lamp, planter, treePit, finish }
}

// Small clumps of arching leaves frame the statue and the waterline.
// Build a single near-view mesh, with no transparent billboard sorting.
export function gardenGrass(rise: (p: Point) => number, willow: Point) {
  const random = seeded(17435)
  const cover = sward()
  const vertices: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const root = new THREE.Color('#3d4823')
  const tip = new THREE.Color('#93ac53')
  const tint = new THREE.Color()
  const blade = [[0.01, 0, -1], [0.01, 0, 1], [0.29, 0.76, -0.52], [0.29, 0.76, 0.52], [0.83, 0.91, 0]]
  function tuft(p: Point, a: number, scale: number, blades: number) {
    const base = atHeight(p, .099 + rise(p))
    const light = .76 + .3 * random() + .09 * Math.sin(.73*p[0] + .54*p[1])
    for (let j = 0; j < blades; j++) {
      const k = vertices.length / 3
      const h = scale * (0.11 + random() * 0.18)
      const w = scale * (0.006 + random() * 0.012)
      const lean = .33 + .67 * random()
      const angle = a + j * 2.4 + random()*.65
      const dx = Math.sin(angle), dz = Math.cos(angle)
      for (const [u, y, v] of blade) {
        vertices.push(base.x + dx*u*h*lean - dz*v*w, base.y + h*y*(1.16-.33*lean), base.z + dz*u*h*lean + dx*v*w)
        tint.lerpColors(root, tip, y * (0.61 + random() * 0.39))
        colors.push(tint.r*light, tint.g*light, tint.b*light)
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
      tuft(p, a, 1, 9)
    }
  }

  // A low sward to either side of the 2.08 m bridge approach. Follow the
  // pavement in plan coordinates and taper the east patch along the lake.
  for (const side of [-1, 1]) {
    // On the west verge short, dark blades fill the space below the hedge.
    const shaded = side < 0
    root.set(shaded ? '#19231a' : '#263122')
    tip.set(shaded ? '#617d47' : '#80964f')
    for (let i = 0; i < 2330; i++) {
      const t = random()
      const span = 4.78 + (13 + 3.1*Math.sin(9*t) + 5*random()) * random()**1.32
      const p: Point = [724 + 4*t + side*span, 283 + 31.6*t]
      if (gap(p,cuihuWater,true) < .25) continue
      const fade = THREE.MathUtils.smoothstep(span,10,20)
      const height = (.46 + .32*random() + .13*Math.sin(p[0]*.87+p[1]*.55)) * (1-.6*fade)
      const scale = height * THREE.MathUtils.smoothstep(span,4.4,6)
      // Deeper green at the willow's roots. Keep the whitewashed base clear.
      const distance = Math.hypot(p[0]-willow[0],p[1]-willow[1])
      const moisture = (.48 + .2*THREE.MathUtils.smoothstep(distance,4,17)) * (shaded ? .62 : 1)
      cover.scatter(atHeight(p, .112+rise(p)), .34+scale*1.66, moisture)
      if (scale > .22) tuft(p, random() * 6.28, scale*1.73, 6)
    }
  }
  // Short mixed grasses spread out in drifts rather than following the
  // stone centreline. Let the mown edge and the stream interrupt each patch.
  root.set('#42512d')
  tip.set('#93a65e')
  for (const [x,z,r,amount] of [
    [586,291,8,340], [595,306,10,350], [605,290,9,570],
    [620,304,8,420], [639,295,9,280], [649,318,9,220],
    [670,334,9,180], [687,371,11,265], [614,424,13,290],
  ]) {
    for (let i = 0; i < amount; i++) {
      const a = random()*Math.PI*2, d = Math.sqrt(random())*r
      const p: Point = [x+d*Math.cos(a),z+d*Math.sin(a)]
      const clear = gap(p,gardenStepPaths[0],false)
      if (clear < .46 || gap(p,westGardenWater,true) < .18) continue
      const scale = (.16+.28*random())*(1-.46*d/r)*THREE.MathUtils.smoothstep(clear, .4,.86)
      if (scale > .12) {
        cover.scatter(atHeight(p,.112+rise(p)),scale*1.7,.97)
        tuft(p, a, scale, 3)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }))
  mesh.receiveShadow = true
  mesh.add(cover.mesh())
  return mesh
}
