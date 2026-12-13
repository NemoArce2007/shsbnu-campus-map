import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'
import { details } from './detailGeometry'
import { atHeight } from './geometry'
import type { Point } from '../data/campus'

// Reuse a small spray of foliage on differently inclined planes around the crown.
// A solid inner canopy gives it volume from above and casts the shadow.
function leafSpray() {
  return canvasTexture((ctx, size) => {
    const random = seeded(219)
    // Leaves grow in pairs along thin sprays. Keep a denser core at the branch base.
    for (let i = 0; i < 35; i++) {
      const a = i * 2.4
      const reach = (.19 + random() * .24) * size
      const bend = (random() - .5) * .57
      ctx.save()
      ctx.translate(size * .5, size * .5)
      ctx.rotate(a)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(reach * .5, 0, reach, bend * reach)
      ctx.lineWidth = 1.3
      ctx.strokeStyle = '#83806c'
      ctx.stroke()
      for (let j = 1; j <= 11; j++) {
        const t = j / 11
        const side = j % 2 ? -1 : 1
        const tone = Math.floor(133 + random() * 72 + t * 47)
        const angle = .85 * side + bend * t * 2 + random() * .3
        const radius = (0.023 + random() * .024) * size
        ctx.beginPath()
        ctx.fillStyle = 'rgb(' + [tone, tone, tone - 23].join(',') + ')'
        ctx.ellipse(t * reach + radius * Math.cos(angle), bend * t * t * reach + radius * Math.sin(angle),
          radius, radius * .47, angle, 0, 2 * Math.PI)
        ctx.fill()
      }
      ctx.restore()
    }
  }, undefined, 256)
}

function crown() {
  const random = seeded(67123)
  const core = details()
  const positions: number[] = []
  const uv: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4
    const y = (i + 0.5) / 12 * 1.62 - 0.72
    const r = Math.sqrt(1 - y * y) * (.61 + .105 * Math.sin(4 * a))
    const cluster = new THREE.Vector3(Math.cos(a) * r, y * .72 + .075 * Math.cos(3 * a), Math.sin(a) * r)
    const radius = 0.38 + random() * 0.21
    const interior = new THREE.IcosahedronGeometry(radius * 0.77)
    const vertices = interior.getAttribute('position')
    for (let j = 0; j < vertices.count; j++) {
      const normal = new THREE.Vector3().fromBufferAttribute(vertices, j).normalize()
      interior.getAttribute('normal').setXYZ(j, normal.x, normal.y, normal.z)
    }
    core.part(interior.translate(...cluster.toArray()), y < 0 ? '#7d866f' : '#a0ac91')
    for (let j = 0; j < 10; j++) {
      const n = new THREE.Vector3().setFromSphericalCoords(1, Math.acos((j + 0.5) / 5 - 1), j * 2.4 + a)
      const center = cluster.clone().addScaledVector(n, radius * 0.8)
      const normal = center.clone().normalize().lerp(n, 0.35).normalize()
      const tangent = n.clone().cross(new THREE.Vector3(0, 1, 0)).normalize()
      const up = n.clone().cross(tangent)
      const half = (0.71 + random() * 0.33) * radius
      for (const index of [0, 1, 2, 0, 2, 3]) {
        const [x, z] = corners[index]
        const p = center.clone().addScaledVector(tangent, x * half).addScaledVector(up, z * half)
        positions.push(...p.toArray())
        normals.push(...normal.toArray())
        uv.push((x + 1) / 2, (z + 1) / 2)
        const light = 0.9 + p.y * 0.47 + random() * 0.19
        colors.push(light, light, light)
      }
    }
  }
  const leaves = new THREE.BufferGeometry()
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  leaves.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  leaves.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return { core: core.mesh(), leaves }
}

