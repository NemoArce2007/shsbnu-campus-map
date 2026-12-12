import * as THREE from 'three'
import { footprint } from '../data/campus'
import { atHeight, centroid } from './geometry'
import { details } from './detailGeometry'

const turn = Math.PI * 2
const bay = turn / 6
const point = (a: number, r: number, y: number) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)

// The school photograph shows a circular eave, black plaque, painted beams
// and stone seats. Leave the unreadable couplets off the column panels.
export function addPavilion(map: THREE.Group, register: (object: THREE.Object3D, id: string) => void) {
  const frame = details()
  const stone = '#e2d6bc'
  const red = '#952f22'
  const blue = '#193459'
  const green = '#237366'
  const gold = '#e0af54'
  const lathe = (profile: number[][], color: string) =>
    frame.part(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 64), color)

  lathe([[2.41, 0.1], [2.41, 0.25], [2.18, 0.25], [2.18, 0.4], [0, 0.4]], stone)
  lathe([[2.18, 0.34], [2.2, 0.35], [2.2, 0.38], [2.18, 0.39]], '#afa087')
  for (let i = 0; i < 6; i++) {
    const a = i * bay
    const post = a - bay / 2
    const column = (y: number) => point(post, 1.7, y)
    frame.rod(column(0.4), column(3.42), 0.174, red, 0.147, 14)
    for (const h of [2.65, 2.79, 3.15, 3.29]) frame.rod(column(h), column(h + 0.035), 0.165, gold, 0.165, 14)
    frame.rod(column(2.69), column(2.78), 0.166, green, 0.166, 14)
    if (i < 2) {
      const panel = point(post, 1.87, 1.74)
      frame.box(panel.x, panel.y, panel.z, 0.26, 1.62, 0.04, '#271f21', post)
    }
    if (i !== 0) {
      // Keep only the outside of the annulus, leaving the interior open.
      const seatProfile = [[1.53, 0.82], [1.92, 0.82], [1.92, 0.915], [1.53, 0.915], [1.53, 0.82]]
      frame.part(new THREE.LatheGeometry(seatProfile.map(([r, h]) => new THREE.Vector2(r, h)), 12, post, bay), stone)
      frame.rod(point(a, 1.73, 0.4), point(a, 1.73, 0.84), 0.11, stone, 0.08, 10)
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
  pavilion.rotation.y = -0.48
  map.add(pavilion)
  register(pavilion, 'pavilion')

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 166
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#161529'
  ctx.fillRect(0, 0, 512, 166)
  ctx.strokeStyle = ctx.fillStyle = '#ffce72'
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 500, 154)
  ctx.font = 'bold 105px "KaiTi", "Noto Serif SC", serif'
  ctx.textAlign = 'center'
  ctx.fillText('祖冲之亭', 256, 119, 449)
  const mapTexture = new THREE.CanvasTexture(canvas)
  mapTexture.colorSpace = THREE.SRGBColorSpace
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.39, 0.45), new THREE.MeshStandardMaterial({ map: mapTexture }))
  plaque.position.set(0, 3.01, 1.62)
  pavilion.add(plaque)
}
