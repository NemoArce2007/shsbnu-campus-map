import * as THREE from 'three'
import { courtEastFence, southeastFootprints, type Point } from '../data/campus'
import { atHeight, distance, mix } from './geometry'
import { details } from './detailGeometry'

const green = '#207354'
const enamel = '#f8f7ed'
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

function basketballStand() {
  // Local x points down the court. The board sits over the baseline,
  // cantilevered from the padded upright on the apron.
  const stand = details()
  stand.box(-0.79, 0.14, 0, 1.31, 0.28, 0.85, green)
  stand.box(-0.68, 1.02, 0, 0.36, 1.56, 0.47, '#268865')
  stand.box(-0.68, 2.34, 0, 0.18, 1.64, 0.22, green)
  stand.box(0.13, 3.11, 0, 1.78, 0.14, 0.17, green)
  stand.rod(v(-0.65, 2, 0), v(0.76, 3.1, 0), 0.071, green)
  for (const side of [-1, 1]) {
    stand.rod(v(-0.69, 2.03, 0), v(-1.33, 0.26, side * 0.32), 0.055, green)
    stand.rod(v(0.43, 3.11, 0), v(1.03, 3.68, side * 0.69), 0.035, green)
    stand.box(1.04, 3.45, side * 0.89, 0.07, 1.06, 0.047, enamel)
    stand.box(1.08, 3.28, side * 0.29, 0.04, 0.47, 0.035, enamel)
  }
  stand.box(1.03, 3.45, 0, 0.055, 1.05, 1.77, '#89b3ba')
  for (const y of [2.93, 3.97]) stand.box(1.04, y, 0, 0.082, 0.052, 1.82, enamel)
  for (const y of [3.05, 3.51]) stand.box(1.08, y, 0, 0.043, 0.035, 0.61, enamel)
  stand.box(1.15, 3.04, 0, 0.19, 0.05, 0.13, '#cf471a')
  stand.part(new THREE.TorusGeometry(0.23, 0.022, 5, 20).rotateX(Math.PI / 2).translate(1.45, 3.05, 0), '#ef5423')
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5
    stand.rod(v(1.45 + 0.22 * Math.cos(a), 3.05, 0.22 * Math.sin(a)),
      v(1.45 + 0.13 * Math.cos(a + 0.5), 2.69, 0.13 * Math.sin(a + 0.5)), 0.009, enamel, 0.008, 3)
  }
  return stand.mesh()
}

function net(parent: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3, drop: THREE.Vector3, spacing: number, color: string, opacity = 0.52) {
  const points = []
  const columns = Math.ceil(start.distanceTo(end) / spacing)
  const rows = Math.ceil(drop.length() / spacing)
  for (let i = 0; i <= columns; i++) {
    const top = start.clone().lerp(end, i / columns)
    points.push(top, top.clone().add(drop))
  }
  for (let i = 0; i <= rows; i++) {
    points.push(start.clone().addScaledVector(drop, i / rows), end.clone().addScaledVector(drop, i / rows))
  }
  parent.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })))
}

