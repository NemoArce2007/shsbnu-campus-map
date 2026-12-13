import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gardenWater, waterLevel } from './gardenWater'
import { gardenLight, shadeGround } from './gardenLight'
import { gardenTerrain } from './gardenTerrain'
import { gardenRocks } from './gardenRocks'
import { landscapeMaterials } from './surfaces'
import { foliage } from './canopy'
import { neighborhood } from './neighborhood'
import { bridgeHedge } from './bridgeHedge'
import { gardenGrass, planting } from './planting'
import { weepingWillow } from './willow'
import { petrifiedWood } from './petrifiedWood'
import { addPavilion } from './pavilion'
import { sportsEquipment } from './sportsEquipment'
import { seeded } from './buildingMaterials'
import { addCampusBuildings } from './campusBuildings'
import {
  bridgeLandings, campusFence, courtEastFence, courtWestFence, cuihuWater, distanceToWorld, footprint, gardenFootprint, gardenJunction, gardenPaths,
  gardenStepPaths, golfGreen, longPavilionRing, mapBounds, mottoStonePosition, petrifiedWoodPosition, sailsPosition, southCourt,
  southeastFootprints, ways, westGardenWater, westGardenWaterIsland, type Point,
} from '../data/campus'
import { atHeight, circle, clipPolygon, distance, inset, mix, openRing, outline, rectangle, ribbon, roadSurface, solid, surface } from './geometry'
import { addGardenMonuments } from './gardenMonuments'
import { addPlazaFlag } from './plazaFlag'

function material(color: string, roughness = 0.84): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, side: THREE.DoubleSide })
}

const colors = {
  slab: '#ddd4bd', slabWalls: '#bdb194', soil: '#e4d7bf', campus: '#dcd9cb',
  path: '#dcd7cc', plaza: '#f1d9cc', paver: '#e8b558', street: '#918f8a', avenue: '#82827e', line: '#e3dfcb', forecourt: '#b5b2a8',
  contextRoof: '#87898a', contextWall: '#c6c2b9',
  white: '#eee8d8',
  track: '#b55a50', trackEdge: '#b55044', trackLine: '#d9b99e', fieldLine: '#f6f3da',
  turf1: '#758f4d', turf2: '#829952',
  court: '#24559c', courtKey: '#69aabd', badminton: '#629885',
  park: '#7e8a57', parkDark: '#77854d', gardenPaving: '#b2b9b6', golfFringe: '#607649', golfTurf: '#729452',
  shore: '#807c6d', runner: '#ac505f',
  bridgeStone: '#dbcebb', bridgeDeck: '#c3b09e',
  footstep: '#8b8c84',
}

type Finish = keyof typeof colors
type BatchItem = { position: THREE.Vector3; size: THREE.Vector3; rotation: number }

export type Architecture = (
  parent: THREE.Group,
  mark: (mesh: THREE.Object3D, id: string) => void,
  highlight: (id: string, points: Point[], elevation: number) => void,
) => (density: number) => void

