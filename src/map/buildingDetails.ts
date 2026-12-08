import * as THREE from 'three'
import { toWorld, type Point } from '../data/campus'
import { atHeight, distance, inset, mix, openRing, solid } from './geometry'
import { createBuildingMaterials, type BuildingFinish as Finish } from './buildingMaterials'

interface Wall {
  start: Point
  end: Point
  outward: THREE.Vector3
  rotation: number
  length: number
}

interface WindowStyle {
  frame?: Finish
  glass?: Finish
  panes?: number
  transom?: boolean
}

type MassStyle = { wall: Finish; roof: Finish }
type Box = { center: THREE.Vector3; width: number; height: number; depth: number; yaw: number }

export function wallFaces(points: Point[]): Wall[] {
  const ring = openRing(points)
  const area = ring.reduce((sum, [x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length]
    return sum + x * nz - nx * z
  }, 0)
  return ring.map((start, i) => {
    const end = ring[(i + 1) % ring.length]
    const [ax, az] = toWorld(start)
    const [bx, bz] = toWorld(end)
    const dx = bx - ax
    const dz = bz - az
    const length = Math.hypot(dx, dz)
    const side = Math.sign(area) / length
    return { start, end, length, rotation: Math.atan2(-dz, dx), outward: new THREE.Vector3(dz * side, 0, -dx * side) }
  })
}

