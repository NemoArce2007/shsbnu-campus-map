import * as THREE from 'three'
import { footprint } from '../data/campus'
import { atHeight, centroid } from './geometry'
import { details } from './detailGeometry'

const turn = Math.PI * 2
const bay = turn / 6
const point = (a: number, r: number, y: number) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)

// The photo with the bronze bust shows a curved red bench with a high back.
function addBust() {
  const figure = details()
  const dark = '#413b36'
  const bronze = '#796756'
  const patina = '#594f46'
  const oval = (x: number, y: number, z: number, w: number, h: number, d: number, tint: string, angle = 0) => {
    figure.part(new THREE.SphereGeometry(1, 14, 10).scale(w, h, d).rotateZ(angle).translate(x, y, z), tint)
  }
  figure.box(0, 0.16, 0, 0.71, 0.15, 0.54, '#474339')
  figure.box(0, 0.65, 0, 0.6, 0.93, 0.45, '#494441')
  figure.box(0, 1.12, 0, 0.63, 0.04, 0.47, '#534d45')
  // Tapered shoulders, overlapping lapels and the scholar's knotted hair.
  figure.part(new THREE.CylinderGeometry(0.19, 0.38, 0.22, 16).scale(1, 1, 0.59).translate(0, 1.25, 0), patina)
  oval(0, 1.37, 0, 0.123, 0.15, 0.117, patina)
  oval(0, 1.56, -0.04, 0.186, 0.205, 0.179, dark)
  oval(0, 1.77, -0.096, 0.106, 0.072, 0.089, dark)
  oval(0, 1.52, 0.038, 0.159, 0.192, 0.143, bronze)
  oval(0, 1.505, 0.179, 0.031, 0.06, 0.033, bronze)
  for (const side of [-1, 1]) {
    const s = (x: number, y: number, z: number) => new THREE.Vector3(x * side, y, z)
    figure.rod(s(0.2, 1.324, 0.053), s(-0.025, 1.15, 0.209), 0.034, bronze)
    oval(side * 0.153, 1.493, 0, 0.035, 0.058, 0.03, bronze)
    oval(side * 0.071, 1.532, 0.158, 0.038, 0.011, 0.011, dark)
    oval(side * 0.073, 1.56, 0.156, 0.065, 0.015, 0.022, patina, -side * 0.16)
    oval(side * 0.05, 1.439, 0.166, 0.061, 0.018, 0.029, dark, -side * 0.35)
  }
  for (let i = -3; i <= 3; i++) {
    figure.rod(new THREE.Vector3(i * 0.013, 1.204 + Math.abs(i) * 0.032, 0.204),
      new THREE.Vector3(i * 0.029, 1.415, 0.126), 0.009, i % 2 ? dark : patina, 0.035)
  }
  return figure.mesh()
}

