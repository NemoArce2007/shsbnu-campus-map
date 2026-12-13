import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'
import { barkMaterial, branchMesh } from './bark'
import { atHeight } from './geometry'
import type { Point } from '../data/campus'

// Build the opacity and colour together. Each quadrant is a different forked
// twig. The same cut-outs are used for the sunlight and the lake reflection.
function twigAtlas() {
  const random = seeded(2802)
  return canvasTexture((ctx, size) => {
    const side = size / 2
    for (let tile = 0; tile < 4; tile++) {
      ctx.save()
      ctx.translate((tile % 2 + .5) * side, (Math.floor(tile / 2) + .965) * side)
      ctx.scale(side, side)
      const lean = (random() - .5) * .22
      const shoots = [13, 18, 14, 16][tile]
      const aspect = [.40,.28,.51,.35][tile]
      for (let i = 0; i < shoots; i++) {
        const sign = i % 2 ? 1 : -1
        const start = i * .71 / shoots
        const width = sign * (.18 + random() * .201) * (1 - .62 * start)
        const length = (.49 + random() * .39) * (1 - start)
        const path = (u: number) => {
          const h = start + length * u
          return [width * u * (1.36 - .36 * u) + lean * h, -h] as const
        }
        ctx.lineWidth = .0034
        ctx.strokeStyle = '#a09682eb'
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(...path(0))
        ctx.quadraticCurveTo(...path(.7), ...path(1))
        ctx.stroke()
        const light = .77 + random() * .26
        for (let j = 1; j <= 22; j++) {
          const u = (j + random()) / 23
          ctx.save()
          ctx.translate(...path(u))
          ctx.rotate(sign * .38 + (j % 2 ? .89 : -.89) + (random() - .5) * .98)
          const r = (.038 + random() * .052) * (1 - .27 * start)
          const w = r * (aspect + .105 * random())
          const c = Math.round((134 + 77 * random() + 47 * u) * light)
          const warm = Math.round(random()*29)
          ctx.fillStyle = 'rgb(' + [c + warm - 11, c, c + 8 - warm] + ')'
          ctx.beginPath()
          ctx.moveTo(0, 0)
          // A lighter half leaf follows the central vein.
          ctx.quadraticCurveTo(w, -r * .56, -.005, -r)
          ctx.quadraticCurveTo(-w, -r * .48, 0, 0)
          ctx.fill()
          ctx.fillStyle = j % 3 ? '#16223638' : '#fffabe39'
          ctx.beginPath()
          ctx.moveTo(0,0)
          ctx.quadraticCurveTo(-w, -r * .48, -.005, -r)
          ctx.fill()
          ctx.restore()
        }
      }
      ctx.restore()
    }
  }, undefined, 1024)
}

const up = new THREE.Vector3(0, 1, 0)
const offset = (a: number, r: number, h: number) => new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r)

// A fan grows away from the end of a branch along local +Y. Folding the two
// halves keeps the crown readable from the top as well as from below.
function sprayGeometry() {
  const random = seeded(8953)
  const xyz: number[] = [], uv: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
  // Put alternating sprays first so a shorter draw range still covers
  // every side of the crown, including the lower silhouette.
  for (const i of [0, 2, 4, 6, 8, 10, 12, 14, 1, 7, 13, 15, 3, 5, 9, 11]) {
    const a = i * 2.4 + .61 * random()
    const tilt = (i + .4) / 16 * 2.36 + .15*random()
    const root = offset(a, random() * .24, random() * .26 - .11)
    const tip = offset(a, Math.sin(tilt), Math.cos(tilt)).multiplyScalar(.76 + .51 * random())
    const side = offset(a + Math.PI / 2, .50 + .22 * random(), 0)
    const n = offset(a, -Math.cos(tilt), Math.sin(tilt))
    side.applyAxisAngle(tip.clone().normalize(), (random() - .5) * 1.52)
    const first = xyz.length / 3
    const hue = .75 + random() * .42
    for (const k of [-1, 0, 1]) {
      const fold = n.clone().multiplyScalar(k === 0 ? .11 : -.1)
      for (const end of [0, 1]) {
        const p = root.clone().addScaledVector(side, k).addScaledVector(tip, end).add(fold)
        const norm = p.clone().normalize().addScaledVector(n, .65).addScaledVector(up, .37).normalize()
        xyz.push(...p.toArray())
        normals.push(...norm.toArray())
        const sun = hue * (end ? 1.57 : .61)
        colors.push(sun * (end ? 1.1 : .87), sun, sun * (end ? .91 : 1.22))
        uv.push((i % 2 + .5 + k * .49) * .5, (Math.floor(i / 2) % 2 + .01 + end * .98) * .5)
      }
    }
    for (const j of [first, first + 2]) indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3)
  }
  const g = new THREE.BufferGeometry()
  for (const [name, values] of Object.entries({ position: xyz, normal: normals, color: colors, uv })) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(values, name === 'uv' ? 2 : 3))
  }
  g.setIndex(indices)
  return g
}

