import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'
import { branchMesh } from './bark'
import { atHeight } from './geometry'
import type { Point } from '../data/campus'

// Narrow lanceolate leaves carried by pendant whips. A curved strip follows
// each group of shoots, keeping the whole canopy in a single draw call.
function willowLeaves() {
  return canvasTexture((ctx, size) => {
    const random = seeded(4311)
    for (let i = 0; i < 10; i++) {
      const x = (.13 + .74 * random()) * size
      const height = (.51 + random() * .48) * size
      const spread = (.5 - x / size) * .29
      const wave = random() * 6.28
      const at = (u: number) => x + size * (u * spread + .025 * Math.sin(u * 9 + wave))
      ctx.strokeStyle = '#848044'
      ctx.lineWidth = 1.42
      ctx.beginPath()
      for (let j = 0; j <= 32; j++) ctx.lineTo(at(j / 32), j * height / 32)
      ctx.stroke()
      for (let j = 0; j < 52; j++) {
        const u = j / 52
        const length = size * (.034 + .078 * random()) * (1 - u * .24)
        ctx.save()
        ctx.translate(at(u), u * height)
        ctx.rotate((.31 + random() * .66) * (j % 2 ? 1 : -1))
        ctx.fillStyle = ['#e6e9cc', '#a5b494', '#fffed3', '#cecf9b'][j % 4]
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(-.22 * length, .47 * length, 0, length)
        ctx.quadraticCurveTo(.10 * length, .58 * length, 0, 0)
        ctx.fill()
        ctx.restore()
      }
    }
  }, undefined, 512)
}

export function willowModel(bark: THREE.MeshStandardMaterial,
  cover: (p: THREE.Vector3, size: number) => void) {
  const random = seeded(267)
  const tree = new THREE.Group()
  const tips: THREE.Vector3[] = []
  const boughs = branchMesh(bark)
  const vertices: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = []
  const offset = (a: number, r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
  const base = new THREE.Vector3(0, -.03, 0)
  const trunk = offset(.28,.014,1.12)
  const shoulder = offset(2.76,.158,3.92)
  const leader = offset(.23,.32,4.57)
  boughs.limb(base, trunk, .279, .236, true)
  boughs.limb(trunk, shoulder, .236, .219)
  boughs.limb(shoulder,leader,.211,.084)
  for (let i = 0; i < 13; i++) {
    const pendant = i >= 11
    const a = pendant ? (i-11) * .74 : i * 2.4
    const radius = 2.25 + random() * 1.57
    const height = 6.47 + random() * 2.29 - .34 * radius
    const fork = shoulder.clone().lerp(leader, (i*.382)%1)
    const joint = offset(a, radius * .38, fork.y + .69 + random() * .71)
    const apex = offset(a + .27, radius * .8, height)
    const elbow = fork.clone().lerp(joint,.47).add(offset(a-.77,.114,.23))
    boughs.limb(fork, elbow, .113, .092)
    boughs.limb(elbow, joint, .097, .075)
    boughs.limb(joint, apex, .083, .031)
    for (let j = 0; j < 10; j++) {
      const bearing = a + (random() - .5) * .96
      const reach = radius * (pendant ? .33 + random()*.26 : .48 + random() * .71)
      const top = height + .24 * random()
      // Carry lower shoots over the water, leaving clearance above the walk.
      const clearance = Math.cos(bearing) * reach < -.16 ? 5.03 : 1.34
      const length = Math.min(Math.max(.19, top - clearance), pendant ? 5.76 : 4.18 + 1.86 * random())
      const tip = offset(bearing, reach, top)
      // Sample the hanging sprays below their supporting branch.
      tips.push(offset(bearing, reach + .42, top - .31*length))
      boughs.limb(apex, tip, .031, .012)
      const width = .42 + random() * .47 + (pendant ? .14 : 0)
      const right = offset(bearing + .4 + 2.4 * random(), width, 0)
      const tint = new THREE.Color(['#5b7343', '#425c37', '#747d48', '#677946'][j % 4])
      const first = vertices.length / 3
      for (let k = 0; k <= 6; k++) {
        const t = k / 6
        const slope = Math.pow(t, 1.55)
        const p = offset(bearing + .066 * Math.sin(t * 5), reach + (pendant ? .21 : .83) * Math.sin(t * 2.1), top - slope * length)
        const color = tint.clone().multiplyScalar(1.42 - slope * .82)
        for (const s of [-1, 1]) {
          vertices.push(...p.clone().addScaledVector(right, s * (1 - .32 * t)).toArray())
          uv.push((s + 1) / 2, 1 - t)
          colors.push(...color.toArray())
        }
        const l = first + k * 2
        if (k) indices.push(l-2,l-1,l, l,l-1,l+1)
      }
    }
  }
  const shoots = new THREE.BufferGeometry()
  shoots.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  shoots.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  shoots.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  shoots.setIndex(indices)
  shoots.computeVertexNormals()
  const foliage = new THREE.Mesh(shoots, new THREE.MeshLambertMaterial({
    map: willowLeaves(), alphaTest: .32, side: THREE.DoubleSide, vertexColors: true, emissive: '#111a08',
  }))
  foliage.castShadow = foliage.receiveShadow = true
  tree.add(boughs.mesh(), foliage)
  // Share the bough and leaf geometry. Project each crown's shade with its
  // own transform, including the smaller willow on the west stream island.
  return (point: Point, rise: number, scale = 1, yaw = 0) => {
    const copy = tree.clone()
    copy.position.copy(atHeight(point, rise))
    copy.scale.setScalar(scale)
    copy.rotation.y = yaw
    copy.updateMatrix()
    for (const tip of tips) cover(tip.clone().applyMatrix4(copy.matrix), 1.68 * scale)
    return copy
  }
}
