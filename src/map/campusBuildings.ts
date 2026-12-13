import * as THREE from 'three'
import { campusFence, distanceToWorld, footprint, longPavilionRing, observatoryPosition, southeastFootprints, type Point } from '../data/campus'
import { atHeight, distance, inset, mix, openRing, ribbon, surface } from './geometry'
import { createBuildings, wallFaces, type BuildingSchedule } from './buildingDetails'
import { details } from './detailGeometry'
import { exteriorDoors } from './entrances'
import { exteriorStairs } from './exteriorStairs'

type RegisterBuilding = (mesh: THREE.Object3D, id: string) => void
type HighlightBuilding = (id: string, ring: Point[], height: number) => void

export function addCampusBuildings(group: THREE.Group, register: RegisterBuilding, highlight: HighlightBuilding, schedule?: BuildingSchedule) {
  const model = createBuildings(group, register, highlight, schedule)
  const { block, roofStep, strip, onWall, windowAt, windows, canopy, steps, parapet, finish } = model
  const doors = exteriorDoors(model)

  // The canteen's darker ribbon windows contrast with the glazed stair tower at the badminton court.
  const canteen = footprint(1474663061)
  const dining = block('canteen', canteen, 10.86, { wall: 'diningBrick', roof: 'roofMembrane' })
  for (const wall of dining) {
    strip(wall, 0.48, 0.86, 'granite')
    strip(wall, 3.23, 0.21, 'ivory')
    strip(wall, 6.56, 0.16, 'ivory', 0.018, 0.98)
  }
  for (const [i, wall] of dining.entries()) {
    const end = i === 1 ? 0.79 : i === 2 ? 0.52 : 0.96
    windows(wall, { interval: 3.45, levels: [4.74, 8.07], width: 2.89, height: 1.2, end, style: { panes: 3, glass: 'glassDark' } })
    windows(wall, { interval: 3.47, levels: [1.9], width: 2.51, height: 1.29, end, style: { panes: 2, glass: 'glassBlue' } })
  }
  const stairs: Point[] = [[296, 53], [340, 50], [344.6, 115.5], [300, 118.4]]
  roofStep(stairs, 11.52, 0.08, 'roofMembrane', 'glassDark', 'canteen')
  for (const wall of wallFaces(stairs).slice(1, 3)) {
    for (const y of [1.86, 4.68, 7.54, 10.33]) {
      windowAt(wall, 0.5, y, wall.length * 0.955, 2.3, { frame: 'charcoal', glass: 'glassBlue', panes: Math.ceil(wall.length / 1.45) })
    }
    for (const floor of [3.1, 6.03, 8.95, 11.46]) strip(wall, floor, 0.14, 'charcoal')
  }
  const courtLobby: Point[] = [[328, 57], [346.5, 56], [350, 117.1], [335.4, 118.05]]
  roofStep(courtLobby, 3.18, 0.08, 'silverRoof', 'ivory', 'canteen')
  for (const wall of wallFaces(courtLobby).slice(1, 3)) {
    const openings = wall.start === courtLobby[2] ? doors(wall, 'dining') : []
    windows(wall, { openings, interval: 2.06, levels: [1.52], width: 1.61, height: 2.48, style: { panes: 1, frame: 'darkFrame', glass: 'glassReflect', transom: true } })
    strip(wall, 2.99, 0.45, 'ivory', 0, 1, 0.24)
  }
  roofStep([[68, 61], [111, 58], [115, 104], [71, 107]], 11.86, 10.86, 'grayRoof', 'ivory', 'canteen')
  roofStep([[253, 56], [278, 54], [280, 76], [255, 78]], 11.68, 10.87, 'grayRoof', 'cement', 'canteen')
  parapet(dining, 10.86, 'cement', 'flashing')
  // Slatted equipment screen and the thin guard rail visible above the gate.
  for (const wall of dining) {
    const posts = Math.ceil(wall.length / 2.1)
    for (let j = 0; j <= posts; j++) onWall(wall, j / posts, 11.69, 0.053, 0.82, 0.053, 'anodized', -0.15)
    for (const y of [11.58, 12.06]) strip(wall, y, 0.047, 'anodized', 0, 1, 0.05, -0.15)
  }
  const screen: Point[] = [[77, 77], [105, 75], [106, 97], [78, 99]]
  roofStep(screen, 13.42, 11.86, 'steelLouver', 'soot', 'canteen')
  for (const wall of wallFaces(screen)) {
    for (let n = 0; n < 10; n++) strip(wall, 11.97 + 0.15 * n, 0.067, 'steelLouver')
    for (const u of [0.03, 0.5, 0.97]) onWall(wall, u, 12.66, 0.1, 1.64, 0.23, 'anodized')
  }
  for (const x of [80, 85, 90, 95]) {
    for (const z of [81, 94]) model.boxAt([x, z], 13.63, 0.14, 0.43, 0.14, 'copper', 0.06)
    model.boxAt([x, 87.5], 13.88, 0.13, 0.12, 4.29, 'copper', 0.06)
  }
  for (const z of [80, 85, 90, 95]) model.boxAt([87.5, z], 13.975, 4.19, 0.09, 0.10, 'copper', 0.06)

  // This long dorm is the silver slab with blue glazing and yellow-green sunshades in the field panorama.
  const dorm = footprint(297127786)
  const dormWalls = block('dorm', dorm, 27.28, { wall: 'grayPanel', roof: 'roofMembrane' })
  for (const wall of dormWalls) {
    strip(wall, 2.2, 4.17, 'graphite')
    strip(wall, 4.54, 0.37, 'flashing', 0, 1, 0.38)
    strip(wall, 24.3, 0.36, 'lightPanel', 0, 1, 0.42)
    strip(wall, 26.98, 0.26, 'lightPanel', 0, 1, 0.4)
    if (wall.length > 8) {
      windows(wall, { interval: 3.53, levels: [25.65], width: 2.27, height: 0.69, style: { frame: 'charcoal', glass: 'glassDark', panes: 3 } })
    }
  }
  const dormEast = dormWalls[4]
  for (const [wall, sections] of [
    [dormEast, [[0.027, 0.41], [0.52, 0.97]]],
    [dormWalls[3], [[0.075, 0.76]]],
    [dormWalls[5], [[0.23, 0.95]]],
  ] as const) {
    for (const [from, to] of sections) {
      for (const y of [6.14, 8.77, 11.40, 14.03, 16.66, 19.29, 21.92]) {
        const width = (to - from) * wall.length
        windowAt(wall, (from + to) * 0.5, y, width, 1.27, { frame: 'charcoal', glass: 'glassBlue', panes: Math.max(2, Math.round(width / 1.65)), transom: true }, 0.04)
        for (const offset of [-0.99, -0.76, 0.76, 0.99]) strip(wall, y + offset, 0.095, 'lime', from, to, 0.6, 0.26)
      }
      const bays = Math.ceil(wall.length * (to - from) / 3.29)
      for (let i = 0; i <= bays; i++) onWall(wall, from + (to - from) * i / bays, 14.02, 0.067, 18.02, 0.15, 'flashing', 0.47)
    }
  }
  onWall(dormEast, 0.468, 15.69, dormEast.length * 0.112, 19.31, 0.28, 'lightPanel', 0.25)
  windows(dormEast, { interval: 1.9, levels: [6.36, 10.9, 15.44, 19.93, 23.02], width: 1.05, height: 0.72, start: 0.445, end: 0.49, offset: 0.4, style: { glass: 'glassDark', panes: 1 } })
  const vents = Math.floor(dormEast.length / 3)
  for (let i = 0; i < vents; i++) {
    const t = (i + 0.5) / vents
    onWall(dormEast, t, 1.94, dormEast.length / vents * 0.92, 2.9, 0.095, i % 4 === 1 ? 'ivory' : 'soot')
    if (i % 4 !== 1) {
      for (let slat = 0; slat < 7; slat++) {
        onWall(dormEast, t, 0.69 + slat * 0.31, dormEast.length / vents * 0.88, 0.053, 0.08, 'steelLouver', 0.158)
      }
    }
    onWall(dormEast, i / vents, 2.1, 0.14, 3.74, 0.23, 'flashing', 0.12)
  }
  windows(dormWalls[0], { interval: 3.85, levels: [6.1, 8.74, 11.37, 14, 16.63, 19.26, 21.89], width: 2.68, height: 1.12, style: { panes: 3, frame: 'charcoal' } })
  for (const y of [5.51, 8.14, 10.77, 13.40, 16.03, 18.66, 21.29, 24]) strip(dormWalls[0], y, 0.10, 'flashing', 0.018, 0.98)
  parapet(dormWalls, 27.28, 'lightPanel', 'flashing')
  roofStep([[116, 339], [149, 337], [156, 477], [123, 479]], 29.38, 27.28, 'cement', 'lightPanel', 'dorm')
  roofStep([[147, 474], [174, 473], [179, 548], [151, 549]], 28.18, 27.28, 'roofMembrane', 'cement', 'dorm')
  roofStep([[117, 282], [155, 280], [159, 311], [119, 313]], 28.04, 27.28, 'grayRoof', 'cement', 'dorm')

  // 质朴楼 seen across the court: vertical punched openings, stone plinth, flat dark coping.
  const zhipuRing = footprint(665145004)
  const zhipu = block('zhipu', zhipuRing, 13.55, { wall: 'salmonBrick', roof: 'roofMembrane' })
  for (const [i, wall] of zhipu.entries()) {
    const plinth: [number, number] = [0.72, 1.29]
    const opening = i === 1 ? doors(wall, 'zhipuSouth', plinth) : i === 3 ? doors(wall, 'zhipuNorth', plinth) : []
    if (!opening.length) strip(wall, ...plinth, 'granite')
    strip(wall, 3.58, 0.13, 'ivory')
    const row = { interval: i % 2 === 0 ? 4.0 : 2.93, width: 1.55, height: 1.49, style: { glass: 'glassDark', frame: 'darkFrame', panes: 2 } } as const
    windows(wall, { ...row, levels: [1.95], openings: opening })
    windows(wall, { ...row, levels: [5.05, 8.20, 11.39] })
  }
  canopy(zhipu[1], 0.35, 4.24, 2.55, 3.05, 'copper', 'copper', 0.8)
  steps(zhipu[1], 0.35, 5.12, 2.45, 3)
  parapet(zhipu, 13.55, 'salmonBrick', 'charcoal')
  roofStep([[543, 53], [560, 52], [562, 68], [544, 70]], 14.05, 13.56, 'grayRoof', 'cement', 'zhipu')

  const staffRing = openRing(footprint(680030074))
  const staff = block('staff', staffRing, 14.9, { wall: 'staffBrick', roof: 'grayRoof' })
  for (const wall of staff) {
    if (wall.length > 5) {
      for (const y of [1.53, 4.13, 6.78, 9.44, 12.09]) strip(wall, y + 0.07, 1.43, 'grayPanel', 0.02, 0.98, 0.17)
      windows(wall, { interval: 3.8, levels: [1.55, 4.15, 6.80, 9.46, 12.11], width: 2.6, height: 1.11, offset: 0.08, style: { glass: 'glassDark', panes: 3, frame: 'whiteFrame' } })
      if (wall === staff[6] || wall === staff[4]) {
        const bays = Math.round(wall.length * 0.92 / 3.8)
        for (let j = 1; j < bays; j++) {
          const u = 0.04 + 0.92 * j / bays
          onWall(wall, u, 7.2, 0.13, 14, 0.18, 'ivory', 0.18)
          for (const [i, y] of [3.04, 5.69, 8.35, 11].entries()) {
            if ((j * 7 + i * 3) % 5 > 1) continue
            const at = u - 0.71 / wall.length
            onWall(wall, at, y, 0.88, 0.55, 0.39, 'ivory', 0.23)
            for (let s = -2; s <= 2; s++) onWall(wall, at, y + s * 0.075, 0.66, 0.045, 0.05, 'steelLouver', 0.42)
          }
        }
      }
    }
    strip(wall, 14.76, 0.26, 'ivory', 0, 1, 0.47)
  }
  const [w0, w1, w2, w3, w4, w5, w6, w7] = staffRing
  model.hipRoof([w1, w2, w3, w0], 14.91, 1.86, 'staff')
  model.hipRoof([w7, w6, w5, w4], 14.91, 1.97, 'staff')
  for (const [index, point] of ([[188, 764], [236, 761], [290, 758], [329, 755]] as Point[]).entries()) {
    model.boxAt(point, 16.83, 0.77, 0.65, 0.76, index % 2 ? 'anodized' : 'cement', 0.053)
  }

  // The eastern theater adjoins 博学楼. 学术报告厅 sits across an outdoor gap to its north.
  const [a, b, c, d, e, f, g, h, i, j] = footprint(665144997)
  const pNorth = mix(h, g, (123 - h[1]) / (g[1] - h[1]))
  const pSouth = mix(h, g, (230 - h[1]) / (g[1] - h[1]))
  const bx = [a, j, pNorth, pSouth, c, b]
  const [zhipuNorthwest, , , zhipuNortheast] = zhipuRing
  const alignedNorthFace = ([x]: Point) =>
    mix(zhipuNorthwest, zhipuNortheast, (x - zhipuNorthwest[0]) / (zhipuNortheast[0] - zhipuNorthwest[0]))
  const hallWest = alignedNorthFace(i)
  const hallEast = alignedNorthFace(h)
  const lecture = [hallWest, hallEast, mix(hallEast, pNorth, 0.85), mix(hallWest, j, 0.85)]
  const theater = [c, pSouth, g, f, e, d]
  const boxue = block('boxue', bx, 21.32, { wall: 'studyBrick', roof: 'roofMembrane' })
  const westWall = boxue[5]
  const westEntrance = 0.45
  const westCanopyWidth = 6.36
  const westGap = (westCanopyWidth + 0.24) / (2 * westWall.length)
  const boxueFront = boxue[4]
  const entrance = 0.47
  const entries = { 0: 'boxueNorth', 1: 'boxueNorthWing', 2: 'boxueEast', 4: 'boxueSouth', 5: 'boxueWest' } as const
  const stair = { u: 0.258, width: 3.56 }
  for (const faceIndex of [0, 1, 2, 4, 5] as const) {
    const wall = boxue[faceIndex]
    const openings = doors(wall, entries[faceIndex], [0.72, 1.30])
    // The square side has a full-height curtain wall, built in Blender.
    if (schedule && wall === westWall) continue
    windows(wall, {
      interval: faceIndex === 5 ? 3.94 : 3.45, levels: [5.25, 8.36, 11.47, 14.58, 17.69, 19.88], width: 2.12, height: 1.73,
      style: { glass: 'glassReflect', frame: 'whiteFrame', panes: 2, transom: true, louvers: wall === boxueFront },
      openings: wall === boxueFront ? [stair] : [],
    })
    const low = { openings, interval: 4.08, levels: [2.37], width: 2.18, height: 1.81, style: { glass: 'glassDark', frame: 'darkFrame', panes: 2 } } satisfies Parameters<typeof windows>[1]
    if (faceIndex === 4) {
      windows(wall, { ...low, start: 0.02, end: 0.94, style: { ...low.style, louvers: true, frame: 'anodized' }, openings: [stair, ...openings] })
    } else if (faceIndex === 0) {
      windows(wall, { ...low, start: 0.04, end: 0.46 })
      windows(wall, { ...low, start: 0.64, end: 0.96 })
    } else if (wall === westWall) {
      windows(wall, { ...low, end: westEntrance - westGap })
      windows(wall, { ...low, start: westEntrance + westGap })
    } else {
      windows(wall, low)
    }
  }
  // Glazed stair bay and projecting horizontal shades on the garden elevation.
  onWall(boxueFront, stair.u, 10.71, stair.width + 0.5, 21.22, 0.75, 'anodized', 0.35)
  for (let floor = 0; floor < 7; floor++) {
    windowAt(boxueFront, stair.u, 1.89 + floor * 2.98, stair.width, 2.82, { glass: 'glassDark', frame: 'charcoal', panes: 3 }, 0.7)
  }
  canopy(boxueFront, 0.575, 2.66, 1.34, 2.85, 'ivory', 'ivory', 0.19)
  canopy(boxueFront, entrance, 7.41, 3.03, 3.71, 'copper', 'darkFrame')
  onWall(boxueFront, entrance, 4.06, 7.51, 0.073, 3.18, 'flashing', 1.58)
  for (let i = -5; i <= 5; i++) onWall(boxueFront, entrance + i * 0.58 / boxueFront.length, 3.7, 0.05, 0.092, 2.79, 'graphite', 1.62)
  steps(boxueFront, entrance, 8.65, 2.23, 4)
  onWall(boxueFront, entrance, 0.097, 7.3, 0.025, 1.62, 'terracotta', 3.0)

  // The 方正广场 entrance has a flat metal canopy stayed back to the two posts.
  const westCanopyDepth = 3.20
  const canopyUnderside = 3.42
  if (schedule) model.plaque(westWall, 0.224, 15.35, '博学楼', 1.79, '#635951', true, 1.075)
  onWall(westWall, westEntrance, 3.34, 5.68, 0.17, 0.33, 'graphite', 0.15)
  steps(westWall, westEntrance, 6.60, 2.12, 3)
  onWall(westWall, westEntrance, 0.104, 5.6, 0.023, 0.94, 'brickRed', 2.88)
  onWall(westWall, westEntrance, canopyUnderside + 0.13, westCanopyWidth, 0.26, westCanopyDepth, 'graphite', westCanopyDepth / 2)
  onWall(westWall, westEntrance, canopyUnderside + 0.283, westCanopyWidth, 0.05, westCanopyDepth, 'grayPanel', westCanopyDepth / 2)
  for (const side of [-1, 1]) {
    const u = westEntrance + side * (westCanopyWidth / 2 - 0.33) / westWall.length
    const postDepth = 0.88
    const postTop = 4.20
    onWall(westWall, u, (postTop + 0.57) / 2, 0.23, postTop - 0.57, 0.24, 'anodized', postDepth)
    onWall(westWall, u, 0.68, 0.39, 0.23, 0.42, 'polishedStone', postDepth)
    const post = atHeight(mix(westWall.start, westWall.end, u), postTop - 0.12).addScaledVector(westWall.outward, postDepth)
    const canopyEdge = atHeight(mix(westWall.start, westWall.end, u), canopyUnderside + 0.29).addScaledVector(westWall.outward, westCanopyDepth - 0.17)
    const direction = canopyEdge.clone().sub(post)
    const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, direction.length(), 6), finish('anodized'))
    stay.position.copy(post).lerp(canopyEdge, 0.5)
    stay.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    model.add(stay)
  }

  parapet(boxue, 21.32, 'cement', 'flashing')
  roofStep([[504, 154], [548, 151], [553, 238], [509, 240]], 21.9, 21.32, 'grayRoof', 'cement', 'boxue')
  roofStep([[561, 159], [648, 154], [651, 229], [566, 233]], 21.56, 21.32, 'grayRoof', 'cement', 'boxue')
  roofStep([[669, 146], [793, 140], [796, 219], [673, 225]], 21.53, 21.32, 'roofMembrane', 'cement', 'boxue')
  roofStep([[536, 169], [559, 168], [561, 192], [538, 194]], 23.02, 21.88, 'silverRoof', 'cement', 'boxue')

  const lectureWalls = block('hall', lecture, 17.3, { wall: 'salmonBrick', roof: 'greenMembrane' })
  parapet(lectureWalls, 17.3, 'cement', 'flashing')
  for (const wall of lectureWalls) {
    const plinth: [number, number] = [0.73, 1.28]
    const openings = wall === lectureWalls[3] ? doors(wall, 'hallWest', plinth)
      : wall === lectureWalls[2] ? doors(wall, 'hallSouth', plinth) : []
    if (!openings.length) strip(wall, ...plinth, 'granite')
    windows(wall, { openings, interval: 5.12, levels: [3.65], width: 1.84, height: 1.46, style: { glass: 'glassDark', frame: 'whiteFrame', panes: 2 } })
    windows(wall, { interval: 5.12, levels: [7.54, 11.43, 14.7], width: 1.84, height: 1.46, style: { glass: 'glassDark', frame: 'whiteFrame', panes: 2 } })
  }
  const theaterWalls = block('auditorium', theater, 13.6, { wall: 'studyBrick', roof: 'gardenConcrete' })
  for (const faceIndex of [1, 2, 3, 4, 5]) {
    const wall = theaterWalls[faceIndex]
    const plinth: [number, number] = [0.74, 1.37]
    const openings = faceIndex === 1 ? doors(wall, 'auditoriumEast', plinth)
      : faceIndex === 5 ? doors(wall, 'auditoriumWest', plinth) : []
    if (!openings.length) strip(wall, ...plinth, 'granite')
    const row = { interval: 4.23, width: 2.28, height: 1.8, style: { glass: 'glassBlue', panes: 3, frame: 'whiteFrame' } } as const
    windows(wall, { ...row, openings, levels: [3.03] })
    windows(wall, { ...row, levels: [7, 10.87] })
  }
  parapet(theaterWalls, 13.6, 'lightPanel', 'flashing')
  const terrace: Point = [887, 293]
  const terraceArc = (radius: number): Point[] => Array.from({ length: 33 }, (_, step) => {
    const theta = 1.62 + step / 32 * 2.9
    return [terrace[0] + radius * Math.cos(theta), terrace[1] + radius * Math.sin(theta)]
  })
  for (let tier = 0; tier < 4; tier++) {
    const arc = terraceArc(22 + 6.2 * tier)
    const outer = terraceArc(26.5 + 6.2 * tier).reverse()
    roofStep([...arc, ...outer], 13.75 + tier * 0.18, 13.61, 'cement', tier % 2 === 0 ? 'foliageRoof' : 'granite')
  }
  group.add(surface([[846, 332], [864, 319], [885, 335], [874, 348]], 13.617, finish('foliageRoof')))
  group.add(surface([[880, 356], [895, 344], [908, 357], [895, 369]], 13.618, finish('foliageRoof')))

  // The west side faces the track. Only the garden side has a full row of tall windows.
  const gymRing = openRing(footprint(665145000))
  const gym = block('gym', gymRing, 12.97, { wall: 'diningBrick', roof: 'silverRoof' })
  for (const wall of gym) {
    if (wall === gym[2]) doors(wall, 'gymEast', [0.81, 1.46])
    else if (wall === gym[3]) doors(wall, 'gymNorth', [0.81, 1.46])
    else strip(wall, 0.81, 1.46, 'granite')
    if (wall !== gym[0]) strip(wall, 8.35, 0.23, 'ivory', 0, 1, 0.17)
    strip(wall, 12.79, 0.28, 'flashing', 0, 1, 0.4)
  }
  addGymStage(model, gym[0])
  {
    const side = gym[2]
    const stairBay = { u: 0.906, width: 7.4 }
    windows(side, { openings: [stairBay], interval: 5.41, levels: [6.54], width: 1.92, height: 7.7, style: { frame: 'anodized', glass: 'glassBlue', panes: 2 } })
    const count = Math.round(side.length * 0.92 / 5.41)
    for (let j = 0; j < count; j++) {
      const u = 0.04 + (j + 0.5) / count * 0.92
      if (Math.abs(u - stairBay.u) * side.length < stairBay.width / 2 + 1.09) continue
      for (let row = 1; row < 5; row++) onWall(side, u, 2.69 + row * 1.54, 1.93, 0.061, 0.08, 'anodized', 0.205)
      for (const dx of [-1.08, 1.08]) onWall(side, u + dx / side.length, 6.54, 0.13, 8.05, 0.36, 'brickRed', 0.12)
    }
  }
  for (const face of [gym[1], gym[3]]) {
    windows(face, { interval: 3.65, levels: [10.92], width: 3.02, height: 2.06, style: { glass: 'glassBlue', frame: 'anodized', panes: 3 } })
    windows(face, { interval: 4.65, levels: [4.52], width: 1.75, height: 1.24, style: { glass: 'glassDark', frame: 'darkFrame', panes: 2 } })
  }
  canopy(gym[3], 0.44, 6.45, 2.32, 3.83, 'copper', 'brickRed', 0.29)
  steps(gym[3], 0.44, 7.31, 2.29, 3)
  addGymRoof(gymRing, model)

  const innovationRing = southeastFootprints.innovation
  const innovation = block('innovation', innovationRing, 13.8, { wall: 'diningBrick', roof: 'greenMembrane' })
  for (const wall of innovation) {
    const openings = wall === innovation[3] ? doors(wall, 'innovation', [0.67, 1.18]) : []
    if (!openings.length) strip(wall, 0.67, 1.18, 'granite')
    strip(wall, 5.90, 0.12, 'ivory')
    strip(wall, 9.53, 0.13, 'ivory')
    const row = { interval: 3.46, width: 2.33, height: 1.24, style: { glass: 'glassDark', frame: 'darkFrame', panes: 2 } } as const
    windows(wall, { ...row, openings, levels: [3.31] })
    windows(wall, { ...row, levels: [7.62] })
    windows(wall, { interval: 2.93, levels: [11.72], width: 2.62, height: 1.68, style: { glass: 'glassBlue', frame: 'anodized', panes: 2 } })
  }
  parapet(innovation, 13.8, 'cement', 'flashing')
  const [innovationNW, innovationSW, innovationSE, innovationNE] = innovationRing
  const innovationRoof = (u: number, v: number): Point =>
    mix(mix(innovationNW, innovationNE, u), mix(innovationSW, innovationSE, u), v)
  const roofBand = (from: number, to: number): Point[] => [
    innovationRoof(from, 0.09), innovationRoof(to, 0.09),
    innovationRoof(to, 0.91), innovationRoof(from, 0.91),
  ]
  roofStep(roofBand(0.025, 0.314), 14.72, 13.81, 'metalDeck', 'anodized', 'innovation')
  roofStep(roofBand(0.355, 0.967), 13.85, 13.8, 'foliageRoof', 'cement', 'innovation')
  for (let u = 0.056; u < 0.314; u += 0.047) {
    group.add(ribbon([innovationRoof(u, 0.125), innovationRoof(u, 0.875)], 0.065, 14.755, finish('flashing')))
  }

  const science = block('science', southeastFootprints.science, 19.86, { wall: 'scienceBrick', roof: 'greenMembrane' })
  for (const faceIndex of [0, 1, 2, 5, 6, 8, 9]) {
    const wall = science[faceIndex]
    const plinth: [number, number] = [0.77, 1.42]
    const openings = faceIndex === 0 ? doors(wall, 'scienceNorth', plinth)
      : faceIndex === 5 ? doors(wall, 'scienceEast', plinth) : []
    if (!openings.length) strip(wall, ...plinth, 'granite')
    for (const y of [4.53, 7.38, 10.24, 13.10, 15.96, 18.83]) strip(wall, y, 0.13, 'flashing', 0, 1, 0.22)
    const row = { interval: 3.32, width: 2.52, height: 1.28, style: { glass: 'glassBlue', frame: 'whiteFrame', panes: 3 } } as const
    windows(wall, { ...row, levels: [2.7], openings })
    windows(wall, { ...row, levels: [5.91, 8.78, 11.64, 14.5, 17.37] })
  }
  canopy(science[0], 0.72, 6.07, 2.04, 3.23, 'metalDeck', 'anodized', 0.3)
  steps(science[0], 0.72, 6.74, 1.97, 3)
  parapet(science, 19.86, 'cement', 'flashing')
  roofStep([[734, 534], [774, 533], [794, 517], [804, 570], [737, 577]], 20.63, 19.87, 'grayRoof', 'cement', 'science')
  roofStep([[814, 513], [883, 504], [886, 548], [820, 553]], 21.38, 19.87, 'silverRoof', 'lightPanel', 'science')
  for (const [point, rotation] of ([[[893, 549], 0.06], [[925, 562], 0.04], [[834, 586], 0.04]] as [Point, number][])) {
    model.boxAt(point, 20.24, 1.12, 0.72, 0.68, 'flashing', rotation)
  }
  addObservatory(model)

  const artsRing = southeastFootprints.art
  const art = block('art', artsRing, 15.62, { wall: 'lightPanel', roof: 'foliageRoof' })
  roofStep(inset(artsRing, 0.995), 15.91, 15.62, 'lightPanel', 'ivory', 'art')
  roofStep(inset(artsRing, 0.91), 15.947, 15.91, 'foliageRoof', 'foliageRoof', 'art')
  model.plaque(art[0], 0.17, 12.8, '艺术宫', 1.22, '#228768', true)
  const artGallery: Point[] = [[824, 453], [850, 453], [854, 487], [827, 491]]
  roofStep(artGallery, 7.45, 0.08, 'metalDeck', 'lightPanel', 'art')
  for (const face of wallFaces(artGallery).filter((_, i) => i !== 1)) {
    windowAt(face, 0.52, 5.09, face.length * 0.84, 3.26, { glass: 'glassReflect', frame: 'anodized', panes: Math.round(face.length / 1.09) }, 0.12)
    const entry = face.start === artGallery[3]
    const openings = entry ? doors(face, 'gallery') : []
    windows(face, { openings, interval: 3.18, levels: [1.93], width: 2.48, height: 2.43, style: { glass: 'glassDark', frame: 'anodized', panes: 2 } })
    strip(face, 3.18, 0.44, 'ivory', 0, 1, 0.42, 0.17)
    for (const u of entry ? [0.08, 0.16, 0.24, 0.80, 0.88, 0.96] : [0.11, 0.31, 0.51, 0.71, 0.91]) {
      onWall(face, u, 4.02, 0.19, 7.94, 0.38, 'anodized', 0.33)
    }
  }

  exteriorStairs(model, gym[2], art[0])

  model.section('garden-veranda')
  const [longSW, longNE, longEast, longWest] = longPavilionRing
  const alongRoof = Math.atan2(longSW[1] - longNE[1], longNE[0] - longSW[0])
  const length = distance(longSW, longNE)
  roofStep(longPavilionRing, 0.25, 0.15, 'gardenConcrete', 'granite', 'garden-veranda')
  for (const along of [0.1, 0.37, 0.63, 0.9]) {
    for (const across of [0.16, 0.84]) {
      const point = mix(mix(longSW, longNE, along), mix(longWest, longEast, along), across)
      model.boxAt(point, 1.47, 0.2, 2.44, 0.2, 'copper', alongRoof)
      model.boxAt(point, 0.38, 0.33, 0.25, 0.33, 'granite', alongRoof)
      model.boxAt(point, 2.47, 0.39, 0.23, 0.32, 'copper', alongRoof)
    }
  }
  const midNW = mix(longSW, longNE, 0.5)
  const midSE = mix(longWest, longEast, 0.5)
  for (const across of [0.16, 0.84]) {
    const at = mix(midNW, midSE, across)
    model.boxAt(at, 2.57, length * 0.97, 0.19, 0.2, 'brickRed', alongRoof)
    model.boxAt(at, 0.67, length * 0.83, 0.11, 0.39, 'copper', alongRoof)
  }
  for (let i = 0; i < 17; i++) {
    const at = mix(mix(longSW, longWest, 0.5), mix(longNE, longEast, 0.5), (i + 0.5) / 17)
    model.boxAt(at, 2.64, 0.095, 0.13, 2.72, 'brickRed', alongRoof)
  }
  model.boxAt(mix(midNW, midSE, 0.5), 3.36, length - 2.36, 0.105, 0.17, 'charcoal', alongRoof)
  roofStep(longPavilionRing, 2.76, 2.67, 'grayRoof', 'charcoal', 'garden-veranda')
  model.hipRoof(longPavilionRing, 2.76, 0.59, 'garden-veranda')
  highlight('garden-veranda', longPavilionRing, 0.29)

  model.section('gate')
  addSchoolGate(model, !!schedule)
  model.section('fence')
  const distantFence = addCampusFence(model)
  distantFence.name = 'fence'
  const closeDetails = model.finishBoxes()
  group.add(distantFence)
  return (pixelsPerMetre: number) => {
    // Below half a pixel, individual bars and glazing beads just shimmer.
    closeDetails.visible = pixelsPerMetre >= 7
    distantFence.visible = !closeDetails.visible
  }
}

