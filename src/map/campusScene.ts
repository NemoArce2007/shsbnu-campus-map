import * as THREE from 'three'
import { addCampusBuildings } from './campusBuildings'
import {
  bridgeLandings, campusFence, cuihuWater, distanceToWorld, footprint, gardenFootprint, gardenJunction, gardenPaths,
  gardenStepPaths, golfGreen, longPavilionRing, mapBounds, mottoStonePosition, sailsPosition, southCourt,
  southeastFootprints, ways, westGardenWater, westGardenWaterIsland, type Point,
} from '../data/campus'
import { atHeight, centroid, circle, clipPolygon, distance, inset, mix, openRing, outline, rectangle, ribbon, roadSurface, solid, surface } from './geometry'
import { addPlazaFlag } from './plazaFlag'

function material(color: string, roughness = 0.84): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, side: THREE.DoubleSide })
}

const colors = {
  slab: '#ddd4bd', slabWalls: '#bdb194', soil: '#e4d7bf', campus: '#e5dbc3',
  path: '#dfd2b7', plaza: '#e4d9c3', paver: '#c9bda7', street: '#a7a499', line: '#e3dfcb', forecourt: '#b5b2a8',
  contextRoof: '#c9c5b6', contextWall: '#d5caba',
  white: '#eee8d8', paleWall: '#ded8c5',
  silver: '#b7c6c7',
  track: '#bc604f', trackEdge: '#ae5748', trackLine: '#f3dfc7', fieldLine: '#f1f0d5',
  turf1: '#658c56', turf2: '#71995e', turfEdge: '#527848',
  court: '#487d99', courtKey: '#6e9da9', badminton: '#629885',
  park: '#94a972', parkDark: '#859d68', gardenPaving: '#cdbfa8', golfFringe: '#779668', golfTurf: '#69945f',
  water: '#4f91a2', shore: '#bec3a3',
  bridgeStone: '#dbcebb', bridgeDeck: '#c3b09e',
  footstep: '#d0cabe', mottoStone: '#b7a88b',
  tree1: '#668753', tree2: '#7c9b5d', tree3: '#96ac68', bark: '#96876b',
  pavilion: '#345b57', pavilionBase: '#b5ad8e', pavilionPost: '#80443b',
}

type Finish = keyof typeof colors
type BatchItem = { position: THREE.Vector3; size: THREE.Vector3; rotation: number }

