import * as THREE from 'three'
import type { createBuildings, wallFaces } from './buildingDetails'
import { details } from './detailGeometry'
import { atHeight, mix } from './geometry'

type Wall = ReturnType<typeof wallFaces>[number]
type Model = ReturnType<typeof createBuildings>

// Both stairs rise back toward the north after the south landing. The gym
// has solid brick cheeks, the art hall has an open return on the alumni plan.
export function exteriorStairs(model: Model, gym: Wall, art: Wall) {
  staircase(model, gym, 'gym', 0.934, 4.66)
  staircase(model, art, 'art', 0.94, 4.14)
}

function staircase(model: Model, wall: Wall, id: 'gym' | 'art', upper: number, height: number) {
  model.section(id)
  const brick = id === 'gym'
  const stairs = details()
  const steel = '#b6c1c0'
  const concrete = '#c0bdb4'
  const stringer = brick ? '#9d5644' : '#7b8384'
  const turn = brick ? 4.98 : 4.57
  const landing = 1.48
  const count = 14
  const going = (turn - landing / 2) / count
  const rise = (height - 0.11) / (count * 2)
  // The local x axis follows the wall. z points into the open air.
  const sign = wall.outward.x > 0 ? -1 : 1
  const pos = (x: number, y: number, z: number) => new THREE.Vector3(sign * x, y, z)
  const deck = (x: number, y: number, z: number, w: number, d: number) =>
    stairs.box(sign * x, y - 0.094, z, w, 0.188, d, concrete)
  const rail = (a: THREE.Vector3, b: THREE.Vector3) => {
    const posts = Math.ceil(a.distanceTo(b) / 0.79)
    const up = new THREE.Vector3(0, 1, 0)
    for (let j = 0; j <= posts; j++) {
      const pt = a.clone().lerp(b, j / posts)
      stairs.rod(pt, pt.clone().add(up), 0.027, steel)
    }
    for (const h of [0.48, 1]) {
      stairs.rod(a.clone().addScaledVector(up, h), b.clone().addScaledVector(up, h), 0.032, steel)
    }
  }
  const flight = (start: number, direction: number, base: number, z: number) => {
    const at = (step: number) => start + direction * step * going
    for (let step = 0; step < count; step++) {
      const y = base + rise * (step + 1)
      deck(at(step + 0.5), y, z, going + 0.008, 1.32)
    }
    for (const side of [-0.65, 0.65]) {
      const edge = z + side
      const a = pos(start, base + rise, edge)
      const b = pos(at(count), base + count * rise, edge)
      const mid = a.clone().lerp(b, 0.5)
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const solid = brick && side > 0
      stairs.part(new THREE.BoxGeometry(a.distanceTo(b) + 0.08, solid ? 0.94 : 0.24, 0.116)
        .rotateZ(angle).translate(mid.x, mid.y + (solid ? 0.22 : -0.17), edge), stringer)
      rail(a, b)
    }
  }
  const mid = 0.11 + rise * count
  flight(landing / 2, 1, 0.11, 2.23)
  flight(turn, -1, mid, 0.84)
  deck(turn + landing / 2, mid, 1.54, landing, 2.75)
  deck(0, height, 0.76, landing, 1.5)
  for (const z of [0.2, 2.87]) {
    stairs.box(sign * (turn + 1.2), mid / 2, z, 0.16, mid, 0.16, stringer)
    rail(pos(turn, mid, z), pos(turn + landing, mid, z))
  }
  rail(pos(turn + landing, mid, 0.2), pos(turn + landing, mid, 2.87))
  rail(pos(-landing / 2, height, 1.49), pos(landing / 2, height, 1.49))
  rail(pos(-landing / 2, height, 0.1), pos(-landing / 2, height, 1.49))
  for (const x of [-0.52, 0.52]) {
    stairs.rod(pos(x, height - 1.28, 0.11), pos(x, height - 0.16, 1.36), 0.074, steel)
  }
  if (brick) {
    // Curved blue-green cover visible underneath the return from 方正广场.
    const hood = (t: number, z: number) => pos(0.68 + 1.95 * Math.cos(t), 0.65 + 1.95 * Math.sin(t), z)
    const cover = new THREE.CylinderGeometry(1.95, 1.95, 1.26, 14, 1, true, 0, Math.PI / 2)
    cover.rotateX(-Math.PI / 2).rotateY(Math.PI).translate(-0.68, 0.65, 0.824)
    stairs.part(cover, '#377d79')
    for (const z of [0.2, 1.453]) {
      for (let i = 0; i < 14; i++) stairs.rod(hood(i * Math.PI / 28, z), hood((i + 1) * Math.PI / 28, z), 0.032, steel)
    }
    stairs.box(-2.63, 0.378, 0.824, 0.13, 0.56, 1.28, '#3a7775')
    for (const z of [0.19, 1.38]) stairs.box(0, height / 2, z, 0.24, height, 0.24, '#915648')
    stairs.box(sign * (turn + landing), mid + 0.32, 1.54, 0.15, 0.81, 2.84, stringer)
    model.windowAt(wall, 0.978, 6.39, 1.82, 11.07, { panes: 2, glass: 'glassReflect', frame: 'anodized' })
    for (let i = 1; i < 9; i++) model.onWall(wall, 0.978, 0.85 + i * 1.23, 1.88, 0.052, 0.09, 'anodized', 0.23)
  }
  model.glassDoors(wall, upper, 1.28, height, height + 2.38)
  const mesh = stairs.mesh()
  mesh.rotation.y = Math.atan2(wall.outward.x, wall.outward.z)
  mesh.position.copy(atHeight(mix(wall.start, wall.end, upper), 0))
  model.add(mesh, id)
}
