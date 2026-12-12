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
    for (let i = 0; i < 185; i++) {
      const a = random() * Math.PI * 2
      const r = Math.sqrt(random()) * (0.37 + 0.07 * Math.cos(a * 5))
      const tone = 135 + Math.round(random() * 84 + r * 69)
      ctx.fillStyle = 'rgb(' + [tone, tone, tone - 14].join(',') + ')'
      ctx.beginPath()
      ctx.ellipse((0.5 + Math.sin(a) * r) * size, (0.5 + Math.cos(a) * r) * size,
        3.1 + random() * 5, 3 + random() * 1.7, a * 2 + random(), 0, 2 * Math.PI)
      ctx.fill()
    }
  }, undefined, 128)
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
    const r = Math.sqrt(1 - y * y) * 0.63
    const cluster = new THREE.Vector3(Math.cos(a) * r, y * 0.7, Math.sin(a) * r)
    const radius = 0.4 + random() * 0.17
    const interior = new THREE.IcosahedronGeometry(radius * 0.77)
    const vertices = interior.getAttribute('position')
    for (let j = 0; j < vertices.count; j++) {
      const normal = new THREE.Vector3().fromBufferAttribute(vertices, j).normalize()
      interior.getAttribute('normal').setXYZ(j, normal.x, normal.y, normal.z)
    }
    core.part(interior.translate(...cluster.toArray()), y < 0 ? '#879179' : '#9fa98a')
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

export function planting(map: THREE.Group, shade: (point: Point, radius: number) => void) {
  const foliage: { matrix: THREE.Matrix4; color: THREE.Color }[] = []
  const stems = details()
  const random = seeded(3724)
  const palette = ['#679046', '#84a356', '#507d44', '#95ab44']
  function lamp(p: Point) {
    const at = (h: number) => atHeight(p, h)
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
    transform.position.copy(atHeight(p, y))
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
    const at = (y: number) => atHeight(p, y)
    stems.rod(at(0.025), at(0.97), 0.173 * scale, '#e5dfcd', 0.137 * scale)
    stems.rod(at(0.97), at(height * 0.83), 0.137 * scale, '#6b513c', 0.086 * scale)
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57 + random()
      const tip = at(height * 0.95).add(new THREE.Vector3(Math.cos(a) * radius * 0.62, 0, Math.sin(a) * radius * 0.62))
      stems.rod(at(height * (0.42 + 0.05 * j)), tip, 0.086 * scale, '#6b513c', 0.032 * scale, 5)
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