export function addPavilion(map: THREE.Group, register: (object: THREE.Object3D, id: string) => void) {
  const frame = details()
  const stone = '#d6cabb'
  const red = '#952f22'
  const blue = '#193459'
  const green = '#237366'
  const gold = '#e0af54'
  const lathe = (profile: number[][], color: string) =>
    frame.part(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 64), color)

  // Separate treads and risers keep their sharp edge even in soft shade.
  lathe([[2.14, 0.09], [2.14, 0.54]], '#b8ac98')
  lathe([[2.14, 0.54], [0, 0.54]], stone)
  for (const [r, h] of [[2.76, 0.257], [2.45, 0.398]]) {
    const section = (a: number, b: number, tint: string) => frame.part(new THREE.LatheGeometry(
      [new THREE.Vector2(r, h - a), new THREE.Vector2(r - b, h)], 14, -0.39, 0.78), tint)
    section(0.155, 0, '#aba08e')
    section(0, 0.33, stone)
  }
  for (let i = 0; i < 6; i++) {
    const a = i * bay
    const post = a - bay / 2
    const column = (y: number) => point(post, 1.7, y)
    frame.rod(column(0.57), column(3.42), 0.174, red, 0.147, 14)
    frame.rod(column(0.53), column(0.67), 0.227, '#aeaaa5', 0.195, 14)
    for (const h of [2.65, 2.79, 3.15, 3.29]) frame.rod(column(h), column(h + 0.035), 0.165, gold, 0.165, 14)
    frame.rod(column(2.69), column(2.78), 0.166, green, 0.166, 14)
    if (i < 2) {
      // Both plaques face the entrance. The fine print isn't reliably legible.
      const panel = column(1.81)
      frame.part(new THREE.CylinderGeometry(0.185, 0.197, 1.62, 12, 1, true, -0.85, 1.7)
        .translate(panel.x, panel.y, panel.z), '#271f21')
    }
    if (i !== 0) {
      const seat = [[1.46, 0.91], [1.9, 0.91], [1.9, 1.009], [1.46, 1.009], [1.46, 0.91]]
      frame.part(new THREE.LatheGeometry(seat.map(([r, h]) => new THREE.Vector2(r, h)), 12, post, bay), red)
      const rail = [[1.89, 1.51], [1.99, 1.51], [1.99, 1.579], [1.89, 1.579], [1.89, 1.51]]
      frame.part(new THREE.LatheGeometry(rail.map(([r, h]) => new THREE.Vector2(r, h)), 12, post, bay), '#b44931')
      for (let j = 0; j < 9; j++) {
        const t = post + (j + 0.5) * bay / 9
        frame.rod(point(t, 1.83, 0.96), point(t, 1.84, 1.18), 0.029, red)
        frame.rod(point(t, 1.84, 1.18), point(t, 1.95, 1.53), 0.029, red)
        if (j % 4 === 0) frame.rod(point(t, 1.79, 0.49), point(t, 1.72, 0.92), 0.058, red)
      }
    }
    const beam = point(a, 1.48, 3.02)
    frame.box(beam.x, beam.y, beam.z, 1.67, 0.63, 0.21, blue, a)
    for (const y of [2.71, 3.3]) frame.box(beam.x, y, beam.z, 1.67, 0.045, 0.255, gold, a)
    for (let j = -3; j <= 3; j++) {
      const ornament = point(a, 1.6, 3.01).add(point(a + Math.PI / 2, j * 0.203, 0))
      frame.box(ornament.x, 2.57, ornament.z, 0.045, 0.26, 0.065, green, a)
      if (i !== 0) {
        frame.box(ornament.x, 3.01, ornament.z, 0.2, 0.36, 0.04, j % 2 ? green : '#31868a', a)
        frame.part(new THREE.BoxGeometry(0.103, 0.103, 0.04).rotateZ(Math.PI / 4).rotateY(a)
          .translate(ornament.x * 1.017, 3.01, ornament.z * 1.017), gold)
      }
    }
  }
  lathe([[1.54, 2.43], [1.65, 2.43], [1.65, 2.5], [1.54, 2.5]], green)
  lathe([[0, 3.32], [1.89, 3.32], [1.89, 3.4], [0, 3.4]], blue)
  lathe([[1.88, 3.32], [1.92, 3.34], [1.92, 3.42], [1.88, 3.42]], '#dbcb9d')
  // Convex barrel tiles follow the shallow, swept roof from the lip to the finial.
  const slope = [[2.68, 3.57], [2.32, 3.58], [1.55, 3.7], [0.83, 3.92], [0.2, 4.27]]
  lathe([[0, 3.39], [2.5, 3.39], [2.68, 3.48], ...slope, [0, 4.28]], '#873c31')
  for (let i = 0; i < 48; i++) {
    const a = i * turn / 48
    const path = new THREE.CatmullRomCurve3(slope.map(([r, y]) => point(a, r, y)))
    frame.part(new THREE.TubeGeometry(path, 7, 0.052, 5), i % 2 ? '#b05940' : '#ac4b38')
    frame.rod(point(a, 2.64, 3.57), point(a, 2.7, 3.57), 0.064, '#b3593c')
    const end = point(a, 2.2, 3.385)
    frame.box(end.x, end.y, end.z, 0.08, 0.09, 0.79, '#642923', a)
  }
  lathe([[0.2, 4.21], [0.26, 4.33], [0.13, 4.4], [0.19, 4.61], [0.14, 4.72], [0, 4.78]], '#ac4b31')

  const pavilion = frame.mesh()
  pavilion.position.copy(atHeight(centroid(footprint(1491379803)), 0))
  // Local +Z is the entrance. Looking south from 博学楼, east is on the left.
  pavilion.rotation.y = Math.PI + 0.053
  const bust = addBust()
  bust.position.set(-3.68, 0, 0.02)
  pavilion.add(bust)
  register(bust, 'pavilion')
  map.add(pavilion)
  register(pavilion, 'pavilion')

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 166
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#161529'
  ctx.fillRect(0, 0, 512, 166)
  ctx.strokeStyle = ctx.fillStyle = '#ffce72'
  for (const x of [12, 500]) for (let y = 12; y < 166; y += 28) {
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, turn)
    ctx.fill()
  }
  ctx.font = 'bold 105px "KaiTi", "Noto Serif SC", serif'
  ctx.textAlign = 'center'
  ctx.fillText('祖冲之亭', 256, 115, 440)
  const mapTexture = new THREE.CanvasTexture(canvas)
  mapTexture.colorSpace = THREE.SRGBColorSpace
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.39, 0.56), new THREE.MeshStandardMaterial({ map: mapTexture }))
  plaque.position.set(0, 3.01, 1.62)
  pavilion.add(plaque)
}
