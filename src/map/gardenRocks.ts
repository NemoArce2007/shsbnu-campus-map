import * as THREE from 'three'
import { type Point } from '../data/campus'
import { atHeight, distance, mix } from './geometry'
import { seeded } from './buildingMaterials'

export function gardenRocks() {
  const random = seeded(8301)
  const matrix = new THREE.Object3D()
  const stones: { matrix: THREE.Matrix4; color: THREE.Color }[] = []
  const shades = ['#a19b8d', '#88877b', '#bfb7a7', '#9a978a', '#7a796b']
  function bank(a: Point, b: Point) {
    const direction = Math.atan2(a[1] - b[1], b[0] - a[0])
    const count = Math.ceil(distance(a, b) / 0.183)
    for (let i = 0; i < count; i++) {
      const p = mix(a, b, (i + random() * 0.4) / count)
      const big = random() < 0.043
      const r = big ? 0.31 + random() * 0.23 : 0.105 + random() * 0.078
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
      const r = 1 + .085 * Math.sin(5*x + 3*y) * Math.cos(6*z - 2*y)
      position.setXYZ(i, x*r, Math.min(.77, y*r), z*r)
    }
    // Darken the wetted part of each stone at the waterline.
    const colors: number[] = []
    for (let i = 0; i < position.count; i++) {
      const shade = .41 + .59 * THREE.MathUtils.smoothstep(position.getY(i), -.55, .46)
      colors.push(shade, shade, shade)
    }
    pebble.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    pebble.computeVertexNormals()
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