type Model = ReturnType<typeof createBuildings>

// School sports photograph and field panorama: paired end lights, eight
// square windows above a sheltered dais, and a shallow lunette behind it.
function addGymStage(model: Model, wall: ReturnType<typeof wallFaces>[number]) {
  const { onWall, strip, windowAt, roofStep } = model
  const point = (u: number, depth: number): Point => {
    const [x, z] = mix(wall.start, wall.end, u)
    return [x + wall.outward.x * depth / distanceToWorld(1), z + wall.outward.z * depth / distanceToWorld(1)]
  }
  const depth = 3.48
  const soffit = 4.46
  const footprintAt = (from: number, to: number, out: number) =>
    [point(from, out), point(to, out), point(to, -0.03), point(from, -0.03)]
  const front = footprintAt(0.135, 0.865, depth)
  roofStep(front, 9.61, soffit, 'grayRoof', 'diningBrick', 'gym')
  const faces = wallFaces(front)
  for (const side of [faces[0], faces[1], faces[3]]) {
    strip(side, 9.56, 0.2, 'gardenConcrete', 0, 1, 0.28)
    strip(side, 9.31, 0.085, 'gardenConcrete')
    if (side !== faces[0]) strip(side, 7.16, 0.16, 'gardenConcrete')
    strip(side, 5.49, 0.13, 'gardenConcrete')
  }
  // The pale courses turn down in groups of three beneath the eight windows.
  for (let i = 0; i < 8; i++) {
    const u = (i + 0.5) / 8
    windowAt(faces[0], u, 7.42, 1.94, 1.93, { frame: 'gardenConcrete', glass: 'glassDark', panes: 1 })
    const half = 1.04 / faces[0].length
    strip(faces[0], 7.16, 0.17, 'gardenConcrete', i / 8, u - half)
    strip(faces[0], 7.16, 0.17, 'gardenConcrete', u + half, (i + 1) / 8)
    for (let j = -4; j <= 4; j++) {
      onWall(faces[0], u + j * 0.194 / faces[0].length, 7.42, 0.031, 1.93, 0.038, 'steelLouver', 0.22, true)
    }
    for (const y of [7.09, 7.91]) onWall(faces[0], u, y, 1.96, 0.05, 0.045, 'darkFrame', 0.219, true)
    for (const d of [-0.017, 0, 0.017]) onWall(faces[0], u + d, 4.95, 0.15, 0.98, 0.085, 'gardenConcrete')
  }
  for (const u of [0.073, 0.927]) {
    strip(wall, 7.16, 0.16, 'gardenConcrete', u - 0.062, u + 0.062, 0.08, 0.035)
    for (const du of [-0.029, 0.029]) {
      windowAt(wall, u + du, 6.62, 0.93, 9.44, { frame: 'brickRed', glass: 'glassDark', panes: 1 })
      for (let i = 0; i < 6; i++) onWall(wall, u + du, 3.16 + i * 1.35, 0.95, 0.062, 0.065, 'charcoal', 0.23, true)
    }
    onWall(wall, u, 10.92, 1.87, 1.86, 0.16, 'gardenConcrete')
    onWall(wall, u, 10.92, 1.53, 1.52, 0.08, 'terracotta', 0.165)
  }
  // 2019 full elevation and the 2021/23 award photos show continuous
  // granite seating behind a narrower raised dais, not a full-width stair.
  const left = 0.165, right = 1 - left
  const dais = 0.352
  for (const u of [0.135, right]) {
    roofStep(footprintAt(u, u + 0.03, depth - 0.08), soffit, 0.078, 'granite', 'diningBrick', 'gym')
  }
  const rise = 0.385
  for (let i = 0; i < 5; i++) {
    const top = 0.12 + (i + 1) * rise
    const run = depth - 0.58 * i
    const ranges = i < 2 ? [[left, dais - 0.02], [1 - dais + 0.02, right]] : [[left, right]]
    for (const [from, to] of ranges) {
      strip(wall, top - rise / 2, rise, 'granite', from, to, run, run / 2)
      strip(wall, top - 0.032, 0.064, 'cement', from, to, 0.085, run)
    }
  }
  const lip = depth + 0.24
  const level = 1.02
  roofStep(footprintAt(dais, 1 - dais, lip), level, 0.08, 'redGranite', 'redGranite', 'gym')
  strip(wall, level, 0.045, 'copper', dais, 1 - dais, 2.05, lip - 1)
  for (let i = 1; i < 20; i++) {
    onWall(wall, dais + i / 20 * (1 - 2 * dais), 0.55, 0.015, 0.89, 0.01, 'cement', lip, true)
  }
  // Half-height access steps cut into the wider seating at each end of the dais.
  for (const u of [dais - 0.01, 1 - dais + 0.01]) {
    for (let i = 0; i < 4; i++) {
      const span = 1.48 - i * 0.33
      onWall(wall, u, 0.23 + i * 0.223, wall.length * 0.02, 0.224, span, 'granite', lip - span / 2)
      onWall(wall, u, 0.333 + i * 0.223, wall.length * 0.02, 0.031, span, 'terracotta', lip - span / 2 + 0.02, true)
    }
  }
  strip(wall, soffit - 0.045, 0.09, 'graphite', left, right, depth, depth / 2)
  const bay = (right - left) / 8
  for (let i = 0; i < 8; i++) {
    const u = left + (i + 0.5) * bay
    const end = i === 0 || i === 7
    const y = end ? 3.15 : 3.58
    const h = end ? 2.04 : 1.09
    const w = bay * wall.length * 0.76
    windowAt(wall, u, y, w, h, { frame: 'brickRed', glass: 'glassDark', panes: 3, transom: end })
    for (let j = -7; j <= 7; j++) {
      onWall(wall, u + j * w / (16 * wall.length), y, 0.029, h, 0.035, 'anodized', 0.25, true)
    }
    onWall(wall, u, y - h / 2 + 0.1, w, 0.046, 0.048, 'anodized', 0.25, true)
    onWall(wall, u, soffit - 0.12, 0.27, 0.055, 1.31, 'whiteEnamel', 1.85, true)
    if (i % 2) onWall(wall, u - bay / 2, soffit - 0.23, 0.43, 0.29, depth - 0.27, 'cement', depth / 2)
  }
  for (const u of [0.24, 0.33, 0.67, 0.76]) {
    onWall(wall, u, 9.98, 1.24, 0.75, 0.63, 'metalDeck', 1.54)
    onWall(wall, u, 9.98, 0.93, 0.48, 0.05, 'steelLouver', 1.88, true)
  }
  const arch = new THREE.Shape()
  arch.moveTo(-7.45, 0)
  arch.quadraticCurveTo(0, 3.65, 7.45, 0)
  arch.closePath()
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(arch, 28), model.finish('glassDark'))
  glass.rotation.y = Math.atan2(wall.outward.x, wall.outward.z)
  glass.position.copy(atHeight(point(0.5, 0.07), 9.61))
  model.add(glass, 'gym')
  for (let i = -6; i <= 6; i++) {
    const h = 1.82 * (1 - (i / 7) ** 2)
    onWall(wall, 0.5 + i * 1.06 / wall.length, 9.61 + h / 2, 0.074, h, 0.07, 'charcoal', 0.12)
  }
}