export function sportsEquipment(map: THREE.Group, mark: (mesh: THREE.Mesh, id: string) => void) {
  const hoop = basketballStand()
  const corner = fieldCorner()
  map.add(corner)
  mark(corner, 'track')
  function place(mesh: THREE.Mesh, origin: Point, facing: Point, id: string) {
    mesh.position.copy(atHeight(origin, 0.154))
    mesh.rotation.y = Math.atan2(origin[1] - facing[1], facing[0] - origin[0])
    map.add(mesh)
    mark(mesh, id)
  }
  function basket(origin: Point, middle: Point) {
    place(hoop.clone(), origin, middle, 'basketball')
  }
  function goal(origin: Point, middle: Point, width: number) {
    const frame = details()
    for (const z of [-width / 2, width / 2]) {
      frame.rod(v(0, 0, z), v(0, 2.1, z), 0.064, enamel)
      frame.rod(v(0, 2.08, z), v(-1.41, 0, z), 0.034, enamel)
      frame.rod(v(0, 0, z), v(-1.41, 0, z), 0.034, enamel)
    }
    const a = v(0, 2.1, -width / 2)
    const b = v(0, 2.1, width / 2)
    frame.rod(a, b, 0.064, enamel)
    const mesh = frame.mesh()
    net(mesh, a, b, v(-1.41, -2.1, 0), 0.16, enamel)
    place(mesh, origin, middle, 'track')
  }
  function divider(a: Point, b: Point, id: string) {
    const h = id === 'volleyball' ? 2.43 : 1.55
    const posts = details()
    const width = distance(a, b)
    const left = v(0, h, 0)
    const right = v(width, h, 0)
    posts.rod(v(0, 0, 0), left, 0.048, green)
    posts.rod(v(width, 0, 0), right, 0.048, green)
    posts.box(width / 2, h, 0, width, 0.066, 0.035, enamel)
    const mesh = posts.mesh()
    net(mesh, left, right, v(0, -h * 0.43, 0), 0.11, '#3c4f4c')
    place(mesh, a, b, id)
  }
  function backstop(a: Point, b: Point) {
    const rails = details()
    const length = distance(a, b)
    const bays = Math.ceil(length / 3)
    for (let i = 0; i <= bays; i++) {
      const x = length * i / bays
      rails.box(x, 1.64, 0, 0.072, 3.28, 0.072, '#678a84')
    }
    for (const y of [0.11, 2.13, 3.25]) rails.box(length / 2, y, 0, length, 0.055, 0.053, '#8ca8a5')
    const mesh = rails.mesh()
    net(mesh, v(0, 3.25, 0), v(length, 3.25, 0), v(0, -3.14, 0), 0.15, '#496d69', 0.18)
    place(mesh, a, b, 'basketball')
  }
  return { goal, basket, divider, backstop }
}

// Local divider at the end of the straight, separate from the campus perimeter.
// The sports-meet photos show red bars stepping up beside the grey grille.
function fieldCorner() {
  const parts = details()
  const steel = '#a4b1b5'
  const frame = '#879699'
  const red = '#ba4040'
  const start = southeastFootprints.innovation[1]
  const end = courtEastFence[0]
  const span = distance(start, end)
  const yaw = Math.atan2(start[1] - end[1], end[0] - start[0])
  const place = (x: number, y: number, w: number, h: number, d: number, color: string) => {
    const p = atHeight(mix(start, end, x / span), y)
    parts.box(p.x, p.y, p.z, w, h, d, color, yaw)
  }
  const middle = span / 2
  const post = 1.51
  for (const x of [0, middle - post, middle + post, span]) place(x, 2.28, 0.12, 4.39, 0.14, frame)
  for (const y of [2.55, 2.94, 4.43]) place(middle, y, span, 0.105, 0.15, steel)
  for (let x = 0.14; x < span; x += 0.142) {
    const above = Math.abs(x - middle) < post
    place(x, above ? 3.48 : 2.28, 0.044, above ? 1.84 : 4.27, 0.046, steel)
  }
  for (const side of [-1, 1]) {
    const center = middle + side * post / 2
    for (const y of [0.24, 1.17, 2.4]) place(center, y, 1.45, 0.074, 0.087, frame)
    for (const x of [-0.69, 0.69]) place(center + x, 1.31, 0.075, 2.22, 0.094, frame)
    for (let i = -4; i <= 4; i++) place(center + i * 0.142, 1.31, 0.043, 2.16, 0.061, steel)
  }

  const foot = (i: number, h: number) => atHeight([426 + 0.35 * i, 580 + 7.15 * i], h)
  for (const [i, h] of [1.8, 2.12, 2.4, 2.4].entries()) {
    parts.rod(foot(i, 0.105), foot(i, h), 0.049, red, 0.046, 9)
    parts.rod(foot(i, 0.105), foot(i, 0.21), 0.099, frame)
    parts.rod(foot(i, h - 0.084), foot(i, h + 0.04), 0.069, '#d25544')
    if (i < 3) parts.rod(foot(i, h), foot(i + 1, h), 0.029, red, 0.029, 8)
  }
  return parts.mesh()
}
