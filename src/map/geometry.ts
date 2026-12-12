import * as THREE from 'three'
import { distanceToWorld, toWorld, type Point } from '../data/campus'

export type Rect = { west: number; east: number; north: number; south: number }

export function openRing(points: Point[]): Point[] {
  const first = points[0]
  const last = points.at(-1)
  return last && first[0] === last[0] && first[1] === last[1] ? points.slice(0, -1) : points
}

export function mix(a: Point, b: Point, ratio: number): Point {
  return [THREE.MathUtils.lerp(a[0], b[0], ratio), THREE.MathUtils.lerp(a[1], b[1], ratio)]
}

export function rectangle(west: number, north: number, east: number, south: number): Point[] {
  return [[west, north], [east, north], [east, south], [west, south]]
}

export function centroid(points: Point[]): Point {
  const ring = openRing(points)
  const sum = ring.reduce(([x, z], [px, pz]) => [x + px, z + pz], [0, 0])
  return [sum[0] / ring.length, sum[1] / ring.length]
}

export function inset(points: Point[], ratio: number): Point[] {
  const center = centroid(points)
  return openRing(points).map((point) => mix(center, point, ratio))
}

export function atHeight(point: Point, elevation: number): THREE.Vector3 {
  const [x, z] = toWorld(point)
  return new THREE.Vector3(x, elevation, z)
}

export function clipPolygon(points: Point[], rect: Rect): Point[] {
  let ring = openRing(points)
  const edges: Array<{ axis: 0 | 1; limit: number; sign: number }> = [
    { axis: 0, limit: rect.west, sign: 1 },
    { axis: 0, limit: rect.east, sign: -1 },
    { axis: 1, limit: rect.north, sign: 1 },
    { axis: 1, limit: rect.south, sign: -1 },
  ]
  for (const { axis, limit, sign } of edges) {
    const input = ring
    ring = []
    for (let i = 0; i < input.length; i++) {
      const a = input[(i + input.length - 1) % input.length]
      const b = input[i]
      const aInside = (a[axis] - limit) * sign >= 0
      const bInside = (b[axis] - limit) * sign >= 0
      if (aInside !== bInside) ring.push(mix(a, b, (limit - a[axis]) / (b[axis] - a[axis])))
      if (bInside) ring.push(b)
    }
  }
  return ring
}

function shapeFor(points: Point[]): THREE.Shape {
  const shape = new THREE.Shape()
  for (const [i, point] of openRing(points).entries()) {
    const [x, z] = toWorld(point)
    if (i === 0) shape.moveTo(x, -z)
    else shape.lineTo(x, -z)
  }
  shape.closePath()
  return shape
}

export function solid(points: Point[], depth: number, base: number, roof: THREE.Material, wall: THREE.Material): THREE.Mesh {
  const geometry = new THREE.ExtrudeGeometry(shapeFor(points), { depth, bevelEnabled: false })
  geometry.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(geometry, [roof, wall])
  mesh.position.y = base
  mesh.castShadow = depth >= 1
  mesh.receiveShadow = true
  return mesh
}

export function surface(points: Point[], height: number, material: THREE.Material, holes: Point[][] = []): THREE.Mesh {
  const shape = shapeFor(points)
  for (const hole of holes) shape.holes.push(shapeFor(hole))
  const geometry = new THREE.ShapeGeometry(shape)
  geometry.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.y = height
  mesh.receiveShadow = true
  return mesh
}

export function ribbon(points: Point[], width: number, height: number, material: THREE.Material): THREE.Mesh {
  const path = points.map(toWorld)
  const vertices: number[] = []
  const uv: number[] = []
  const indices: number[] = []
  const closed = path[0][0] === path.at(-1)?.[0] && path[0][1] === path.at(-1)?.[1]
  const last = path.length - 1
  for (const [i, [x, z]] of path.entries()) {
    const a = path[i ? i - 1 : closed ? last - 1 : 0]
    const b = path[i < last ? i + 1 : closed ? 1 : last]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const nx = ((b[1] - a[1]) / length) * width * 0.5
    const nz = ((a[0] - b[0]) / length) * width * 0.5
    vertices.push(x + nx, height, z + nz, x - nx, height, z - nz)
    uv.push(x + nx, -z - nz, x - nx, -z + nz)
    if (i < last) {
      const j = i * 2
      indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

export function roadSurface(points: Point[], width: number, rect: Rect): Point[][] {
  const polygons: Point[][] = []
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]
    const [bx, bz] = points[i]
    const length = Math.hypot(bx - ax, bz - az)
    if (length < 0.001) continue
    const nx = ((bz - az) / length) * width / 2
    const nz = ((ax - bx) / length) * width / 2
    const piece = clipPolygon([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], rect)
    if (piece.length >= 3) polygons.push(piece)
  }
  return polygons
}

export function outline(points: Point[], height: number, material: THREE.LineBasicMaterial): THREE.LineLoop {
  const geometry = new THREE.BufferGeometry().setFromPoints(openRing(points).map((point) => atHeight(point, height)))
  return new THREE.LineLoop(geometry, material)
}

export function circle(center: Point, radius: number, samples = 40): Point[] {
  return Array.from({ length: samples + 1 }, (_, i): Point => {
    const angle = i / samples * Math.PI * 2
    return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]
  })
}

export function distance(a: Point, b: Point): number {
  return distanceToWorld(Math.hypot(b[0] - a[0], b[1] - a[1]))
}