function addCampusFence(model: Model) {
  const panels: THREE.Vector3[] = []
  function pier(point: Point): void {
    model.boxAt(point, 1.0, 0.35, 1.87, 0.35, 'granite')
    model.boxAt(point, 1.97, 0.44, 0.10, 0.44, 'cement')
  }

  for (let index = 1; index < campusFence.length; index++) {
    const start = campusFence[index - 1]
    const end = campusFence[index]
    const length = distance(start, end)
    const yaw = Math.atan2(start[1] - end[1], end[0] - start[0])
    const middle = mix(start, end, 0.5)
    const bottom = atHeight(start, 0.61)
    const top = atHeight(end, 1.79)
    panels.push(bottom, atHeight(end, 0.61), top, bottom, top, atHeight(start, 1.79))
    model.boxAt(middle, 0.23, length, 0.41, 0.36, 'granite', yaw)
    model.boxAt(middle, 0.435, length, 0.10, 0.43, 'cement', yaw)
    for (const height of [0.61, 1.79]) {
      model.boxAt(middle, height, length, 0.085, 0.09, 'charcoal', yaw)
    }

    const bays = Math.ceil(length / 4.4)
    const barsPerBay = Math.ceil(length / bays / 0.24)
    for (let bay = 0; bay < bays; bay++) {
      pier(mix(start, end, bay / bays))
      for (let bar = 1; bar < barsPerBay; bar++) {
        const point = mix(start, end, (bay + bar / barsPerBay) / bays)
        model.boxAt(point, 1.20, 0.054, 1.25, 0.054, 'charcoal', yaw, true)
      }
    }
  }
  pier(campusFence[campusFence.length - 1])
  return new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(panels),
    new THREE.MeshBasicMaterial({ color: '#444e54', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }))
}