export function createCampusScene() {
  const scene = new THREE.Scene()
  const map = new THREE.Group()
  const context = new THREE.Group()
  const boundaries = new THREE.Group()
  const pickables: THREE.Object3D[] = []
  const selectionOutlines = new Map<string, THREE.Object3D>()
  const materials = new Map<Finish, THREE.MeshStandardMaterial>()
  const boxes = new Map<Finish, BatchItem[]>()
  const leaves = new Map<Finish, BatchItem[]>()
  const schoolBlue = '#0055a0'
  const selectedMaterial = new THREE.LineBasicMaterial({ color: schoolBlue, transparent: true, opacity: 0.9 })

  scene.add(map)
  map.add(context, boundaries)
  scene.add(new THREE.HemisphereLight('#f8fbff', '#a7a68d', 1.64))
  const sun = new THREE.DirectionalLight('#fff4e2', 2.06)
  sun.position.set(-120, 220, 122)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -163
  sun.shadow.camera.right = 163
  sun.shadow.camera.top = 149
  sun.shadow.camera.bottom = -149
  sun.shadow.camera.near = 37
  sun.shadow.camera.far = 460
  sun.shadow.normalBias = 0.15
  sun.shadow.bias = -0.00012
  sun.shadow.radius = 2.1
  scene.add(sun)

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), new THREE.ShadowMaterial({ opacity: 0.19 }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -5.3
  shadow.receiveShadow = true
  scene.add(shadow)

  function finish(key: Finish): THREE.MeshStandardMaterial {
    let value = materials.get(key)
    if (!value) {
      value = material(colors[key])
      materials.set(key, value)
    }
    return value
  }

  function mark(mesh: THREE.Object3D, id?: string): void {
    if (!id) return
    mesh.userData.place = id
    pickables.push(mesh)
  }

  function sheet(points: Point[], elevation: number, key: Finish, id?: string, group = map): void {
    const mesh = surface(points, elevation, finish(key))
    group.add(mesh)
    mark(mesh, id)
  }

  function stripe(points: Point[], width: number, elevation: number, key: Finish, group = map): void {
    group.add(ribbon(points, width, elevation, finish(key)))
  }

  function instance(batches: Map<Finish, BatchItem[]>, key: Finish, position: THREE.Vector3, size: THREE.Vector3, rotation = 0): void {
    const item = { position, size, rotation }
    const batch = batches.get(key)
    if (batch) batch.push(item)
    else batches.set(key, [item])
  }

  function cuboid(point: Point, y: number, w: number, h: number, d: number, key: Finish, yaw = 0): void {
    instance(boxes, key, atHeight(point, y), new THREE.Vector3(w, h, d), yaw)
  }

  function highlight(id: string, points: Point[], elevation: number): void {
    const trace = outline(points, elevation, selectedMaterial)
    trace.visible = false
    map.add(trace)
    selectionOutlines.set(id, trace)
  }

  const tile = rectangle(mapBounds.west, mapBounds.north, mapBounds.east, mapBounds.south)
  const slab = solid(tile, 4.8, -4.8, finish('soil'), finish('slabWalls'))
  scene.add(slab)
  scene.add(solid(tile, 0.55, -4.8, finish('slab'), finish('slab')))
  sheet(footprint(556779106), 0.028, 'campus')

  const plaza: Point[] = [[397, 185], [472, 181], [493, 212], [510, 251], [496, 275], [438, 281], [402, 262]]
  sheet(plaza, 0.06, 'plaza', 'square')
  const plazaFlag = addPlazaFlag(map, [410, 204])
  for (let x = 402; x < 510; x += 15) {
    const line = clipPolygon(plaza, { west: x, east: x + 0.65, north: 179, south: 284 })
    if (line.length >= 3) sheet(line, 0.063, 'paver')
  }
  for (let z = 186; z < 282; z += 16) {
    const line = clipPolygon(plaza, { west: 395, east: 514, north: z, south: z + 0.65 })
    if (line.length >= 3) sheet(line, 0.064, 'paver')
  }

  for (const { id, tags, points } of ways) {
    if (!tags.highway || id === 1493908531) continue
    const main = tags.highway === 'primary'
    const roadWidth = main ? 62 : tags.highway === 'tertiary' ? 19 : 14
    for (const polygon of roadSurface(points, roadWidth, mapBounds)) {
      sheet(polygon, 0.067, main ? 'street' : 'path')
    }
    if (main) {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]]
        const length = distance(a, b)
        for (let j = 0; j < length; j += 12) {
          const start = mix(a, b, j / length)
          const end = mix(a, b, Math.min(j + 4.7, length) / length)
          const insetBounds = { west: mapBounds.west + 1, east: mapBounds.east - 1, north: mapBounds.north + 1, south: mapBounds.south - 1 }
          for (const polygon of roadSurface([start, end], 0.65, insetBounds)) sheet(polygon, 0.071, 'line')
        }
      }
    }
  }
  for (const polygon of roadSurface(footprint(1493908531), 32, mapBounds)) {
    sheet(polygon, 0.087, 'path', 'avenue')
  }
  const entryPaving: Point[] = [[27, 131], [72, 128], [104, 278], [38, 280]]
  sheet(entryPaving, 0.094, 'forecourt', 'gate')
  stripe([[33, 129], [43, 276]], 0.24, 0.096, 'paver')
  for (let z = 135; z < 176; z += 9) {
    sheet([[9, z], [28, z - 1.3], [28.4, z + 2.5], [9.5, z + 3.8]], 0.098, 'line')
  }

  const unchangedBuildings = [1474663061, 297127786, 665145004, 665144997, 665145000, 680030074, 1491379803]
  const built = new Set([...unchangedBuildings, 665145007, 665145010])
  for (const way of ways) {
    if (!way.tags.building || built.has(way.id)) continue
    const points = clipPolygon(way.points, mapBounds)
    if (points.length < 3) continue
    const height = way.tags.building === 'apartments' ? 6.7 : 3.5
    context.add(solid(points, height, 0.05, finish('contextRoof'), finish('contextWall')))
  }

  addCampusBuildings(map, mark, highlight)

  const turf = openRing(footprint(665145429))
  const atField = (u: number, v: number): Point => mix(mix(turf[0], turf[1], u), mix(turf[3], turf[2], u), v)
  const oval = (spread: number, near: number, far: number, bend: number): Point[] => {
    const points: Point[] = []
    for (let i = 0; i <= 32; i++) {
      const angle = i / 32 * Math.PI
      points.push(atField(0.5 + Math.cos(angle) * spread, far + Math.sin(angle) * bend))
    }
    for (let i = 0; i <= 32; i++) {
      const angle = Math.PI + (i / 32) * Math.PI
      points.push(atField(0.5 + Math.cos(angle) * spread, near + Math.sin(angle) * bend))
    }
    return [...points, points[0]]
  }
  sheet(turf, 0.114, 'trackEdge', 'track')
  sheet(oval(0.465, 0.238, 0.766, 0.21), 0.126, 'track', 'track')
  stripe(oval(0.467, 0.238, 0.766, 0.211), 0.19, 0.165, 'trackLine')
  for (let lane = 0; lane <= 6; lane++) {
    const f = lane / 6
    stripe(oval(0.35 + f * 0.103, 0.238, 0.766, 0.15 + f * 0.052), 0.17, 0.167, 'trackLine')
  }
  sheet(oval(0.348, 0.238, 0.766, 0.149), 0.14, 'turfEdge', 'track')
  const football = (u: number, v: number): Point => atField(0.178 + u * 0.644, 0.22 + v * 0.555)
  for (let strip = 0; strip < 10; strip++) {
    const a = strip / 10
    const b = (strip + 1) / 10
    sheet([football(0, a), football(1, a), football(1, b), football(0, b)], 0.144, strip % 2 ? 'turf1' : 'turf2', 'track')
  }
  const footballLine = (coordinates: Point[]) => stripe(coordinates.map(([x, z]) => football(x, z)), 0.2, 0.183, 'fieldLine')
  footballLine([[0.035, 0.025], [0.965, 0.025], [0.965, 0.975], [0.035, 0.975], [0.035, 0.025]])
  footballLine([[0.035, 0.5], [0.965, 0.5]])
  stripe(circle(football(0.5, 0.5), 24), 0.2, 0.186, 'fieldLine')
  for (const end of [0.025, 0.975]) {
    const side = end < 0.5 ? 1 : -1
    footballLine([[0.2, end], [0.2, end + side * 0.18], [0.8, end + side * 0.18], [0.8, end]])
    footballLine([[0.365, end], [0.365, end + side * 0.068], [0.635, end + side * 0.068], [0.635, end]])
    const center = football(0.5, end)
    const left = football(0.405, end)
    const right = football(0.595, end)
    const yaw = -Math.atan2(right[1] - left[1], right[0] - left[0])
    cuboid(left, 0.98, 0.13, 1.65, 0.13, 'white', yaw)
    cuboid(right, 0.98, 0.13, 1.65, 0.13, 'white', yaw)
    cuboid(center, 1.82, distance(left, right), 0.13, 0.13, 'white', yaw)
  }

  function court(points: Point[], id: string, kind: 'basketball' | 'volleyball' | 'badminton'): void {
    const ring = openRing(points)
    const point = (u: number, v: number) => mix(mix(ring[0], ring[1], u), mix(ring[3], ring[2], u), v)
    const line = (coords: Point[]) => stripe(coords.map(([u, v]) => point(u, v)), 0.157, 0.207, 'fieldLine')
    sheet(ring, 0.154, kind === 'badminton' ? 'badminton' : 'court', id)
    line([[0.06, 0.10], [0.94, 0.10], [0.94, 0.9], [0.06, 0.9], [0.06, 0.10]])
    line([[0.5, 0.1], [0.5, 0.9]])
    if (kind === 'basketball') {
      stripe(circle(point(0.5, 0.5), 8), 0.145, 0.212, 'fieldLine')
      for (const u of [0.06, 0.94]) {
        const direction = u < 0.5 ? 1 : -1
        const lane = u + direction * 0.18
        sheet([point(u, 0.34), point(lane, 0.34), point(lane, 0.66), point(u, 0.66)], 0.16, 'courtKey')
        line([[u, 0.34], [lane, 0.34], [lane, 0.66], [u, 0.66]])
        const arc: Point[] = Array.from({ length: 22 }, (_, n) => {
          const t = n / 21 * Math.PI
          return point(u + direction * Math.sin(t) * 0.255, 0.5 - Math.cos(t) * 0.36)
        })
        stripe(arc, 0.145, 0.209, 'fieldLine')
        const yaw = -Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0])
        cuboid(point(u, 0.5), 1.43, 0.13, 2.6, 0.13, 'silver', yaw)
        cuboid(point(u + direction * 0.037, 0.5), 2.7, 0.10, 0.66, 1.56, 'white', yaw)
      }
    } else {
      line([[0.35, 0.10], [0.35, 0.9]])
      line([[0.65, 0.10], [0.65, 0.9]])
      for (const v of [0.08, 0.92]) cuboid(point(0.5, v), 0.98, 0.097, 1.65, 0.097, 'white')
    }
  }

  court(footprint(665145427), 'basketball', 'basketball')
  court(footprint(665145428), 'basketball', 'basketball')
  court(footprint(665145430), 'volleyball', 'volleyball')
  court([[373, 30], [434, 24], [458, 102], [391, 109]], 'badminton', 'badminton')

  sheet(southCourt, 0.085, 'gardenPaving')
  sheet(gardenFootprint, 0.114, 'park', 'garden')
  sheet(inset(gardenFootprint, 0.945), 0.118, 'parkDark', 'garden')
  sheet(golfGreen, 0.129, 'golfFringe', 'garden-golf')
  sheet(inset(golfGreen, 0.94), 0.132, 'golfTurf', 'garden-golf')
  highlight('garden-golf', golfGreen, 0.145)

  for (const { points, width } of gardenPaths) stripe(points, width, 0.137, 'gardenPaving')
  sheet(circle(gardenJunction, 7, 8), 0.138, 'gardenPaving')

  function addWater(ring: Point[], place: string, islands: Point[][] = []): void {
    for (const boundary of [ring, ...islands]) stripe([...boundary, boundary[0]], 0.59, 0.145, 'shore')
    const water = surface(ring, 0.151, finish('water'), islands)
    map.add(water)
    mark(water, place)
  }
  addWater(cuihuWater, 'pond')
  addWater(westGardenWater, 'garden', [westGardenWaterIsland])

  const stepWidth = 1.14
  for (const path of gardenStepPaths) {
    const lengths = path.slice(1).map((end, i) => distance(path[i], end))
    const total = lengths.reduce((sum, length) => sum + length, 0)
    let traveled = 0
    let nextStep = 0.35
    for (const [i, length] of lengths.entries()) {
      const [start, end] = [path[i], path[i + 1]]
      const yaw = Math.atan2(start[1] - end[1], end[0] - start[0])
      while (nextStep < traveled + length) {
        const at = mix(start, end, (nextStep - traveled) / length)
        const height = 0.13 + 0.08 * Math.sin(Math.PI * nextStep / total)
        cuboid(at, 0.117 + height / 2, 0.61, height, stepWidth, 'footstep', yaw)
        nextStep += 0.89
      }
      traveled += length
    }
  }

  const [northLanding, southLanding] = bridgeLandings
  const bridge = new THREE.Group()
  bridge.position.copy(atHeight(northLanding, 0))
  bridge.rotation.y = Math.atan2(northLanding[1] - southLanding[1], southLanding[0] - northLanding[0])
  map.add(bridge)
  const span = distance(northLanding, southLanding)
  const bridgeWidth = 2.02
  const archRise = 0.55
  function archStrip(bottom: number, thickness: number, depth: number, offset: number, key: Finish): void {
    const profile = new THREE.Shape()
    profile.moveTo(0, bottom)
    profile.quadraticCurveTo(span / 2, bottom + archRise * 2, span, bottom)
    profile.lineTo(span, bottom + thickness)
    profile.quadraticCurveTo(span / 2, bottom + thickness + archRise * 2, 0, bottom + thickness)
    profile.closePath()
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: false, curveSegments: 20 }), finish(key))
    mesh.position.z = offset - depth / 2
    mesh.castShadow = mesh.receiveShadow = true
    bridge.add(mesh)
    mark(mesh, 'bridge')
  }
  archStrip(-0.09, 0.26, bridgeWidth, 0, 'bridgeDeck')
  for (const edge of [-0.88, 0.88]) {
    archStrip(0.16, 0.16, 0.27, edge, 'bridgeStone')
    archStrip(0.68, 0.12, 0.20, edge, 'bridgeStone')
    for (let i = 0; i <= 16; i++) {
      const u = i / 16
      const pier = i % 4 === 0
      const rise = 4 * archRise * u * (1 - u)
      const width = pier ? 0.24 : 0.09
      const post = bridge.localToWorld(new THREE.Vector3(span * u, rise + (pier ? 0.56 : 0.48), edge))
      const size = new THREE.Vector3(width, pier ? 0.69 : 0.45, width)
      instance(boxes, 'bridgeStone', post, size, bridge.rotation.y)
    }
  }

  const pavilionPosition = centroid(footprint(1491379803))
  map.add(solid(footprint(1491379803), 0.35, 0.12, finish('paleWall'), finish('pavilionBase')))
  for (const post of openRing(circle(pavilionPosition, 7.4, 6))) cuboid(post, 1.42, 0.25, 2.01, 0.25, 'pavilionPost')
  const eaves = [[0, -0.03], [1.9, -0.03], [2.37, 0.06], [2.48, 0.21], [1.71, 0.43], [1.2, 0.74], [0.58, 1.06], [0, 1.22]]
  const pavilionRoof = new THREE.Mesh(new THREE.LatheGeometry(eaves.map(([radius, y]) => new THREE.Vector2(radius, y)), 6), finish('pavilion'))
  pavilionRoof.position.copy(atHeight(pavilionPosition, 2.41))
  pavilionRoof.castShadow = true
  map.add(pavilionRoof)
  mark(pavilionRoof, 'pavilion')

  const mottoStone = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), finish('mottoStone'))
  mottoStone.position.copy(atHeight(mottoStonePosition, 0.83))
  mottoStone.scale.set(1.87, 0.88, 0.94)
  mottoStone.rotation.set(-0.13, 0.28, 0.11)
  mottoStone.castShadow = true
  mottoStone.receiveShadow = true
  map.add(mottoStone)
  mark(mottoStone, 'motto-stone')

  const sailMetal = new THREE.MeshStandardMaterial({
    color: '#86948e', roughness: 0.5, metalness: 0.2, wireframe: true, side: THREE.DoubleSide,
  })
  for (const sail of [
    { x: -1.36, z: 0.16, width: 2.18, height: 2.72, yaw: -0.29 },
    { x: 0.12, z: 0, width: 2.88, height: 3.53, yaw: 0.16 },
    { x: 1.38, z: -0.52, width: 2.17, height: 2.34, yaw: 0.62 },
  ]) {
    const shape = new THREE.PlaneGeometry(1, 1, 9, 12)
    const vertices = shape.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const across = vertices.getX(i)
      const up = vertices.getY(i) + 0.5
      const taper = (1 - up) ** 1.18
      const bow = Math.sin(up * Math.PI) * (1 - 4 * across ** 2)
      vertices.setXYZ(i,
        sail.width * (across * taper - 0.27 * up + 0.08 * bow),
        sail.height * up + 0.23 * (1 - 4 * across ** 2) * (1 - up),
        0.53 * bow,
      )
    }
    shape.computeVertexNormals()
    const mesh = new THREE.Mesh(shape, sailMetal)
    mesh.position.copy(atHeight(sailsPosition, 0.15)).add(new THREE.Vector3(sail.x, 0, sail.z))
    mesh.rotation.y = sail.yaw
    map.add(mesh)
    mark(mesh, 'three-sails')
  }

  let seed = 2064
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const leafColors = ['tree1', 'tree2', 'tree3'] as const
  const plantingObstacles = [
    ...unchangedBuildings.map(footprint), ...Object.values(southeastFootprints),
    entryPaving, turf, plaza, cuihuWater, westGardenWater, golfGreen, longPavilionRing, southCourt,
    circle(mottoStonePosition, 8, 8), circle(sailsPosition, 11, 8),
  ]
  const plantingPaths = [...gardenPaths, ...gardenStepPaths.map((points) => ({ points, width: stepWidth }))]
  const pathSegments = plantingPaths.flatMap(({ points, width }) =>
    points.slice(1).map((end, i) => ({ start: points[i], end, clearance: width / 2 + 1.25 })),
  )
  function distanceFromLine([x, z]: Point, [ax, az]: Point, [bx, bz]: Point): number {
    const dx = bx - ax
    const dz = bz - az
    const along = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx ** 2 + dz ** 2), 0, 1)
    return Math.hypot(x - ax - along * dx, z - az - along * dz)
  }
  function plantingSpace(point: Point): boolean {
    const [x, z] = point
    if (x < 105 && z > 77 && z < 282) return false
    if (campusFence.some((end, index) => index > 0 && distanceFromLine(point, campusFence[index - 1], end) < 5.5)) return false
    if (pathSegments.some(({ start, end, clearance }) => distanceToWorld(distanceFromLine(point, start, end)) < clearance)) return false
    return plantingObstacles.every((ring) => {
      let inside = false
      const edges = openRing(ring)
      for (const [i, a] of edges.entries()) {
        const b = edges[(i + 1) % edges.length]
        if (distanceFromLine(point, a, b) < 5.5) return false
        if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) inside = !inside
      }
      return !inside
    })
  }
  function tree(at: Point, scale: number, tint: number): void {
    if (!plantingSpace(at)) return
    const r = (1.4 + random() * 0.4) * scale
    const h = (4.2 + random() * 1.5) * scale
    cuboid(at, h * 0.4, scale * 0.26, h * 0.79, scale * 0.27, 'bark')
    const base = atHeight(at, h * 0.66)
    instance(leaves, leafColors[tint], base.clone(), new THREE.Vector3(r * 1.08, r * 1.06, r))
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + random() * 0.42
      const position = base.clone().add(new THREE.Vector3(Math.cos(angle) * r * 0.64, 0.52 + random() * r * 0.48, Math.sin(angle) * r * 0.62))
      instance(leaves, leafColors[(tint + i) % 3], position, new THREE.Vector3(r * 0.81, r * 1.05, r * 0.73), angle)
    }
  }
  for (const id of [1493908532, 1493908533]) {
    const [a, b] = footprint(id)
    const count = Math.round(distance(a, b) / 6.05)
    for (let i = 0; i <= count; i++) tree(mix(a, b, i / count), 0.8 + random() * 0.28, i % 3)
  }
  const gardenTrees: Point[] = [
    [582, 291], [610, 288], [641, 283], [678, 288], [701, 302], [792, 283], [804, 307], [807, 346],
    [766, 363], [788, 358], [713, 490], [686, 486], [661, 485], [599, 504], [590, 463], [590, 426],
    [595, 378], [598, 348], [621, 360], [635, 383], [681, 366], [708, 383], [704, 408], [681, 465], [699, 452],
  ]
  for (const [index, point] of gardenTrees.entries()) tree(point, 0.85 + random() * 0.42, index % 3)
  for (const [index, point] of ([[91, 643], [95, 603], [88, 545], [87, 491], [74, 433], [73, 389], [967, 143], [974, 170], [966, 205], [975, 367], [975, 413], [978, 455], [978, 493], [364, 698], [391, 705], [415, 708], [422, 681], [420, 648], [682, 652], [715, 637]] as Point[]).entries()) {
    tree(point, 0.68 + random() * 0.26, index % 3)
  }

  const borderMaterial = new THREE.LineDashedMaterial({ color: schoolBlue, dashSize: 2.6, gapSize: 1.55, transparent: true, opacity: 0.88 })
  const campusEdge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(footprint(556779106).map((point) => atHeight(point, 0.205))), borderMaterial)
  campusEdge.computeLineDistances()
  boundaries.add(campusEdge)

  function batchMeshes(batches: Map<Finish, BatchItem[]>, geometry: THREE.BufferGeometry): void {
    const transform = new THREE.Object3D()
    for (const [color, values] of batches) {
      const mesh = new THREE.InstancedMesh(geometry, finish(color), values.length)
      for (const [index, { position, size, rotation }] of values.entries()) {
        transform.position.copy(position)
        transform.scale.copy(size)
        transform.rotation.y = rotation
        transform.updateMatrix()
        mesh.setMatrixAt(index, transform.matrix)
      }
      mesh.castShadow = true
      mesh.receiveShadow = true
      map.add(mesh)
    }
  }

  batchMeshes(boxes, new THREE.BoxGeometry())
  batchMeshes(leaves, new THREE.IcosahedronGeometry(1, 1))

  return { scene, pickables, context, boundaries, selectionOutlines, plazaFlag }
}