// Both planted areas share the same atlas and the same detail level.
export function foliage(cover: (p: THREE.Vector3, size: number) => void) {
  const geometry = sprayGeometry()
  const material = new THREE.MeshLambertMaterial({
    map: twigAtlas(), side: THREE.DoubleSide, vertexColors: true, alphaTest: .314, emissive: '#141811',
  })
  // The normals describe the crown volume. A leaf's back scatters some
  // sunlight through the blade while retaining real branch and building shadows.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_lambert_pars_fragment>',
      THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `
        float facing = dot(geometryNormal, directLight.direction);
        float scatter = pow(max(0.,dot(-geometryViewDir, directLight.direction)), 3.);
        float dotNL = .095 + .91*max(0., facing) + max(0.,-facing)*(.28+.39*scatter);
      `))
  }
  const bark = barkMaterial()
  function detail(pixelsPerMetre: number) {
    const sprays = pixelsPerMetre < 7 ? 8 : pixelsPerMetre < 15 ? 12 : 16
    const count = sprays * 12
    if (geometry.drawRange.count === count) return false
    geometry.setDrawRange(0, count)
    return true
  }
  return { geometry, material, detail, bark, cover }
}

export type Foliage = ReturnType<typeof foliage>

export function canopy(rise: (p: Point) => number, sprays: Foliage) {
  const branches = branchMesh(sprays.bark)
  const { limb } = branches
  // Cull distant clusters as a whole when the camera is under the canopy.
  const clusters = new Map<string, { matrix: THREE.Matrix4; tint: THREE.Color }[]>()
  const palette = ['#758248', '#909662', '#596f50', '#818e43', '#627142',
    '#878644', '#667946', '#be913e', '#a5512f', '#506449']
  const leaf = new THREE.Object3D()
  function fan(origin: THREE.Vector3, direction: THREE.Vector3, size: number, breadth: number,
    angle: number, color: THREE.Color, light: number) {
    sprays.cover(origin, size)
    leaf.position.copy(origin)
    leaf.quaternion.setFromUnitVectors(up, direction.normalize())
    leaf.rotateY(angle)
    leaf.scale.set(size * breadth, size, size * breadth * .86)
    leaf.updateMatrix()
    const cell = Math.floor(origin.x / 44) + ',' + Math.floor(origin.z / 44)
    const group = clusters.get(cell) ?? []
    group.push({ matrix: leaf.matrix.clone(), tint: color.clone().multiplyScalar(light) })
    clusters.set(cell, group)
  }
  function tree(point: Point, radius: number, height: number, tint: number, street = false) {
    const random = seeded(Math.floor(point[0] * 10139 + point[1] * 3461))
    const phase = random() * 6.283
    const slim = tint === 7 || radius < 1.63
    const spread = slim ? .69 : 1.02 + .17 * Math.sin(phase)
    const weeping = tint === 9 || tint === 5
    const color = new THREE.Color(palette[tint]).multiplyScalar(.84 + random() * .32)
    const base = atHeight(point, .08 + rise(point))
    const stem = .064 + radius * .047
    const lower = base.clone().addScaledVector(up, -.13)
    const trunk = base.clone().add(offset(phase, .067, 1.08))
    const fork = base.clone().add(offset(phase, .12 + .3 * random(), Math.max(1.64, height * (.27 + .12 * random()))))
    limb(lower, trunk, stem * 1.23, stem, true)
    limb(trunk, fork, stem, .83 * stem)
    const count = street ? 5 : slim ? 6 : 8
    // A bent leader with successively shorter, asymmetrical side boughs.
    const leader = base.clone().add(offset(phase + .58, radius * (.13 + random() * .27), height))
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1)
      const a = phase + i * 2.4 + .54 * random()
      const root = fork.clone().lerp(leader, u * .68)
      const exposure = .91 + .16*Math.sin(a+phase) + .07*Math.sin(3*a+1)
      const reach = radius * spread * exposure * (.59 + .54 * random()) * (1 - .64 * u ** 3)
      const elbow = root.clone().add(offset(a + .27, reach * .53, (.055 + .16 * random()) * height))
      const tip = root.clone().add(offset(a, reach * .95, height * (.14 + random() * .23) * (1 - .5 * u)))
      limb(root, elbow, stem * (.56 - u * .32), stem * .29)
      limb(elbow, tip, stem * .30, .025)
      if (!i) limb(fork, leader, stem * .67, .033)
      const width = Math.min(radius, height * .49)
      const forks = street ? 3 : 5
      for (let k = 0; k < forks; k++) {
        const side = k % 2 ? 1 : -1
        const split = (k + .5) / forks
        const start = elbow.clone().lerp(tip, split)
        const axis = offset(a + side * (.76 + random() * 1.14), .45 + random() * .76, random() * 1.41 - (weeping ? .54 : .21))
        const end = start.clone().addScaledVector(axis, width * (.19 + .21 * random()))
        limb(start, end, .029, .009)
        // A translucent perimeter and overlapping sprays deeper in the crown.
        const size = width * (street ? .69 : .31 + random() * .31)
        const sky = .74 + .39*u + .19*Math.cos(a-.93)
        fan(end, axis, size, weeping ? 1.19 : 1.02, a + k, color, sky + random() * .61)
        if (!street && k % 2 === 0) {
          fan(start, offset(a - side, .48, .9), size * .91, 1.04, k, color, .58 + .33 * u)
        }
      }
    }
    fan(leader, offset(phase, .28, 1), radius * .48, .86, phase, color, 1.34)
    if (!street && !slim) {
      // Short pendant twigs under a few spreading boughs break the skyline.
      for (let i = 0; i < 4; i++) {
        const a = phase + 1.72*i
        const end = fork.clone().add(offset(a, radius * (.58+.29*random()), random()*.19*height))
        const crook = fork.clone().lerp(end,.62).addScaledVector(up,.43)
        limb(fork,crook,stem*.36,.039)
        limb(crook,end,.042,.018)
        fan(end,offset(a,.73,weeping ? -.89 : -.19),radius*.36,1.08,a,color,.71)
      }
    }
  }
  function shrub(point: Point, width: number, height: number, tint: number) {
    const random = seeded(Math.round(point[0] * 4421 + point[1] * 1341))
    const p = atHeight(point, .11 + rise(point))
    const color = new THREE.Color(palette[tint])
    for (let i = 0; i < 7; i++) {
      const a = 2.4 * i + random()
      const root = p.clone().add(offset(a, width * random() * .55, height * .16))
      const size = height * (.51 + random() * .35)
      fan(root, offset(a, i % 3 ? .68 : .15, 1), size, .68 * width / size, a, color, .54 + .52 * random())
    }
  }
  function finish(group: THREE.Group) {
    if (!clusters.size) return
    group.add(branches.mesh())
    for (const instances of clusters.values()) {
      const leaves = new THREE.InstancedMesh(sprays.geometry, sprays.material, instances.length)
      instances.forEach(({matrix, tint}, i) => {
        leaves.setMatrixAt(i, matrix)
        leaves.setColorAt(i, tint)
      })
      leaves.name = '复叶与枝梢'
      leaves.castShadow = leaves.receiveShadow = true
      group.add(leaves)
    }
  }
  return { tree, shrub, finish }
}
