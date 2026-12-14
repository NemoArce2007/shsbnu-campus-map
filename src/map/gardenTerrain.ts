import * as THREE from 'three'
import { cuihuWater, distanceToWorld, gardenFootprint, gardenPaths, golfGreen, longPavilionRing, mottoStonePosition, petrifiedWoodPosition, sailsPosition,
  toWorld, westGardenWater, type Point } from '../data/campus'

const { clamp, smoothstep } = THREE.MathUtils
const west = 562, north = 256, pitch = 1.32, columns = 204, rows = 199

export function gap([x, z]: Point, points: Point[], closed: boolean, interior = false) {
  let inside = false
  let d2 = Infinity
  for (let i = closed ? 0 : 1; i < points.length; i++) {
    const a = points[i === 0 ? points.length - 1 : i - 1]
    const ax = a[0], az = a[1], bx = points[i][0], bz = points[i][1]
    const dx = bx - ax, dz = bz - az
    if ((az > z) !== (bz > z) && x < ax + dx * (z - az) / dz) inside = !inside
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    d2 = Math.min(d2, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2)
  }
  return closed && inside !== interior ? 0 : distanceToWorld(Math.sqrt(d2))
}

// The stepping-stone photograph shows low, rounded banks. Heights in metres
// are estimates. Keep the ponds, paved walks and landmark bases level.
function hill(p: Point) {
  const [x, z] = p
  let clear = Math.min(gap(p, gardenFootprint, true, true), gap(p, golfGreen, true),
    gap(p, westGardenWater, true) - .29, gap(p, cuihuWater, true) - .33,
    gap(p, longPavilionRing, true) - .48,
    distanceToWorld(Math.hypot(x-756,z-272)) - 3,
    distanceToWorld(Math.hypot(x-772,z-271)) - 1)
  if (clear < .42) return 0
  for (const path of gardenPaths) clear = Math.min(clear, gap(p, path.points, false) - path.width / 2)
  if (clear <= .42) return 0
  for (const [cx, cz] of [mottoStonePosition, petrifiedWoodPosition, sailsPosition]) {
    clear = Math.min(clear, distanceToWorld(Math.hypot(x - cx, z - cz)) - 2.05)
  }
  const mound = (cx: number, cz: number, rx: number, rz: number) =>
    Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2))
  // Broad shoulders either side of the winding stream, with a saddle at the
  // cross path. Footstones ride this surface. Only paved paths cut into it.
  const relief = 1.27 * mound(606, 292, 27, 24) + 1.18 * mound(590, 353, 23, 49)
    + 1.98 * mound(643, 309, 21, 24) + 1.83 * mound(683, 372, 21, 29)
    + 1.36 * mound(618, 427, 36, 29) + .99 * mound(664, 421, 32, 27)
    + 1.43 * mound(606, 478, 29, 27) + 1.58 * mound(691, 474, 35, 25)
    + .68 * mound(699, 296, 18, 18) + .62 * mound(778, 357, 29, 14)
    + .78 * mound(796, 293, 24, 26)
  const undulation = .053 * Math.sin((x + z) / 9) * Math.cos(z / 11) + .029 * Math.cos(x / 5 + z / 7)
  // Limit the grade in narrow gaps without producing a sharp ridge at the
  // midpoint between the two banks.
  const span = Math.max(0, clear - .42)
  // Ease in from level ground without overshooting the bank gradient.
  const gradeLimit = .455 * (span - .25 * (1 - Math.exp(-span / .25)))
  const height = Math.max(0, relief + undulation)
  return gradeLimit > 0 ? gradeLimit * Math.tanh(height / gradeLimit) : 0
}

export function gardenTerrain() {
  const vertices: number[] = []
  const uv: number[] = []
  const colors: number[] = []
  const faces: number[] = []
  const stride = columns + 1
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const p: Point = [west + i * pitch, north + j * pitch]
      const [x, z] = toWorld(p)
      const h = hill(p)
      vertices.push(x, h, z)
      // Cooler damp hollows and drier grass at the crest of each bank.
      const open = smoothstep(h, 0, 1.45)
      const light = .057 * Math.sin(.75*x + .36*z) * Math.cos(z*.95)
      colors.push(1 + .26*open + light, 1 + .21*open + light, 1 - .14*open + light)
      uv.push(x, -z)
      if (i && j) {
        const a = (j-1) * stride + i-1
        // Leave the surrounding paving and putting green to their own meshes.
        if (h || vertices[3*a+1] || vertices[3*(a+1)+1] || vertices[3*(a+stride)+1]) {
          faces.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  const tint = geometry.getAttribute('color')
  const normal = geometry.getAttribute('normal')
  for (let i = 0; i < tint.count; i++) {
    const shade = 1 + .41 * (normal.getX(i) * .6 + normal.getZ(i) * .8)
    tint.setXYZ(i, tint.getX(i) * shade, tint.getY(i) * shade, tint.getZ(i) * (.33 + .67 * shade))
  }
  geometry.translate(0, 0.11, 0)

  // Sample the same two triangles used for display, including at the banks.
  function rise([x, z]: Point) {
    const u = (x - west) / pitch, v = (z - north) / pitch
    if (u < 0 || u >= columns || v < 0 || v >= rows) return 0
    const i = Math.floor(u), j = Math.floor(v)
    const dx = u - i, dz = v - j
    const h = (di: number, dj: number) => vertices[3 * ((j + dj) * stride + i + di) + 1]
    return dx + dz <= 1 ? h(0, 0) * (1 - dx - dz) + h(1, 0) * dx + h(0, 1) * dz
      : h(1, 1) * (dx + dz - 1) + h(1, 0) * (1 - dz) + h(0, 1) * (1 - dx)
  }
  return { geometry, rise }
}