export function createBuildings(
  group: THREE.Group,
  register: (mesh: THREE.Object3D, id: string) => void,
  highlight: (id: string, ring: Point[], height: number) => void,
) {
  const finish = createBuildingMaterials()
  const boxes = new Map<Finish, Box[]>()

  function mass(points: Point[], top: number, bottom: number, style: MassStyle, id?: string): void {
    const mesh = solid(points, top - bottom, bottom, finish(style.roof), finish(style.wall))
    group.add(mesh)
    if (id) register(mesh, id)
  }

  function block(id: string, points: Point[], height: number, style: MassStyle): Wall[] {
    mass(points, height, 0.071, style, id)
    highlight(id, points, height + 0.11)
    return wallFaces(points)
  }

  function box(center: THREE.Vector3, width: number, height: number, depth: number, key: Finish, yaw = 0): void {
    if (!boxes.has(key)) boxes.set(key, [])
    boxes.get(key)!.push({ center, width, height, depth, yaw })
  }

  function boxAt(point: Point, y: number, width: number, height: number, depth: number, key: Finish, yaw = 0): void {
    box(atHeight(point, y), width, height, depth, key, yaw)
  }

  function onWall(wall: Wall, u: number, y: number, width: number, height: number, depth: number, key: Finish, offset = 0.08): void {
    const center = atHeight(mix(wall.start, wall.end, u), y).addScaledVector(wall.outward, offset)
    box(center, width, height, depth, key, wall.rotation)
  }

  function strip(wall: Wall, y: number, height: number, key: Finish, from = 0, to = 1, depth = 0.18, offset = 0.05): void {
    onWall(wall, (from + to) / 2, y, wall.length * (to - from), height, depth, key, offset)
  }

  function windowAt(wall: Wall, u: number, y: number, width: number, height: number, options: WindowStyle = {}, offset = 0): void {
    const { glass = 'glassBlue', frame = 'darkFrame', panes = 2, transom = false } = options
    const jamb = 0.091
    onWall(wall, u, y, width + jamb * 2, height + jamb * 2, 0.11, frame, 0.095 + offset)
    onWall(wall, u, y, width, height, 0.065, glass, 0.161 + offset)
    for (let pane = 1; pane < panes; pane++) {
      const fraction = u + (pane / panes - 0.5) * width / wall.length
      onWall(wall, fraction, y, 0.067, height, 0.06, frame, 0.2 + offset)
    }
    if (transom) onWall(wall, u, y + height * 0.23, width, 0.066, 0.06, frame, 0.2 + offset)
  }

  interface WindowRows {
    interval: number
    levels: number[]
    width: number
    height: number
    style?: WindowStyle
    start?: number
    end?: number
    offset?: number
  }

  function windows(wall: Wall, { interval, levels, width, height, style, start = 0.04, end = 0.96, offset = 0 }: WindowRows): void {
    const span = (end - start) * wall.length
    if (span < 1.6) return
    const count = Math.max(1, Math.round(span / interval))
    const paneWidth = Math.min(width, span / count * 0.85)
    for (const y of levels) {
      for (let i = 0; i < count; i++) {
        const u = start + (end - start) * ((i + 0.5) / count)
        windowAt(wall, u, y, paneWidth, height, style, offset)
      }
    }
  }

  function canopy(wall: Wall, u: number, width: number, projection: number, underside: number, cladding: Finish, post: Finish, thickness = 0.34): void {
    onWall(wall, u, underside + thickness / 2, width, thickness, projection, cladding, projection / 2 + 0.04)
    const gap = width / 2 - 0.33
    for (const dx of [-gap, gap]) {
      onWall(wall, u + dx / wall.length, underside / 2 + 0.12, 0.35, underside, 0.36, post, projection - 0.34)
    }
  }

  function steps(wall: Wall, u: number, width: number, depth: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const run = depth - i * 0.31
      const height = (i + 1) * 0.16
      onWall(wall, u, 0.085 + height / 2, width, height, run, 'granite', run / 2)
    }
  }

  function parapet(walls: Wall[], height: number, edge: Finish, trim: Finish): void {
    for (const side of walls) {
      strip(side, height + 0.18, 0.39, edge, 0, 1, 0.38, -0.12)
      strip(side, height + 0.42, 0.1, trim, 0, 1, 0.46, -0.1)
    }
  }

  function roofStep(points: Point[], upper: number, base: number, top: Finish, edge: Finish, id?: string): void {
    mass(points, upper, base, { roof: top, wall: edge }, id)
  }

  function hipRoof(points: [Point, Point, Point, Point], y: number, rise: number, id: string): void {
    const [a, b, c, d] = inset(points, 1.026) as [Point, Point, Point, Point]
    const ratio = Math.min(0.25, distance(a, d) / (2 * distance(a, b)))
    const ridgeA = mix(mix(a, d, 0.5), mix(b, c, 0.5), ratio)
    const ridgeB = mix(mix(a, d, 0.5), mix(b, c, 0.5), 1 - ratio)
    const verts = [
      atHeight(a, y), atHeight(b, y), atHeight(c, y), atHeight(d, y),
      atHeight(ridgeA, y + rise), atHeight(ridgeB, y + rise),
    ]
    const faces = [0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 3, 5, 4, 3, 4, 0]
    const positions = faces.flatMap((i) => verts[i].toArray())
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(faces.flatMap((i) => [verts[i].x, verts[i].z]), 2))
    geometry.computeVertexNormals()
    const roof = new THREE.Mesh(geometry, finish('grayRoof'))
    roof.castShadow = true
    roof.receiveShadow = true
    group.add(roof)
    register(roof, id)
  }

  function plaque(wall: Wall, u: number, y: number, text: string, width: number, color: string, vertical = false): void {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const font = '700 128px "KaiTi", "Noto Serif SC", "Microsoft YaHei", serif'
    const lines = vertical ? [...text] : [text]
    const inset = 18
    const leading = 150
    ctx.font = font
    ctx.textAlign = 'center'
    const metrics = lines.map((line) => ctx.measureText(line))
    const halfWidth = Math.max(...metrics.map((line) => Math.max(line.width / 2, line.actualBoundingBoxLeft, line.actualBoundingBoxRight)))
    const ascent = Math.ceil(Math.max(...metrics.map((line) => line.actualBoundingBoxAscent)))
    const descent = Math.ceil(Math.max(...metrics.map((line) => line.actualBoundingBoxDescent)))
    canvas.width = Math.ceil((halfWidth + inset) * 2)
    canvas.height = ascent + descent + (lines.length - 1) * leading + inset * 2
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = color
    lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, ascent + inset + i * leading))
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    const mark = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * canvas.height / canvas.width),
      new THREE.MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, roughness: 0.9 }),
    )
    mark.position.copy(atHeight(mix(wall.start, wall.end, u), y)).addScaledVector(wall.outward, 0.024)
    mark.rotation.y = Math.atan2(wall.outward.x, wall.outward.z)
    group.add(mark)
  }

  function add(mesh: THREE.Object3D, id?: string): void {
    mesh.receiveShadow = true
    mesh.castShadow = true
    group.add(mesh)
    if (id) register(mesh, id)
  }

  function finishBoxes(): void {
    const geometry = new THREE.BoxGeometry()
    const transform = new THREE.Object3D()
    for (const [key, instances] of boxes) {
      const mesh = new THREE.InstancedMesh(geometry, finish(key), instances.length)
      for (const [i, value] of instances.entries()) {
        transform.position.copy(value.center)
        transform.rotation.set(0, value.yaw, 0)
        transform.scale.set(value.width, value.height, value.depth)
        transform.updateMatrix()
        mesh.setMatrixAt(i, transform.matrix)
      }
      mesh.receiveShadow = true
      mesh.castShadow = key === 'copper' || key === 'metalDeck' || key === 'ivory' || key === 'lightPanel'
      group.add(mesh)
    }
  }

  return { finish, block, boxAt, onWall, strip, windowAt, windows, canopy, steps, parapet, roofStep, hipRoof, plaque, add, finishBoxes }
}