function addSchoolGate(model: Model, foldingGate: boolean): void {
  const point = (east: number, south: number): Point => [54 + east + south * 0.06, 153 + south - east * 0.06]
  const base = (west: number, north: number, east: number, south: number) => [
    point(west, north), point(east, north), point(east, south), point(west, south),
  ]
  const stone = (west: number, north: number, east: number, south: number, height: number) => {
    model.roofStep(base(west, north, east, south), height, 0.09, 'polishedStone', 'polishedStone', 'gate')
  }

  // The gold inscription is on the long stone wall south of the open approach.
  const sign = base(2, 28, 7, 71)
  model.roofStep(sign, 2.74, 0.09, 'polishedStone', 'polishedStone', 'gate')
  const streetWall = wallFaces(sign)[3]
  model.plaque(streetWall, 0.53, 1.72, '北京师大二附中', 7.22, '#e4bd65')
  model.plaque(streetWall, 0.26, 0.88, '启功书', 1.67, '#e4bd65')
  model.onWall(streetWall, 0.146, 0.88, 0.19, 0.23, 0.024, 'brickRed', 0.034)

  stone(0, -23, 9, -17, 2.78)
  stone(0, 13, 9, 19, 3.0)
  stone(1, 26, 8, 30, 2.81)
  stone(3, -32, 17, -22, 2.35)
  stone(3.7, -28, 18.5, -23, 2.42)
  stone(16, -29, 20, -21, 2.42)

  const booth = base(10, -21, 18, -12)
  model.roofStep(booth, 2.24, 0.097, 'metalDeck', 'anodized', 'gate')
  for (const face of wallFaces(booth).slice(1)) {
    model.windowAt(face, 0.5, 1.48, face.length - 0.28, 1.16, { glass: 'glassReflect', frame: 'charcoal', panes: 2 })
    model.strip(face, 0.3, 0.18, 'graphite')
  }
  model.roofStep(inset(booth, 1.14), 2.4, 2.22, 'silverRoof', 'anodized', 'gate')
  model.strip(streetWall, 0.18, 0.14, 'graphite', 0, 1, 0.05, 0.015)

  function railing(face: ReturnType<typeof wallFaces>[number], sill: number, crown: number, color: 'charcoal' | 'anodized', interval: number): void {
    for (const y of [sill, crown]) model.strip(face, y, 0.064, color, 0, 1, 0.086)
    const count = Math.ceil(face.length / interval)
    for (let i = 0; i <= count; i++) {
      const thick = i % 8 === 0 || i === count
      const width = thick ? 0.134 : 0.057
      model.onWall(face, i / count, (crown + sill) / 2, width, crown - sill + 0.063, width, color)
    }
  }
  const sideRail = wallFaces(base(1.2, 18.75, 3, 28))[3]
  railing(sideRail, 0.27, 1.83, 'charcoal', 0.14)
  if (!foldingGate) {
    const gateRail = wallFaces(base(1, -17, 2.45, 13))[3]
    railing(gateRail, 0.24, 1.79, 'charcoal', 0.19)
    for (const u of [0.02, 0.5, 0.98]) {
      model.onWall(gateRail, u, 1.02, 0.18, 1.86, 0.19, 'soot', 0.075)
      model.onWall(gateRail, u, 1.98, 0.24, 0.073, 0.24, 'graphite', 0.075)
    }
    for (const y of [0.43, 1.61]) model.strip(gateRail, y, 0.065, 'charcoal', 0, 1, 0.093, 0.085)
  }

  // Continue the pale fence visible beyond the stone sign, including its return to the dorm.
  const fenceBase = base(2.75, 70.2, 5.25, 127.7)
  const returnBase = base(3.5, 126, 41.5, 128.25)
  model.roofStep(fenceBase, 0.4, 0.085, 'cement', 'granite', 'gate')
  model.roofStep(returnBase, 0.4, 0.085, 'cement', 'granite', 'gate')
  railing(wallFaces(fenceBase)[3], 0.42, 1.91, 'anodized', 0.17)
  railing(wallFaces(returnBase)[2], 0.42, 1.91, 'anodized', 0.17)
  stone(2.75, 123.5, 6.8, 128.6, 1.94)
}

