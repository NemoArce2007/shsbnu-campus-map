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
      ctx.beginPath()
      ctx.rect(-.5, -.965, 1, 1)
      ctx.clip()
      const lean = (random() - .5) * .21
      const shoots = [8, 11, 7, 9][tile]
      const aspect = [.47, .33, .53, .41][tile]
      const spine = (y: number) => lean * y + .018*Math.sin(5*y)
      ctx.strokeStyle = '#928774'
      ctx.lineWidth = .009
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(spine(.38), -.36, spine(.86), -.86)
      ctx.stroke()
      for (let i = 0; i < shoots; i++) {
        const sign = i % 2 ? 1 : -1
        const start = i * .73 / shoots
        const width = sign * (.18 + random() * .25) * (1 - .62 * start)
        const length = (.39 + random() * .38) * (1 - start)
        const path = (u: number) => {
          const h = start + length * u
          return [width * u * (1.23 - .23 * u) + spine(h), -h] as const
        }
        ctx.lineWidth = .0042
        ctx.beginPath()
        ctx.moveTo(...path(0))
        ctx.quadraticCurveTo(...path(.54), ...path(1))
        ctx.stroke()
        const light = .67 + random() * .38
        const leaves = 6 + Math.round(8*length)
        for (let j = 1; j <= leaves; j++) {
          const u = (j - .56*random()) / leaves
          ctx.save()
          ctx.translate(...path(u))
          ctx.rotate(Math.atan2(width, length) + (j % 2 ? 1 : -1)*(.65+.64*random())*(1-.43*u))
          const r = (.071 + random() * .067) * (1 - .23 * start)
          const w = r * (aspect + .09 * random())
          const c = Math.round((141 + 78*random() + 48*u) * light)
          const warm = Math.round(random()*31)
          ctx.fillStyle = 'rgb(' + [c + warm - 14, c, c + 6 - warm] + ')'
          const bend = (random()-.5)*w*.83
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.bezierCurveTo(w*.84, -r*.23, w*.45+bend, -r*.74, bend, -r)
          ctx.bezierCurveTo(bend-w*.49, -r*.65, -w*.73, -r*.29, 0, 0)
          ctx.fill()
          // Independent light on either side of a bent midrib.
          ctx.fillStyle = j % 3 ? '#12213447' : '#fcffe545'
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.bezierCurveTo(-w*.73, -r*.29, bend-w*.49, -r*.65, bend, -r)
          ctx.quadraticCurveTo(bend*.22, -r*.58, 0, 0)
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
    const side = offset(a + Math.PI / 2, .45 + .19 * random(), 0)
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
        const sun = hue * (end ? 1.54 : .69)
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
    map: twigAtlas(), side: THREE.DoubleSide, vertexColors: true, alphaTest: .37, emissive: '#0c120f',
  })
  // The normals describe the crown volume. A leaf's back scatters some
  // sunlight through the blade while retaining real branch and building shadows.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      // In a minified cutout the uncovered texels pull the RGB average
      // towards black. Restore the covered leaf colour before lighting it.
      diffuseColor.rgb /= mix(1., max(.39, diffuseColor.a), .85);
    `).replace('#include <lights_lambert_pars_fragment>',
      THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `
        float facing = dot(geometryNormal, directLight.direction);
        float scatter = pow(max(0.,dot(-geometryViewDir, directLight.direction)), 3.);
        float dotNL = .12 + .92*max(0., facing) + max(0.,-facing)*(.48+.68*scatter);
      `)).replace('#include <aomap_fragment>', `
        // Diffuse light from the sky still reaches the undersides of leaves.
        // Keep fine branches dark and let the outer sprays catch the sun.
        float leafTip = smoothstep(.26, .96, fract(2. * vMapUv.y));
        reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(vec3(.055,.083,.105),
          vec3(.144,.19,.17), leafTip);
        // Skylight reaches the tips of high shoots more readily than the
        // inner branches. Keep the lower hedge and shaded roots dark.
        vec3 world = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
        float skyView = smoothstep(1.9, 6.4, world.y);
        float scatter = skyView * mix(.38, 1., leafTip);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.336,.361,.432) * scatter;
        #include <aomap_fragment>
      `)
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

export type GardenHabit = 'upright' | 'overhang' | 'spreading' | 'waterside'

export function canopy(rise: (p: Point) => number, sprays: Foliage) {
  const branches = branchMesh(sprays.bark)
  const { limb } = branches
  // Cull distant clusters as a whole when the camera is under the canopy.
  const clusters = new Map<string, { matrix: THREE.Matrix4; tint: THREE.Color }[]>()
  const palette = ['#79894b', '#909662', '#3e6850', '#818e43', '#737f40',
    '#86813c', '#627940', '#c28e31', '#a5512f', '#586934', '#415835']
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
  // The upright crown at the NE corner of Cuihu grows in tiers on a single
  // leader. Long, sparse lower scaffolds give way to short golden tips.
  function lakesideTree(base: THREE.Vector3, radius: number, height: number, random: () => number) {
    const axis = (t: number) => base.clone().add(offset(.55 + .65*t, .45*t, height*t))
    const wash = axis(1.12 / height)
    limb(base.clone().addScaledVector(up,-.14), wash, .251, .202, true)
    limb(wash, axis(.24), .203, .163)
    const gold = new THREE.Color('#a69a30')
    const green = new THREE.Color('#445932')
    for (let i = 0; i < 19; i++) {
      const t = i / 19
      const a = 2.4*i + random()*.48
      const root = axis(.24 + t*.76)
      limb(root, axis(.24 + (i+1)/19*.76), .163 - t*.14, .156 - t*.14)
      const reach = radius * (.54 + .45*random()) * (1 - .46*t**3)
      const elbow = root.clone().add(offset(a-.17, reach*.56, .45 + random()*.66))
      const end = root.clone().add(offset(a, reach, (.78+random()*.97)*(1-.54*t)))
      limb(root,elbow,.079-.042*t,.047-.019*t)
      limb(elbow,end,.046-.019*t,.015)
      for (let j = 0; j < 4; j++) {
        const start = elbow.clone().lerp(end, (j+.32)/4)
        const angle = a + (j%2 ? 1 : -1)*(.72+random()*.58)
        const twig = start.clone().add(offset(angle,.35+random()*.49,.14+random()*.72))
        const color = green.clone().lerp(gold, THREE.MathUtils.smoothstep(t,.27,.81)*(.69+.29*random()))
        const size = (.64+.51*random())*(1-.28*t)
        limb(start,twig,.024,.008)
        fan(twig,twig.clone().sub(start),size,.91,angle,color,.55+.44*t+.66*random())
        if (j === 1) fan(start,offset(a,.3,1),size*1.12,1.06,a,color,.62+t*.41)
        if (t > .32 && j === 3) {
          // A few fine, sunlit lateral shoots break up the leading edge.
          const dir = offset(a + Math.sin(3*i), .56, .23+.15*Math.cos(i))
          const bud = twig.clone().add(dir)
          limb(twig, bud, .011, .004)
          fan(bud, dir, .43, .89, angle, gold, 1.55 + .61*Math.sin(4*i))
        }
      }
    }
    fan(axis(1),offset(.4,.15,1),1.01,.83,.31,gold,1.18)
  }
  function tree(point: Point, radius: number, height: number, tint: number, street = false, habit?: GardenHabit) {
    const random = seeded(Math.floor(point[0] * 10139 + point[1] * 3461))
    const base = atHeight(point, .08 + rise(point))
    if (habit === 'upright') return lakesideTree(base, radius, height, random)
    const phase = random() * 6.283
    const slim = tint === 7 || radius < 1.63
    const spread = slim ? .75 : habit === 'spreading' ? 1.27 : 1.04 + .205 * Math.sin(phase)
    // The trees overlooking the bridge have high forks and daylight between
    // their lateral branches. Keep the denser habit for the understorey.
    const open = !street && height >= 6.8 && !slim
    const weeping = !open && (tint === 9 || tint === 5)
    const color = new THREE.Color(palette[tint]).multiplyScalar(.84 + random() * .32)
    // On the far bank the trunk below the dome is slender and backlit.
    // Separate its tiers from the broader crown over the path to its west.
    const shore = habit === 'waterside'
    const spreading = habit === 'spreading'
    if (shore || spreading) color.multiply(new THREE.Color(1.13, 1.16, 1.12))
    const arch = habit === 'overhang'
    const stem = arch ? .213 : shore ? .085 : (.064 + radius * .047) * (open && height < 8.5 ? .78 : 1)
    const lower = base.clone().addScaledVector(up, -.13)
    const trunk = base.clone().add(offset(phase, .043, 1.08))
    const fork = base.clone().add(offset(phase, .11 + .25 * random(), Math.max(1.77, height * ((open ? .37 : .32) + .10 * random()))))
    if (spreading) {
      trunk.x += .30
      fork.x += .69
    }
    if (shore) {
      trunk.x += .036
      fork.x += .11
    }
    if (arch) {
      // A low lateral arm reaches over the path opposite the willow.
      trunk.copy(base).add(new THREE.Vector3(-.082, 1.08, .035))
      fork.copy(base).add(new THREE.Vector3(-.215, 3.81, -.03))
      const crotch = fork.clone().add(new THREE.Vector3(.43, .55, .69))
      limb(fork, crotch, .128, .086)
      for (let j = 0; j < 4; j++) {
        const end = crotch.clone().add(new THREE.Vector3(.4+j*.53, .31+.35*Math.cos(j*2.4), .53+.66*Math.sin(j*1.36)))
        limb(crotch, end, .052, .017)
        for (let k = 0; k < 3; k++) {
          const dir = offset(j*1.22+k*2.4,.52,.07+.21*Math.cos(j+k))
          const tip = end.clone().add(dir)
          limb(end, tip, .012, .004)
          fan(tip, dir, .65 + .28*Math.sin(2*j+k), .91, k, color, 1.05)
        }
      }
    }
    if (shore) {
      // Reach north over the water, keeping the narrow path to the west free.
      // The same bough breaks up the reflection and the sunlight on the deck.
      const elbow = base.clone().add(new THREE.Vector3(.38, 4.67, -1.53))
      limb(fork, elbow, .092, .06)
      for (let j = 0; j < 4; j++) {
        const end = base.clone().add(new THREE.Vector3(
          .29+.53*j, 5.61+.52*Math.sin(1.82*j), -3.96+.61*j,
        ))
        limb(elbow, end, .046, .017)
        for (let k = 0; k < 3; k++) {
          const dir = offset(j*2.4+k*2.1, .49, .21+.36*Math.cos(j-k))
          const tip = end.clone().add(dir)
          limb(end, tip, .017, .005)
          fan(tip, dir, .444+.127*Math.cos(2*j-k), 1, j+k, color, 1.23)
        }
      }
    }
    limb(lower, trunk, stem * 1.23, stem, true)
    limb(trunk, fork, stem, .83 * stem)
    const count = street ? 5 : slim ? 6 : open ? 9 : 8
    // A bent leader with successively shorter, asymmetrical side boughs.
    const leader = base.clone().add(offset(phase + .58, radius * (.13 + random() * .27), height))
    if (shore) leader.add(new THREE.Vector3(-.27, -.54, 0))
    if (spreading) {
      leader.add(new THREE.Vector3(.58, .30, .74))
      // A high lateral reaches over the bridge axis. Leave sky between the
      // terminal shoots instead of broadening the entire silhouette.
      const root = fork.clone().lerp(leader, .52)
      const knee = base.clone().add(new THREE.Vector3(2.06, height*.85, .39))
      const end = base.clone().add(new THREE.Vector3(3.18, height*1.02, .27))
      limb(root, knee, .068, .044)
      limb(knee, end, .043, .008)
      for (let i = 0; i < 7; i++) {
        const start = knee.clone().lerp(end, i/6)
        const dir = offset(2.4*i, .57, .21 + .66*Math.sin(i*1.56))
        const tip = start.clone().add(dir)
        limb(start, tip, .017, .005)
        fan(tip, dir, .63 + .11*Math.cos(i), .95, i, color, 1.5 + .48*Math.sin(i))
      }
    }
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1)
      const a = phase + i * 2.4 + .54 * random()
      const root = fork.clone().lerp(leader, u * .68)
      const exposure = .91 + .16*Math.sin(a+phase) + .07*Math.sin(3*a+1)
      const reach = radius * spread * exposure * (.59 + .54 * random()) * (open ? 1.14 - .66*u**3 : 1 - .64*u**3)
      const elbow = root.clone().add(offset(a + .27, reach * .53, (.055 + .16 * random()) * height))
      const tip = root.clone().add(offset(a, reach * .95, height * (.14 + random() * .23) * (1 - .5 * u)))
      // Leave a gap above the waterside tree's lower west-facing tier.
      if (shore) {
        tip.y -= .56 * u + .13
        elbow.y -= .27 * u
      }
      if (spreading && tip.x > root.x) tip.x += .62
      limb(root, elbow, stem * (.56 - u * .32), stem * .29)
      limb(elbow, tip, stem * .30, .025)
      if (!i) limb(fork, leader, stem * .67, .033)
      if ((shore || spreading) && i < 6) {
        const twig = offset(a + 1.3, .51, -.18 + .37*Math.cos(i))
        const bud = elbow.clone().add(twig)
        limb(elbow, bud, .014, .004)
        fan(bud, twig, .62, .83, a, color, .67 + .39*u)
        const lateral = offset(a - 1.37, .62, .26*Math.cos(2.9*i))
        const offshoot = root.clone().lerp(elbow, .46).add(lateral)
        limb(root, offshoot, .019, .005)
        fan(offshoot, lateral, .54, .86, i, color, .60 + .32*u)
      }
      const width = Math.min(radius, height * .49)
      const forks = street ? 3 : open ? 4 : 5
      const rim = shore || spreading ? .14 + .43*u : 0
      for (let k = 0; k < forks; k++) {
        const side = k % 2 ? 1 : -1
        const split = (k + .5) / forks
        const start = elbow.clone().lerp(tip, split)
        const axis = offset(a + side * (.76 + random() * 1.14), .45 + random() * .76, random() * 1.41 - (weeping ? .54 : .21))
        const end = start.clone().addScaledVector(axis, width * (.19 + .21 * random()))
        limb(start, end, .029, .009)
        // A translucent perimeter and overlapping sprays deeper in the crown.
        const size = width * (shore ? .77 : 1) * (street ? .58 : open ? .202 + random() * .186 : .254 + random() * .26)
        const sky = (open ? .92 : .78) + .43*u + .22*Math.cos(a-.93)
        fan(end, axis, size, weeping ? 1.19 : 1.02, a + k, color, sky + rim + random() * .61)
        if (!street && (open ? k === 1 : k % 2 === 0)) {
          fan(start, offset(a - side, .48, .9), size * (shore ? .53 : .79), 1.02, k, color, .62 + .38 * u)
        }
      }
    }
    fan(leader, offset(phase, .28, 1), radius * (shore ? .21 : open ? .30 : .40), .85, phase, color, 1.34)
    if (!street && !slim && weeping) {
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