export function createCampusScene(architecture?: Architecture) {
  const scene = new THREE.Scene()
  const map = new THREE.Group()
  const context = new THREE.Group()
  const boundaries = new THREE.Group()
  const pickables: THREE.Object3D[] = []
  const selectionOutlines = new Map<string, THREE.Object3D>()
  const materials = new Map<Finish, THREE.MeshStandardMaterial>()
  const boxes = new Map<Finish, BatchItem[]>()
  const landscape = landscapeMaterials()
  const terrain = gardenTerrain()
  const ground = new Map<Finish, THREE.BufferGeometry[]>()
  const schoolBlue = '#0055a0'
  const selectedMaterial = new THREE.LineBasicMaterial({ color: schoolBlue, transparent: true, opacity: 0.9 })

  scene.add(map)
  map.add(context, boundaries)
  scene.add(new THREE.HemisphereLight('#c7dafa', '#c9c2b7', 1.29))
  const sun = new THREE.DirectionalLight('#fff1dd', 2.83)
  // Light the south facade and cast the gym's shadow toward the running lanes.
  sun.position.set(123, 190, 155)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -163
  sun.shadow.camera.right = 163
  sun.shadow.camera.top = 149
  sun.shadow.camera.bottom = -149
  sun.shadow.camera.near = 37
  sun.shadow.camera.far = 460
  sun.shadow.normalBias = 0.078
  sun.shadow.bias = -0.00012
  sun.shadow.radius = 1.72
  scene.add(sun, sun.target)
  const sunlight = sun.position.clone()
  const light = gardenLight(sunlight)
  const sprays = foliage(light.cover)
  const plants = planting(map, landscape.shade.spot, terrain.rise, sprays)
  // Reuse one shadow map. Narrow its frustum when a street-level view settles,
  // so a 10 cm window reveal no longer shares a texel with the whole facade.
  function frameSun(target: THREE.Vector3, extent: number) {
    const radius = extent < 14 ? 28 : extent < 40 ? 64 : 163
    const local = radius < 163
    if (radius === sun.shadow.camera.right && (!local || sun.target.position.distanceTo(target) < radius * .20)) return false
    if (local) sun.target.position.copy(target)
    else sun.target.position.set(0, 0, 0)
    sun.position.copy(sunlight).add(sun.target.position)
    Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = .078 * radius / 163
    sun.shadow.radius = Math.max(1.72, .16 * sun.shadow.mapSize.x / (2 * radius))
    sun.shadow.bias = -.00012 * radius / 163
    return true
  }

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), new THREE.ShadowMaterial({ opacity: 0.19 }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -5.3
  shadow.receiveShadow = true
  scene.add(shadow)

  function finish(key: Finish): THREE.MeshStandardMaterial {
    let value = materials.get(key)
    if (!value) {
      value = material(colors[key])
      landscape.apply(key, value)
      materials.set(key, value)
    }
    return value
  }

  function mark(mesh: THREE.Object3D, id?: string): void {
    if (!id) return
    mesh.userData.place = id
    pickables.push(mesh)
  }

  // Batch non-interactive markings (pitch lines, paving, etc.) by finish.
  // Pickable surfaces retain their own bounds for ray casting.
  function groundMesh(mesh: THREE.Mesh, key: Finish, id?: string): void {
    if (id) {
      map.add(mesh)
      mark(mesh, id)
    } else {
      if (!ground.has(key)) ground.set(key, [])
      ground.get(key)!.push(mesh.geometry.translate(0, mesh.position.y, 0))
    }
  }

  function sheet(points: Point[], elevation: number, key: Finish, id?: string): void {
    groundMesh(surface(points, elevation, finish(key)), key, id)
  }

  function stripe(points: Point[], width: number, elevation: number, key: Finish): void {
    groundMesh(ribbon(points, width, elevation, finish(key)), key)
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
    sheet(polygon, 0.087, 'avenue', 'avenue')
  }
  const entryPaving: Point[] = [[27, 131], [72, 128], [104, 278], [38, 280]]
  sheet(entryPaving, 0.094, 'forecourt', 'gate')
  stripe([[33, 129], [43, 276]], 0.24, 0.096, 'paver')
  for (let z = 135; z < 176; z += 9) {
    sheet([[9, z], [28, z - 1.3], [28.4, z + 2.5], [9.5, z + 3.8]], 0.098, 'line')
  }

  const unchangedBuildings = [1474663061, 297127786, 665145004, 665144997, 665145000, 680030074, 1491379803]
  const built = new Set([...unchangedBuildings, 665145007, 665145010])
  const surroundings = neighborhood(context, sprays)
  for (const way of ways) {
    if (!way.tags.building || built.has(way.id)) continue
    const points = clipPolygon(way.points, mapBounds)
    if (points.length < 3) continue
    const levels = Number(way.tags['building:levels']) || (way.tags.building === 'apartments' ? 4 : 1)
    const height = levels * 3.14 + .42
    context.add(solid(points, height, 0.05, finish('contextRoof'), finish('contextWall')))
    surroundings.building(points, height + .05, levels)
  }
  surroundings.finish()

  for (const ring of [...unchangedBuildings.map(footprint), ...Object.values(southeastFootprints), longPavilionRing]) landscape.shade.ring(ring)
  function proceduralArchitecture() {
    const buildings = addCampusBuildings(map, mark, highlight)
    const pavilion = addPavilion(map, mark)
    addBridge()
    return (density: number) => {
      buildings(density)
      pavilion(density)
    }
  }
  const updateArchitecture = architecture ? architecture(map, mark, highlight) : proceduralArchitecture()

  const equipment = sportsEquipment(map, mark)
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
  // A single apron extends past the end of the stands, under the bars and
  // around the volleyball court. Keep the lanes and pitch on the OSM rectangle.
  const gym = footprint(665145000)
  const staff = footprint(680030074)
  const dorm = footprint(297127786)
  const trackApron: Point[] = [
    turf[0], turf[1], mix(turf[1], turf[2], 0.72), mix(gym[0], gym[1], 0.865), gym[1],
    southeastFootprints.innovation[0], southeastFootprints.innovation[1], ...courtEastFence,
    staff[5], staff[6], staff[7], staff[0], staff[1], ...courtWestFence,
    [107, 617], dorm[1], dorm[2], dorm[3], dorm[4], mix(turf[0], turf[3], 0.968),
  ]
  sheet(trackApron, 0.114, 'trackEdge', 'track')
  sheet(oval(0.465, 0.238, 0.766, 0.21), 0.126, 'track', 'track')
  for (let lane = 0; lane <= 6; lane++) {
    const f = lane / 6
    stripe(oval(0.35 + f * 0.103, 0.238, 0.766, 0.15 + f * 0.052), .092, .167, 'trackLine')
    // The sprint lanes continue past the bends on the gym side.
    const u = .85 + .103 * f
    stripe([atField(u, .055), atField(u, .238)], .092, .168, 'trackLine')
    stripe([atField(u, .766), atField(u, .937)], .092, .168, 'trackLine')
    if (lane < 6) {
      const start = .904 - .009 * lane
      stripe([atField(u, start), atField(u + .103/6, start)], .094, .169, 'trackLine')
    }
  }
  for (const v of [.089,.159,.746,.919]) stripe([atField(.85,v), atField(.953,v)], .095, .171, 'trackLine')
  // The green runs only up to the goal lines. The two D ends are rubber.
  sheet(oval(.349, .238, .766, .149), .14, 'trackEdge', 'track')
  const football = (u: number, v: number): Point => atField(0.178 + u * 0.644, 0.22 + v * 0.555)
  for (let strip = 0; strip < 10; strip++) {
    const a = strip / 10
    const b = (strip + 1) / 10
    sheet([football(0, a), football(1, a), football(1, b), football(0, b)], 0.144, strip % 2 ? 'turf1' : 'turf2', 'track')
  }
  const footballLine = (coordinates: Point[]) => stripe(coordinates.map(([x, z]) => football(x, z)), .125, 0.183, 'fieldLine')
  footballLine([[0.035, 0.025], [0.965, 0.025], [0.965, 0.975], [0.035, 0.975], [0.035, 0.025]])
  footballLine([[0.035, 0.5], [0.965, 0.5]])
  stripe(circle(football(0.5, 0.5), 24), .125, 0.186, 'fieldLine')
  for (const end of [0.025, 0.975]) {
    const side = end < 0.5 ? 1 : -1
    footballLine([[0.2, end], [0.2, end + side * 0.18], [0.8, end + side * 0.18], [0.8, end]])
    footballLine([[0.365, end], [0.365, end + side * 0.068], [0.635, end + side * 0.068], [0.635, end]])
    const spot = end + side * .124
    sheet(circle(football(.5, spot), .92), .184, 'fieldLine')
    footballLine(Array.from({ length: 21 }, (_, j) => {
      const a = (j / 10 - 1) * .895
      return [.5 + .16 * Math.sin(a), spot + side * .0895 * Math.cos(a)]
    }))
    for (const x of [.035, .965]) {
      footballLine(Array.from({ length: 10 }, (_, j) => {
        const a = Math.PI * j / 18
        return [x + (x < .5 ? 1 : -1) * .033 * Math.cos(a), end + side * .018 * Math.sin(a)]
      }))
    }
    const center = football(0.5, end)
    const left = football(0.405, end)
    const right = football(0.595, end)
    equipment.goal(center, football(0.5, 0.5), distance(left, right))
  }

  function court(points: Point[], id: string, kind: 'basketball' | 'volleyball' | 'badminton'): void {
    const ring = openRing(points)
    // The survey shows play running east–west on both basketball courts.
    // These four rings all have their long dimension along edge 0 → 3.
    const point = (u: number, v: number) => mix(mix(ring[0], ring[3], u), mix(ring[1], ring[2], u), v)
    const line = (coords: Point[]) => stripe(coords.map(([u, v]) => point(u, v)), 0.096, 0.207, 'fieldLine')
    if (kind === 'basketball') {
      sheet([point(0.06, 0.1), point(0.94, 0.1), point(0.94, 0.9), point(0.06, 0.9)], 0.154, 'court', id)
    } else sheet(ring, 0.154, kind === 'badminton' ? 'badminton' : 'court', id)
    line([[0.06, 0.10], [0.94, 0.10], [0.94, 0.9], [0.06, 0.9], [0.06, 0.10]])
    line([[0.5, 0.1], [0.5, 0.9]])
    if (kind === 'basketball') {
      const center = circle(point(0.5, 0.5), 7.2)
      sheet(center, 0.178, 'courtKey')
      stripe(center, 0.096, 0.212, 'fieldLine')
      for (const u of [0.06, 0.94]) {
        const direction = u < 0.5 ? 1 : -1
        const lane = u + direction * 0.18
        sheet([point(u, 0.34), point(lane, 0.34), point(lane, 0.66), point(u, 0.66)], 0.178, 'courtKey')
        line([[u, 0.34], [lane, 0.34], [lane, 0.66], [u, 0.66]])
        stripe(circle(point(lane, 0.5), 7.2), 0.09, 0.211, 'fieldLine')
        const arc: Point[] = Array.from({ length: 32 }, (_, n) => {
          const t = n / 31 * Math.PI
          return point(u + direction * (0.054 + Math.sin(t) * 0.205), 0.5 - Math.cos(t) * 0.364)
        })
        stripe([point(u, 0.136), ...arc, point(u, 0.864)], 0.098, 0.209, 'fieldLine')
        equipment.basket(point(u, 0.5), point(0.5, 0.5))
      }
    } else {
      line([[0.35, 0.10], [0.35, 0.9]])
      line([[0.65, 0.10], [0.65, 0.9]])
      equipment.divider(point(0.5, 0.08), point(0.5, 0.92), id)
    }
  }

  const westCourt = footprint(665145427)
  const eastCourt = footprint(665145428)
  sheet([westCourt[0], westCourt[1], eastCourt[2], eastCourt[3]], 0.131, 'courtKey', 'basketball')
  equipment.backstop(westCourt[0], eastCourt[3])
  equipment.backstop(eastCourt[3], mix(eastCourt[3], eastCourt[2], 0.82))
  court(westCourt, 'basketball', 'basketball')
  court(eastCourt, 'basketball', 'basketball')
  court(footprint(665145430), 'volleyball', 'volleyball')
  court([[373, 30], [434, 24], [458, 102], [391, 109]], 'badminton', 'badminton')

  sheet(southCourt, 0.085, 'gardenPaving')
  sheet(gardenFootprint, 0.114, 'park', 'garden')
  sheet(inset(gardenFootprint, 0.945), 0.118, 'parkDark', 'garden')
  sheet(golfGreen, 0.129, 'golfFringe', 'garden-golf')
  sheet(inset(golfGreen, 0.94), 0.132, 'golfTurf', 'garden-golf')
  sheet([golfGreen[0], [827, 463], [829, 489], [814, 490]], 0.136, 'gardenPaving')
  highlight('garden-golf', golfGreen, 0.145)

  for (const { points, width } of gardenPaths) stripe(points, width, 0.137, 'gardenPaving')
  sheet(circle(gardenJunction, 7, 8), 0.138, 'gardenPaving')

  const groundCover = finish('parkDark').clone()
  landscape.apply('parkDark', groundCover)
  groundCover.vertexColors = true
  const slopes = new THREE.Mesh(terrain.geometry, groundCover)
  slopes.receiveShadow = true
  map.add(slopes)
  mark(slopes, 'garden')
  const rocks = gardenRocks()
  function waterBoundary(points: Point[]): Point[] {
    const curve = new THREE.CatmullRomCurve3(openRing(points).map(([x, z]) => new THREE.Vector3(x, 0, z)), true)
    const count = Math.ceil(distanceToWorld(curve.getLength()) / 0.68)
    const edge = curve.getSpacedPoints(count).map(({ x, z }): Point => [x, z])
    stripe(edge, 0.39, 0.159, 'shore')
    landscape.shade.ring(edge)
    for (let i = 0; i < count; i++) {
      const a = edge[i]
      const b = edge[i + 1]
      const at = mix(a, b, 0.5)
      // The water is a few centimetres above the lawn in the map's stack.
      // Give the coping a solid edge when viewed from the approach to the bridge.
      cuboid(at, .113, distance(a, b) + .04, .089, .38, 'shore',
        Math.atan2(a[1] - b[1], b[0] - a[0]))
      // The channel continues below the bridge, with no coping across its ramps.
      if (at[0] > 722 && at[0] < 741 && at[1] > 313 && at[1] < 345) continue
      rocks.bank(a, b)
    }
    return edge
  }
  const lake = gardenWater(landscape.shade.mask)
  function addWater(ring: Point[], place: string, islands: Point[][] = []): void {
    const water = surface(waterBoundary(ring), waterLevel, lake.material, islands.map(waterBoundary))
    lake.pools.push(water)
    map.add(water)
    mark(water, place)
  }
  addWater(cuihuWater, 'pond')
  addWater(westGardenWater, 'garden', [westGardenWaterIsland])

  const bank = rocks.mesh()
  const willow: Point = [739.15, 302.75]
  const grass = gardenGrass(terrain.rise, willow)
  const hedge = bridgeHedge(terrain.rise)
  map.add(bank, grass, hedge.mesh)
  function updateDetail(pixelsPerMetre: number) {
    updateArchitecture(pixelsPerMetre)
    bank.visible = pixelsPerMetre >= 7
    grass.visible = pixelsPerMetre >= 22
    const hedgeChanged = hedge.detail(pixelsPerMetre)
    return sprays.detail(pixelsPerMetre) || hedgeChanged
  }

  const stepWidth = 0.85
  for (const path of gardenStepPaths) {
    const lengths = path.slice(1).map((end, i) => distance(path[i], end))
    let traveled = 0
    let nextStep = 0.35
    for (const [i, length] of lengths.entries()) {
      const [start, end] = [path[i], path[i + 1]]
      const yaw = Math.atan2(start[1] - end[1], end[0] - start[0])
      while (nextStep < traveled + length) {
        const at = mix(start, end, (nextStep - traveled) / length)
        // Bed the treads into the local cross slope. On a bank a horizontal
        // box would expose a tall concrete face along its downhill edge.
        landscape.shade.tread(at, yaw)
        const stone = new THREE.BoxGeometry(.40, .12, stepWidth).rotateY(yaw)
        const positions = stone.getAttribute('position')
        const rise = terrain.rise(at)
        const base = atHeight(at, .151 + rise)
        let lift = 0
        const heights: number[] = []
        for (let n = 0; n < positions.count; n++) {
          const x = positions.getX(n), z = positions.getZ(n)
          const delta = terrain.rise([at[0] + x / distanceToWorld(1), at[1] + z / distanceToWorld(1)]) - rise
          heights.push(delta)
          lift = Math.max(lift, delta * .28)
        }
        for (let n = 0; n < positions.count; n++) {
          positions.setY(n, positions.getY(n) > 0 ? lift + heights[n] * .72 : heights[n] - .11)
        }
        stone.computeVertexNormals()
        stone.translate(base.x, base.y, base.z)
        groundMesh(new THREE.Mesh(stone, finish('footstep')), 'footstep')
        nextStep += 0.825
      }
      traveled += length
    }
  }

  function addBridge() {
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
    archStrip(0.171, 0.014, 1.41, 0, 'runner')
    for (const edge of [-0.88, 0.88]) {
      archStrip(0.16, 0.16, 0.27, edge, 'bridgeStone')
      archStrip(0.68, 0.12, 0.20, edge, 'bridgeStone')
      archStrip(0.8, 0.043, 0.235, edge, 'white')
      archStrip(0.045, 0.049, 0.30, edge, 'bridgeStone')
      for (let i = 0; i <= 16; i++) {
        const u = i / 16
        const pier = i % 4 === 0
        const rise = 4 * archRise * u * (1 - u)
        const width = pier ? 0.24 : 0.09
        const post = bridge.localToWorld(new THREE.Vector3(span * u, rise + (pier ? 0.56 : 0.48), edge))
        const size = new THREE.Vector3(width, pier ? 0.69 : 0.45, width)
        instance(boxes, 'bridgeStone', post, size, bridge.rotation.y)
        if (pier) {
          for (const [y, w, h] of [[0.34, 0.29, 0.13], [0.87, 0.29, 0.09], [0.96, 0.20, 0.10], [1.03, 0.14, 0.05]]) {
            const center = bridge.localToWorld(new THREE.Vector3(span * u, rise + y, edge))
            instance(boxes, 'bridgeStone', center, new THREE.Vector3(w, h, w), bridge.rotation.y)
          }
        }
      }
    }
  }


  addGardenMonuments(map, mark)
  for (const dx of [-5, 0, 5]) {
    landscape.shade.spot([mottoStonePosition[0] + dx, mottoStonePosition[1] - .12 * dx], 1.29)
  }
  const wood = petrifiedWood()
  wood.position.copy(atHeight(petrifiedWoodPosition, 0.116))
  // The marker is on local +Z. Turn it toward the south facade of 博学楼.
  const [, westFacade, eastFacade] = footprint(665144997)
  wood.rotation.y = Math.PI + Math.atan2(westFacade[1] - eastFacade[1], eastFacade[0] - westFacade[0])
  map.add(wood)
  mark(wood, 'petrified-wood')
  landscape.shade.spot(petrifiedWoodPosition, 1.32)

  const random = seeded(2064)
  // Leave a clear approach from 林荫道 to the south door of the glazed lobby.
  const diningApproach = rectangle(335, 117, 350, 133)
  const plantingObstacles = [
    diningApproach,
    ...unchangedBuildings.map(footprint), ...Object.values(southeastFootprints),
    entryPaving, turf, plaza, cuihuWater, westGardenWater, golfGreen, longPavilionRing, southCourt,
    circle(petrifiedWoodPosition, 5, 8), circle(mottoStonePosition, 8, 8), circle(sailsPosition, 11, 8), circle([772, 269], 4, 8),
  ]
  const plantingPaths = [...gardenPaths, ...gardenStepPaths.map((points) => ({ points, width: stepWidth }))]
  const pathSegments = plantingPaths.flatMap(({ points, width }) =>
    points.slice(1).map((end, i) => ({ start: points[i], end, halfWidth: width / 2 })),
  )
  function distanceFromLine([x, z]: Point, [ax, az]: Point, [bx, bz]: Point): number {
    const dx = bx - ax
    const dz = bz - az
    const along = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx ** 2 + dz ** 2), 0, 1)
    return Math.hypot(x - ax - along * dx, z - az - along * dz)
  }
  function plantingSpace(point: Point, verge = 1.25): boolean {
    const [x, z] = point
    if (x < 105 && z > 77 && z < 282) return false
    if (campusFence.some((end, index) => index > 0 && distanceFromLine(point, campusFence[index - 1], end) < 5.5)) return false
    if (pathSegments.some(({ start, end, halfWidth }) => distanceToWorld(distanceFromLine(point, start, end)) < halfWidth + verge)) return false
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
    plants.tree(at, scale, tint)
  }
  for (const id of [1493908532, 1493908533]) {
    const [a, b] = footprint(id)
    const count = Math.round(distance(a, b) / 6.05)
    for (let i = 0; i <= count; i++) {
      const at = mix(a, b, i / count)
      if (!plantingSpace(at)) continue
      plants.tree(at, 1.26 + random() * 0.54, i % 3, true)
      plants.planter(at)
    }
  }
  // Crown groups are a visual study of the garden and PR #12's simulated
  // aerials. Positions are approximate. Trunks must still pass the site checks.
  const grove: [number, number, number, number, number][] = [
    // 北缘，给伯仲硅木、校训石和入亭一面留出空地。
    [611,282,4.34,9.34,4], [632,283,3.26,6.27,5], [649,280,2.12,4.5,9],
    [705,287,2.96,11.54,4],
    // 西岸，林下露出蜿蜒的学子履印和水道。
    [580,310,3.99,8.27,4], [597,321,3.84,6.76,5], [583,341,4.55,9.13,9],
    [596,356,2.02,5.26,7], [585,374,4.24,7.62,4], [604,381,2.51,5.36,6],
    [639,378,2.75,4.76,9], [638,325,1.63,3.82,5],
    // 南侧林带随长亭后方的草坡展开。
    [588,413,3.77,6.18,6], [612,419,2.5,5.63,5], [583,438,3.72,6.1,5],
    [604,445,4.14,6.86,4], [632,442,2.29,4.35,6], [592,465,3.26,5.2,9],
    [613,462,2.04,4.78,5], [592,504,3.08,5.78,6], [613,503,2.41,4.9,4],
    [649,495,3.49,6.51,4], [669,476,3.23,5.79,9], [686,497,4.22,6.92,4],
    [693,469,3.76,5.82,6], [711,486,3.44,7.1,9], [714,451,2.56,4.67,7],
    [682,456,1.78,4.37,4], [703,406,2.14,4.92,5],
    // 留出湖心、桥头与练习场的开口。
    [782,293,2.69,7.21,9], [804,308,1.74,4.91,7], [799,328,2.47,5.68,6],
    [789,364,1.63,3.72,4], [769.7,363,2.53,7.52,4],
    [700,380,2.52,7.78,6],
    // 石阶内弯保留小树，较高的树冠落在两处草坡上。
    [689,303,1.55,4.03,7], [643,321,1.86,3.76,5], [679,377,2.17,5.31,4],
    [665,412,3.15,6.95,9], [637,418,3.42,6.38,5],
    [587,389,2.27,4.57,4], [602,426,1.67,4.58,7],
  ]
  for (const [x,z,r,h,tint] of grove) {
    if (plantingSpace([x,z])) plants.gardenTree([x,z], r, h, tint)
  }
  // Tall amber tree seen against the inside corner of 博学楼 in the orbit.
  const lakeside: Point = [790, 280]
  const northBank: Point = [711.17, 307.58]
  // The tree beyond the right parapet grows on the narrow verge before
  // the junction. The centre of the trunk must stay clear of the paving.
  const southBank: Point = [726.55, 353]
  const pondEdge: Point = [743.65, 355]
  if (plantingSpace(lakeside)) plants.gardenTree(lakeside, 2.61, 13.12, 4, 'upright')
  if (plantingSpace(northBank)) plants.gardenTree(northBank, 3.02, 8.89, 9, 'overhang')
  if (plantingSpace(southBank, .40)) plants.gardenTree(southBank, 2.46, 6.82, 6, 'spreading')
  if (plantingSpace(pondEdge)) plants.gardenTree(pondEdge, 2.04, 6.82, 6, 'waterside')
  map.add(weepingWillow(willow, terrain.rise(willow), sprays.bark, light.cover))
  landscape.shade.spot(willow, 2.04)
  landscape.shade.spot(willow, .79)
  for (const [index, point] of ([[91, 643], [95, 603], [88, 545], [87, 491], [74, 433], [73, 389], [967, 143], [974, 170], [966, 205], [975, 367], [975, 413], [978, 455], [978, 493], [364, 698], [391, 705], [415, 708], [422, 681], [420, 648], [682, 652], [715, 637]] as Point[]).entries()) {
    tree(point, 0.68 + random() * 0.26, index % 3)
  }

  // Keep the shrubs on the stepping-stone side, behind the trunks.
  const [woodX, woodZ] = petrifiedWoodPosition
  plants.bush([woodX - 4, woodZ + 11], 1.05, 1.33, 1.18, 0)
  plants.bush([woodX + 3, woodZ + 11], 0.84, 1.09, 0.96, 0)

  // Low clipped shrubs flank the open side of the pavilion.
  for (const point of [[717, 284], [742.6, 368], [720, 426], [634, 409]] as Point[]) plants.lamp(point)
  for (const [x, z] of [[749, 262], [746, 266], [762, 261], [765, 265]]) {
    plants.bush([x, z], 0.57, 0.75, 0.62, 3)
  }
  for (const [x, z] of [[743, 280], [747, 284], [755, 286], [763, 285], [770, 281]]) {
    plants.bush([x, z], 1.25, 1.27, 1.53, 2)
  }
  // Layer the edges of the lawn. Keep the porch, inscriptions and stream open.
  for (const [x, z, radius, height] of [
    [745, 290, 1.8, 2.6], [767, 286, 1.65, 2.33], [777, 286, 1.7, 2.34],
    [754, 291, 1.2, 1.9], [760, 291, 1.6, 2.4], [794, 293, 1.8, 2.2],
    [703, 301, 1.6, .76], [641, 287, 1.8, .91],
    [810, 330, 1.14, .84], [800, 343, 2.06, 1.49], [797, 350, 1.58, 1.38], [804, 349, 1.1, .76], [791, 356, 1.3, .73],
  ]) {
    const p: Point = [x, z]
    if (plantingSpace(p)) plants.bush(p, height * .87, radius, height, 2)
  }
  // Leave the bridge approach clear between the willow and the western bank.
  for (const [x, z, width, h, tint = 4] of [
    [713,315,.99,.43,2], [716,312,.92,.51,2], [714,309,.99,.41,2],
    [703,315,1.25,.39], [699,309,1.43,.51], [690,310,1.22,.49], [685,307,1.3,.41],
    [698,301,1.33,.67], [691,300,1.6,.54], [735,313,.72,.25], [741,310,.76,.32],
    [753,352,1.03,.39], [764,352,1.25,.42], [758,351,.98,.39], [744,352,1.14,.47],
    [774,350,1.26,.34], [779,347,1.07,.35], [782,343,1.38,.33], [769,353,1.28,.39],
    [609,317,1.03,.32], [634,322,.93,.44], [656,289,1.43,.76], [658,294,1.27,.57],
    [648,290,1.54,.52], [664,298,1.18,.51], [691,384,.89,.46], [710,395,1.2,.38],
  ]) {
    if (plantingSpace([x, z])) plants.bush([x, z], h, width, h, tint)
  }
  // Upright shrubs at the gallery, on the paved strip outside the practice net.
  for (const p of [[827, 449], [833, 449], [839, 449]] as Point[]) plants.bush(p, 1.58, .62, 1.67, 2)
  for (const [x,z] of [
    [601, 358], [633, 388], [648, 369], [785, 348], [790, 310], [743, 292], [771, 280], [779, 271],
    [593, 318], [601, 311], [629, 324], [683, 379], [635, 417], [652, 413], [604, 459], [695, 311],
  ]) {
    for (let i = 0; i < 6; i++) {
      const p: Point = [x + 4.5 * Math.sin(i), z + 3.2 * Math.cos(i)]
      if (plantingSpace(p)) plants.bush(p, .39, .54 + .19 * random(), .38 + .23 * random(), i % 3 ? 0 : 1)
    }
  }
  landscape.shade.spot([772, 271], 0.95)

  for (const [x, z] of [
    [743, 302], [752, 297], [765, 295], [776, 299], [786, 315], [792, 327],
    [774, 347], [763, 351], [748, 352], [681, 343], [694, 342], [703, 338],
    [614, 302], [604, 329], [614, 348], [633, 330], [650, 368], [632, 369],
  ]) {
    const center: Point = [x, z]
    if (!plantingSpace(center)) continue
    plants.bush(center, 0.51, 0.98, 0.58, 0)
    const other: Point = [x + 4, z]
    if (plantingSpace(other)) plants.bush(other, 0.43, 0.66, 0.47, 3)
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
  for (const [key, pieces] of ground) {
    const mesh = new THREE.Mesh(mergeGeometries(pieces), finish(key))
    mesh.receiveShadow = true
    map.add(mesh)
  }
  plants.finish()

  const canopy = light.bake()
  const receivers: THREE.Material[] = [groundCover, bank.material, lake.material]
  for (const key of ['park', 'parkDark', 'golfFringe', 'golfTurf', 'footstep', 'shore'] as const) {
    receivers.push(finish(key))
  }
  grass.traverse(mesh => {
    if (mesh instanceof THREE.Mesh) receivers.push(mesh.material)
  })
  for (const mat of new Set(receivers)) shadeGround(mat, canopy)
  shadeGround(finish('gardenPaving'), canopy, { bounce: 1.86, skyCover: .89 })
  shadeGround(hedge.mesh.material, canopy)

  // The bridge shares paint with other Blender objects. Isolate it so the
  // reflected skylight by the lake doesn't tint doors and signs elsewhere.
  const bridgeFinishes = new Map<THREE.Material, THREE.Material>()
  map.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial)) return
    const location = mesh.userData.campus ?? mesh.parent?.userData.campus ?? mesh.userData.place
    if (location !== 'bridge') return
    const source = mesh.material
    let local = bridgeFinishes.get(source)
    if (!local) {
      local = source.clone()
      // Over water the bridge gets a wider patch of sky than the tree-lined approach.
      shadeGround(local, canopy, { bounce: 1.14, skyCover: .43 })
      bridgeFinishes.set(source, local)
    }
    mesh.material = local
  })

  return { scene, pickables, context, boundaries, selectionOutlines, plazaFlag, lake, canopyMask: canopy.mask, updateDetail, frameSun, rise: terrain.rise }
}