function addGymRoof(ring: Point[], model: Model): void {
  const [nw, sw, se, ne] = inset(ring, 1.012)
  const positions: number[] = []
  const indices: number[] = []
  const roofY = (u: number) => 13.2 + (1 - (2 * u - 1) ** 2) * 1.69
  for (let section = 0; section <= 32; section++) {
    const u = section / 32
    const height = roofY(u)
    positions.push(...atHeight(mix(nw, ne, u), height).toArray(), ...atHeight(mix(sw, se, u), height).toArray())
    if (section !== 32) {
      const v = section * 2
      indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3)
    }
  }
  const hull = new THREE.BufferGeometry()
  hull.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  hull.setIndex(indices)
  hull.computeVertexNormals()
  model.add(new THREE.Mesh(hull, model.finish('silverRoof')), 'gym')

  for (const [start, end] of [[nw, ne], [sw, se]]) {
    const wall: number[] = []
    for (let i = 0; i < 32; i++) {
      const ua = i / 32
      const ub = (i + 1) / 32
      const a = mix(start, end, ua)
      const b = mix(start, end, ub)
      const a0 = atHeight(a, 12.94)
      const b0 = atHeight(b, 12.94)
      const a1 = atHeight(a, roofY(ua))
      const b1 = atHeight(b, roofY(ub))
      wall.push(...a0.toArray(), ...b0.toArray(), ...a1.toArray(), ...a1.toArray(), ...b0.toArray(), ...b1.toArray())
    }
    const closure = new THREE.BufferGeometry()
    closure.setAttribute('position', new THREE.Float32BufferAttribute(wall, 3))
    closure.computeVertexNormals()
    model.add(new THREE.Mesh(closure, model.finish('flashing')), 'gym')
  }
  const seams: THREE.Vector3[] = []
  for (let i = 1; i <= 17; i++) {
    const u = i / 18
    const y = roofY(u) + 0.023
    seams.push(atHeight(mix(nw, ne, u), y), atHeight(mix(sw, se, u), y))
  }
  const seamGeometry = new THREE.BufferGeometry().setFromPoints(seams)
  const seamMaterial = new THREE.LineBasicMaterial({ color: '#8e9a9b', transparent: true, opacity: 0.31 })
  model.add(new THREE.LineSegments(seamGeometry, seamMaterial))
}

