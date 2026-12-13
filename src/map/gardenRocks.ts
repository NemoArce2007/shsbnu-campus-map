import * as THREE from 'three'
import { type Point } from '../data/campus'
import { atHeight, distance, mix } from './geometry'
import { seeded } from './buildingMaterials'
import { bankBoulders } from './gardenLayout'

export function gardenRocks() {
  const random = seeded(8301)
  const matrix = new THREE.Object3D()
  const stones: { matrix: THREE.Matrix4; color: THREE.Color }[] = []
  const shades = ['#928e83', '#7a796d', '#a9a99d', '#8a867a', '#727163']
  for (const [at, r] of bankBoulders) {
    matrix.position.copy(atHeight(at, .17 + r * .25))
    matrix.rotation.set(.15, at[0] * .47, -.18)
    matrix.scale.set(r * 1.13, r * .87, r * 1.24)
    matrix.updateMatrix()
    stones.push({ matrix: matrix.matrix.clone(), color: new THREE.Color('#968f82') })
  }
  function bank(a: Point, b: Point) {
    const direction = Math.atan2(a[1] - b[1], b[0] - a[0])
    const count = Math.ceil(distance(a, b) / 0.183)
    for (let i = 0; i < count; i++) {
      const p = mix(a, b, (i + random() * 0.4) / count)
      const big = random() < 0.043
      const nearby = big && bankBoulders.some(([center]) => distance(center, p) < 1.32)
      const r = big && !nearby ? 0.31 + random() * 0.23 : 0.105 + random() * 0.078
      matrix.position.copy(atHeight(p, 0.166 + r * 0.23))
      const offset = random() * 0.16 - 0.08
      matrix.position.x += Math.sin(direction) * offset
      matrix.position.z += Math.cos(direction) * offset
      matrix.rotation.set(random() * 0.54, direction + random() * 0.95, random() * 0.38)
      matrix.scale.set(r * 1.12, r * (0.54 + random() * 0.34), r * 1.26)
      matrix.updateMatrix()
      const color = new THREE.Color(shades[Math.floor(random() * shades.length)])
      stones.push({ matrix: matrix.matrix.clone(), color })
    }
  }
  function mesh() {
    const pebble = new THREE.IcosahedronGeometry(1, 1)
    const position = pebble.getAttribute('position')
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const r = 1 + .114 * Math.sin(5*x + 3*y) * Math.cos(6*z - 2*y)
      position.setXYZ(i, x*r, Math.min(.77, y*r), z*r)
    }
    // Darken the wetted part of each stone at the waterline.
    const colors: number[] = []
    for (let i = 0; i < position.count; i++) {
      const shade = .41 + .59 * THREE.MathUtils.smoothstep(position.getY(i), -.55, .46)
      colors.push(shade, shade, shade)
    }
    pebble.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    // Round off the facets where duplicate UV seam vertices meet.
    const normals = pebble.getAttribute('normal')
    for (let i = 0; i < position.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(position,i)
      v.y *= v.y > .76 ? 1.7 : 1.15
      v.normalize()
      normals.setXYZ(i,v.x,v.y,v.z)
    }
    const instanced = new THREE.InstancedMesh(pebble,
      new THREE.MeshStandardMaterial({ roughness: 0.89, vertexColors: true }), stones.length)
    stones.forEach(({ matrix, color }, i) => {
      instanced.setMatrixAt(i, matrix)
      instanced.setColorAt(i, color)
    })
    instanced.receiveShadow = true
    return instanced
  }
  return { bank, mesh }
}
