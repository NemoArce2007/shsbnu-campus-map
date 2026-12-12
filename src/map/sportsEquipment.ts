import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { courtEastFence, golfGreen, southeastFootprints, tableTennisPosition, type Point } from '../data/campus'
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

// Keep the grid legible up close. Mipmaps average the strands at campus scale
// so the two sides of the enclosure don't turn into solid walls.
function golfNet() {
  const frame = details()
  const panels: THREE.BufferGeometry[] = []
  const base = 0.129
  const height = 3.8
  const steel = '#397268'
  const post = (p: THREE.Vector3) => {
    frame.rod(p, v(p.x, base + height + 0.06, p.z), 0.055, steel, 0.05, 8)
    frame.rod(p, v(p.x, base + 0.2, p.z), 0.13, '#b9bfb6', 0.11, 8)
    frame.rod(v(p.x, base + height - 0.06, p.z), v(p.x, base + height + 0.03, p.z), 0.064, enamel)
  }
  // Follow the same open chain as the turf, leaving the paved entrance clear.
  post(atHeight(golfGreen[0], base))
  for (let i = 1; i < golfGreen.length; i++) {
    const a = atHeight(golfGreen[i - 1], base)
    const b = atHeight(golfGreen[i], base)
    const yaw = Math.atan2(a.z - b.z, b.x - a.x)
    const bays = Math.ceil(a.distanceTo(b) / 4.25)
    const span = a.distanceTo(b) / bays
    for (let j = 0; j < bays; j++) {
      const left = a.clone().lerp(b, j / bays)
      const right = a.clone().lerp(b, (j + 1) / bays)
      post(right)
      frame.rod(left.clone().setY(base + 0.055), right.clone().setY(base + 0.055), 0.022, enamel)
      const panel = new THREE.PlaneGeometry(span, height - 0.055, 8, 1)
      panel.translate(span / 2, (height + 0.055) / 2, 0).rotateY(yaw).translate(left.x, base, left.z)
      const { position, uv } = panel.attributes
      // A slightly slack head rope shares its vertices with the top of the net.
      let last = left.clone().setY(base + height)
      for (let k = 0; k < position.count; k++) {
        const u = uv.getX(k)
        const t = uv.getY(k)
        uv.setXY(k, u * Math.round(span / 0.115), t * 33)
        if (t === 0) continue
        position.setY(k, position.getY(k) - span * 0.025 * Math.sin(Math.PI * u))
        const next = v(position.getX(k), position.getY(k), position.getZ(k))
        if (u > 0) frame.rod(last, next, 0.022, enamel, 0.022, 4)
        last = next
      }
      panels.push(panel)
    }
  }
  // A repeating square of white thread. Keep RGB white even in the transparent
  // texels so the grid stays white when downsampled.
  const size = 32
  const pixels = new Uint8Array(size * size * 4).fill(255)
  for (let i = 0; i < size * size; i++) pixels[i * 4 + 3] = i % size < 3 || i < 3 * size ? 255 : 0
  const map = new THREE.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  const mesh = new THREE.Mesh(mergeGeometries(panels), new THREE.MeshLambertMaterial({
    map, emissive: '#afb7b8', side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false,
  }))
  mesh.material.forceSinglePass = true
  return [frame.mesh(), mesh]
}

function pingPongTable() {
  const table = details()
  const legs = '#25638a'
  const rim = '#163953'
  table.box(0, 0.732, 0, 2.74, 0.056, 1.525, '#2470ab')
  table.box(0, 0.763, 0, 2.7, 0.006, 0.01, enamel)
  table.box(0, 0.34, 0, 1.94, 0.07, 0.07, legs)
  for (const s of [-1, 1]) {
    table.box(s * 1.36, 0.763, 0, 0.02, 0.006, 1.525, enamel)
    table.box(0, 0.763, s * 0.7525, 2.7, 0.006, 0.02, enamel)
    table.box(0, 0.667, s * 0.71, 2.66, 0.074, 0.045, rim)
    table.box(s * 0.96, 0.668, 0, 0.075, 0.072, 1.4, rim)
    table.box(s * 0.96, 0.34, 0, 0.075, 0.07, 1.11, legs)
    for (const side of [-1, 1]) {
      const x = s * 0.96
      table.rod(v(x, 0.025, side * 0.61), v(x, 0.665, side * 0.48), 0.059, legs, 0.059, 10)
      table.box(x, 0.021, side * 0.61, 0.21, 0.042, 0.17, rim)
    }
    table.box(0, 0.788, s * 0.915, 0.038, 0.25, 0.04, rim)
    table.box(0, 0.696, s * 0.81, 0.04, 0.044, 0.207, rim)
  }
  table.box(0, 0.905, 0, 0.019, 0.016, 1.83, enamel)
  const mesh = table.mesh()
  net(mesh, v(0, 0.9, -0.915), v(0, 0.9, 0.915), v(0, -0.14, 0), 0.022, '#13283b', 0.85)
  return mesh
}

export function sportsEquipment(map: THREE.Group, mark: (mesh: THREE.Mesh, id: string) => void) {
  for (const mesh of golfNet()) {
    map.add(mesh)
    mark(mesh, 'garden-golf')
  }
  // Two tables parallel to the north wall, between the two entrance aprons.
  const table = pingPongTable()
  const [nw, , , ne] = southeastFootprints.innovation
  table.rotation.y = Math.atan2(nw[1] - ne[1], ne[0] - nw[0])
  table.position.copy(atHeight(tableTennisPosition, 0.085))
  for (const [index, mesh] of [table, table.clone()].entries()) {
    mesh.translateX(index === 0 ? -3.24 : 3.24)
    map.add(mesh)
    mark(mesh, 'table-tennis')
  }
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
