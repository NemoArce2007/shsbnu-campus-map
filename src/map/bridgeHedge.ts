import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'
import { atHeight } from './geometry'
import type { Point } from '../data/campus'

// Separate lobes leave small windows of daylight through the bridge planting.
// Centre in plan coordinates, then radii, top height (metres) and shoot count.
const clumps = [
  [715.5, 312, 1.42, 1.22, 1.31, 190],
  [715.8, 309.7, 1.12, 1.06, 1.19, 166],
  [717.4, 316, 1.12, .98, 1.09, 111],
  [716, 340, 1.24, 1.1, .98, 79],
  [720, 345, 1.03, .78, .84, 53],
  [748, 352, 1.53, .65, .77, 68],
  [757, 353, 1.64, .67, .69, 68],
  [766, 353, 1.58, .68, .74, 68],
]
const stem = new THREE.Color('#514631')
const green = new THREE.Color('#0d3826')
const fresh = new THREE.Color('#426337')

// The midrib runs along u = .5 on every blade. A shared, mipmapped
// texture lets the finer veins fade naturally as the camera pulls back.
function leafVeins() {
  return canvasTexture((ctx, size) => {
    ctx.scale(size, size)
    ctx.fillStyle = '#f6f8f4'
    ctx.fillRect(0, 0, 1, 1)
    const random = seeded(3427)
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 8; i++) {
        const y = i * .108 + random() * .045
        ctx.beginPath()
        ctx.moveTo(.5, y)
        ctx.quadraticCurveTo(.5 + side*.32, y - .06, .5 + side*.49, y - .19)
        ctx.lineWidth = .021
        ctx.strokeStyle = '#476e3930'
        ctx.stroke()
        ctx.lineWidth = .007
        ctx.strokeStyle = '#efffecba'
        ctx.stroke()
      }
    }
    ctx.fillStyle = '#c8e192'
    ctx.beginPath()
    ctx.moveTo(.5, 0)
    ctx.lineTo(.518, 1)
    ctx.lineTo(.482, 1)
    ctx.fill()
  })
}

export function bridgeHedge(rise: (p: Point) => number) {
  const random = seeded(119)
  const xyz: number[] = [], colors: number[] = [], indices: number[] = []
  const uv: number[] = []
  const p = new THREE.Vector3(), tint = new THREE.Color()
  function vertex(pos: THREE.Vector3, color: THREE.Color, shade: number, u = 0, v = 0) {
    xyz.push(pos.x, pos.y, pos.z)
    uv.push(Math.round(u * 255), Math.round(v * 255))
    colors.push(color.r * shade, color.g * shade, color.b * shade)
  }

  // A bowed midrib, two curved halves and a tapered tip. Local roll on the
  // petiole varies the sky reflected by neighbouring pairs of leaves.
  function blade(base: THREE.Vector3, angle: number, tilt: number, length: number, light: number) {
    const axis = new THREE.Vector3(Math.cos(angle), tilt, Math.sin(angle)).normalize()
    const across = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle))
    across.applyAxisAngle(axis, (random() - .5) * 1.46)
    const normal = new THREE.Vector3().crossVectors(across, axis)
    const width = length * (.212 + .114 * random())
    const curl = random() * .21 - .162
    const fold = .038 + random() * .074
    tint.lerpColors(green, fresh, random() ** 2 * .76)
    const first = xyz.length / 3
    vertex(base, tint, light * .48, .5, 0)
    for (let row = 1; row <= 3; row++) {
      const u = row * .25
      const span = width * (row === 2 ? 1 : row === 1 ? .72 : .59)
      const arch = u * (curl * u + .32 * (1 - u))
      for (let side = -1; side <= 1; side++) {
        p.copy(base).addScaledVector(axis, length*u).addScaledVector(across, span*side)
        p.addScaledVector(normal, length * (arch + (side ? 0 : fold * span/width)))
        vertex(p, tint, light * (.69 + .43*u + (side ? side*.10 : .22)), .5 + side*.5*span/width, u)
      }
    }
    vertex(p.copy(base).addScaledVector(axis, length).addScaledVector(normal, length*curl), tint, light * 1.26, .5, 1)
    for (let side = 0; side < 2; side++) {
      let j = first + 1 + side
      indices.push(first, j, j+1)
      for (let row = 0; row < 2; row++, j += 3) indices.push(j, j+3, j+1, j+1, j+3, j+4)
      indices.push(j, first+10, j+1)
    }
  }

  function shoot(origin: THREE.Vector3, tip: THREE.Vector3, a: number, size: number, exposure: number) {
    const foot = origin.clone().lerp(tip, .35)
    foot.y = origin.y
    const across = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))
    const start = xyz.length / 3
    for (const side of [-1, 1]) {
      vertex(p.copy(foot).addScaledVector(across, .014*side), stem, .29)
      vertex(p.copy(tip).addScaledVector(across, .004*side), stem, .76)
    }
    indices.push(start, start+1, start+2, start+2, start+1, start+3)
    const node = new THREE.Vector3()
    for (let j = 0; j < 3; j++) {
      const u = .57 + .169*j + random()*.058
      node.lerpVectors(foot, tip, u)
      const lift = .19 + .32*j - .46*random()
      const offset = .74 + .58*random()
      for (const side of [-1, 1]) {
        blade(node, a + side*offset, lift + .46*random(), size * (.73 + .36*random()),
          exposure * (.44 + .19*j + .54*random()))
      }
    }
    blade(tip, a, random()*.91 - .36, size * .84, exposure * 1.17)
  }

  // The first pass alone covers every clump. Draw the additional twigs
  // only on approach, with a single shared mesh and shadow caster.
  let half = 0
  for (let pass = 0; pass < 2; pass++) {
    for (const [x, z, rx, rz, height, count] of clumps) {
      const origin = atHeight([x,z], .105 + rise([x,z]))
      for (let i = pass; i < count; i += 2) {
        const a = i * 2.39996 + .29 * random()
        const h = .11 + .87*random()
        const lobe = 1 + .083*Math.sin(a*4 + x) + .058*Math.cos(a*7 + z)
        const reach = (.53 + .47*Math.sqrt(random())) * (1-h**3)**.41 * lobe
        const tip = origin.clone().add(new THREE.Vector3(
          rx*reach*Math.cos(a), height*h*(.94 + .064*Math.cos(3*a) + .063*random()), rz*reach*Math.sin(a)))
        shoot(origin, tip, a, .16 + .11*random(), (.34 + .87*h) * (.56 + .88*random()))
      }
    }
    if (!pass) half = indices.length
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv', new THREE.Uint8BufferAttribute(uv, 2, true))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, vertexColors: true, map: leafVeins(), roughness: .48,
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `
      // Broad, cool sky reflections on the waxy upper cuticle. The blade
      // fold and the viewer direction determine which glints are visible.
      vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      vec3 r = transformDirectionByInverseViewMatrix(reflect(-eye, normal), viewMatrix);
      float sky = smoothstep(.12, .86, r.y);
      float tip = smoothstep(.009, .072, diffuseColor.g);
      reflectedLight.indirectSpecular += vec3(.019,.033,.052) * sky * sky * sky * tip;
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.056,.089,.084);
      #include <aomap_fragment>
    `)
  }
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = '翠湖桥头 · 阔叶灌木'
  mesh.castShadow = mesh.receiveShadow = true
  const full = indices.length
  function detail(density: number) {
    const count = density < 7 ? 0 : density < 22 ? half : full
    if (geometry.drawRange.count === count) return false
    mesh.visible = count > 0
    geometry.setDrawRange(0, count)
    return true
  }
  return { mesh, detail }
}