function addObservatory(model: Model): void {
  const point = observatoryPosition
  const center = atHeight(point, 21.74)
  const cylinder = (top: number, bottom: number, depth: number, y: number, finish: 'silverRoof' | 'charcoal' | 'flashing') => {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, depth, 36), model.finish(finish))
    shell.position.copy(atHeight(point, y))
    model.add(shell, 'observatory')
  }
  cylinder(3.87, 3.94, 0.94, 21.11, 'silverRoof')
  cylinder(3.98, 3.98, 0.19, 21.67, 'flashing')
  cylinder(3.65, 3.65, 0.16, 21.79, 'charcoal')
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.59, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), model.finish('whiteEnamel'))
  dome.position.copy(center)
  model.add(dome, 'observatory')

  // The shutter travels on two parallel rails, not meridians meeting at the pole.
  const shutter = details()
  const rotation = -0.4
  for (const z of [-0.54, 0.54]) {
    const radius = Math.sqrt(3.59 ** 2 - z ** 2) + 0.05
    const rail = new THREE.TorusGeometry(radius, 0.062, 6, 48, Math.PI)
    shutter.part(rail.translate(0, 0, z).rotateY(rotation), '#7c898c')
  }
  const cover = new THREE.CylinderGeometry(3.63, 3.63, 1.05, 48, 1, true, -Math.PI / 2, Math.PI)
  shutter.part(cover.rotateX(-Math.PI / 2).rotateY(rotation), '#c9d1d2')
  const housing = shutter.mesh()
  housing.position.copy(center)
  model.add(housing, 'observatory')
}
