import * as THREE from 'three'
import { cuihuWater, distanceToWorld, gardenPaths, longPavilionRing, mottoStonePosition, petrifiedWoodPosition, sailsPosition,
  toWorld, westGardenWater, type Point } from '../data/campus'

const { clamp, smoothstep } = THREE.MathUtils
const west = 576, north = 277, pitch = 2.5, columns = 59, rows = 91

function gap([x, z]: Point, points: Point[], closed: boolean) {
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
  return closed && inside ? 0 : distanceToWorld(Math.sqrt(d2))
}

// The stepping-stone photograph shows low, rounded banks. Heights in metres
// are estimates. Keep the ponds, paved walks and landmark bases level.
function hill(p: Point) {
  const [x, z] = p
  const edge = Math.min(x - west, z - north, west + columns * pitch - x, north + rows * pitch - z)
  let clear = Math.min(distanceToWorld(edge),
    gap(p, westGardenWater, true) - 0.21, gap(p, cuihuWater, true) - 0.2,
    gap(p, longPavilionRing, true) - 0.47)
  for (const path of gardenPaths) clear = Math.min(clear, gap(p, path.points, false) - path.width / 2)
  if (clear <= 0.48) return 0
  for (const [cx, cz] of [mottoStonePosition, petrifiedWoodPosition, sailsPosition]) {
    clear = Math.min(clear, distanceToWorld(Math.hypot(x - cx, z - cz)) - 2.05)
  }
  const mound = (cx: number, cz: number, rx: number, rz: number) =>
    Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2))
  const height = 0.75 * mound(622, 299, 37, 21) + 0.56 * mound(589, 353, 23, 46)
    + 0.71 * mound(654, 324, 24, 43) + 0.69 * mound(683, 377, 25, 23)
    + 0.64 * mound(645, 427, 48, 26) + 0.77 * mound(609, 474, 31, 26)
    + 0.45 * mound(690, 464, 37, 21)
  return height * smoothstep(clear, 0.48, 4.45)
}

export function gardenTerrain() {
  const vertices: number[] = []
  const uv: number[] = []
  const faces: number[] = []
  const stride = columns + 1
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const p: Point = [west + i * pitch, north + j * pitch]
      const [x, z] = toWorld(p)
      vertices.push(x, hill(p), z)
      uv.push(x, -z)
      if (i < columns && j < rows) {
        const a = j * stride + i
        faces.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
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