export function planting(map: THREE.Group, shade: (point: Point, radius: number) => void, rise: (p: Point) => number) {
  const foliage: { matrix: THREE.Matrix4; color: THREE.Color }[] = []
  const stems = details()
  const random = seeded(3724)
  const palette = ['#5a884b', '#86a856', '#427247', '#96ad46']
  function lamp(p: Point) {
    const at = (h: number) => atHeight(p, h + rise(p))
    stems.rod(at(0.12), at(0.4), 0.13, '#877e6c', 0.095)
    stems.rod(at(0.37), at(2.56), 0.053, '#9c9687', 0.042)
    stems.rod(at(2.49), at(2.58), 0.1, '#8a8169', 0.18, 12)
    stems.rod(at(2.58), at(2.87), 0.144, '#ffebbc', 0.18, 12)
    stems.rod(at(2.85), at(2.92), 0.23, '#867b66', 0.12, 12)
    stems.rod(at(2.92), at(3.03), 0.07, '#917f5f')
    stems.rod(at(3.03), at(3.14), 0.39, '#c0b290', 0.13, 20)
    shade(p, 0.45)
  }
  function planter(p: Point) {
    const base = atHeight(p, 0.29)
    stems.box(base.x, base.y, base.z, 1.58, 0.42, 1.31, '#795035', 0.06)
    for (const h of [0.21, 0.36, 0.51]) stems.box(base.x, h, base.z, 1.62, 0.04, 1.34, '#b7875d', 0.06)
    stems.box(base.x, 0.54, base.z, 1.48, 0.05, 1.21, '#514532', 0.06)
  }
  function bush(p: Point, y: number, r: number, height: number, tint: number) {
    const transform = new THREE.Object3D()
    transform.position.copy(atHeight(p, y + rise(p)))
    transform.rotation.y = random() * Math.PI * 2
    transform.scale.set(r, height, r * (0.82 + random() * 0.22))
    transform.updateMatrix()
    const color = new THREE.Color(palette[tint]).multiplyScalar(0.9 + random() * 0.24)
    foliage.push({ matrix: transform.matrix, color })
    shade(p, r * 1.6)
  }
  function tree(p: Point, scale: number, tint: number) {
    const height = (3.95 + random() * 1.14) * scale
    const radius = (1.95 + random() * 0.41) * scale
    const at = (y: number) => atHeight(p, y + rise(p))
    const lean = new THREE.Vector3(.12 * Math.sin(p[0]), 0, .17 * Math.cos(p[1]))
    const fork = at(height * .43).add(lean)
    stems.rod(at(0.025), at(0.97), 0.173 * scale, '#e5dfcd', 0.137 * scale)
    stems.rod(at(0.97), fork, 0.137 * scale, '#69533d', 0.101 * scale)
    stems.rod(fork, at(height * 0.83), 0.112 * scale, '#635036', 0.062 * scale)
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57 + random()
      const tip = at(height * 0.95).add(new THREE.Vector3(Math.cos(a) * radius * 0.62, 0, Math.sin(a) * radius * 0.62))
      const elbow = fork.clone().lerp(tip, .44).add(new THREE.Vector3(.22 * Math.cos(a), 0, .22 * Math.sin(a)))
      stems.rod(fork, elbow, .084 * scale, '#6b513c', .061 * scale, 6)
      stems.rod(elbow, tip, .064 * scale, '#624730', .024 * scale, 5)
      stems.rod(elbow, tip.add(new THREE.Vector3(.63 * Math.sin(a), -.43, -.63 * Math.cos(a))),
        .043 * scale, '#604b39', .016 * scale, 5)
    }
    bush(p, height, radius, radius * (1 + random() * 0.31), tint)
  }
  function finish() {
    const { core, leaves } = crown()
    const sprays = new THREE.MeshLambertMaterial({
      map: leafSpray(), alphaTest: 0.31, vertexColors: true, side: THREE.DoubleSide, emissive: '#1f2c12',
    })
    for (const [geometry, material] of [[core.geometry, core.material], [leaves, sprays]] as const) {
      const mesh = new THREE.InstancedMesh(geometry, material, foliage.length)
      for (const [i, { matrix, color }] of foliage.entries()) {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      }
      mesh.castShadow = geometry === core.geometry
      mesh.receiveShadow = true
      map.add(mesh)
    }
    map.add(stems.mesh())
  }
  return { tree, bush, lamp, planter, finish }
}

// Small clumps of arching leaves frame the statue and the waterline.
// Build a single near-view mesh, with no transparent billboard sorting.
export function gardenGrass(rise: (p: Point) => number) {
  const random = seeded(17435)
  const vertices: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const root = new THREE.Color('#455d22')
  const tip = new THREE.Color('#a5bd55')
  const tint = new THREE.Color()
  const blade = [[0.01, 0, -1], [0.01, 0, 1], [0.29, 0.76, -0.52], [0.29, 0.76, 0.52], [0.83, 0.91, 0]]
  for (const [x, z, radius, count] of [
    [771, 273, 3.4, 87], [767.5, 275, 2.1, 36], [748, 267, 2.4, 32],
    [751, 297, 3.5, 32], [775, 300, 3.1, 41], [764, 349, 2.8, 37],
    [685, 347, 4.8, 39], [610, 346, 3.9, 31], [638, 350, 4, 39],
  ]) {
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(random()) * radius
      const a = random() * Math.PI * 2
      const p: Point = [x + r * Math.sin(a), z + r * Math.cos(a)]
      // Include the tips of the arching blades when clearing the plinth.
      if (Math.abs(p[0] - 772) < 2.64 && Math.abs(p[1] - 271) < 2.32) continue
      const base = atHeight(p, 0.095 + rise(p))
      for (let j = 0; j < 13; j++) {
        const k = vertices.length / 3
        const h = 0.13 + random() * 0.24
        const w = 0.011 + random() * 0.015
        const angle = a + j * 2.4
        const dx = Math.sin(angle), dz = Math.cos(angle)
        for (const [u, y, v] of blade) {
          vertices.push(base.x + dx * u * h - dz * v * w, base.y + h * y, base.z + dz * u * h + dx * v * w)
          tint.lerpColors(root, tip, y * (0.61 + random() * 0.39))
          colors.push(tint.r, tint.g, tint.b)
        }
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }))
  mesh.receiveShadow = true
  return mesh
}
