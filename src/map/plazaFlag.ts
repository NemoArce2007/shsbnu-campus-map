import * as THREE from 'three'
import type { Point } from '../data/campus'
import { atHeight } from './geometry'

function flagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 400
  const ctx = canvas.getContext('2d')!

  // The national flag construction uses a grid of 30 by 20 units.
  ctx.scale(canvas.width / 30, canvas.height / 20)
  ctx.fillStyle = '#ee1c25'
  ctx.fillRect(0, 0, 30, 20)
  ctx.fillStyle = '#ffff00'

  function star(x: number, y: number, radius: number, angle: number): void {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const direction = angle + (i * Math.PI) / 5
      const length = i % 2 === 0 ? radius : radius * (3 - Math.sqrt(5)) / 2
      const px = x + Math.cos(direction) * length
      const py = y + Math.sin(direction) * length
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()
  }

  star(5, 5, 3, -Math.PI / 2)
  for (const [x, y] of [[10, 2], [12, 4], [12, 7], [10, 9]]) {
    star(x, y, 1, Math.atan2(5 - y, 5 - x))
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function addPlazaFlag(parent: THREE.Group, location: Point) {
  const group = new THREE.Group()
  group.position.copy(atHeight(location, 0.064))
  parent.add(group)

  const stone = new THREE.MeshStandardMaterial({ color: '#c8bcb0', roughness: 0.91 })
  const steel = new THREE.MeshStandardMaterial({ color: '#aab6bd', metalness: 0.32, roughness: 0.32 })

  function add(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): void {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  add(new THREE.BoxGeometry(2.9, 0.14, 2.32), stone, 0, 0.07, 0)
  add(new THREE.BoxGeometry(2.54, 0.18, 1.96), stone, 0, 0.23, 0)
  add(new THREE.BoxGeometry(0.48, 0.19, 0.48), stone, 0, 0.414, 0)
  for (const z of [-0.82, 0.82]) {
    add(new THREE.BoxGeometry(2.28, 0.11, 0.12), stone, 0, 0.65, z)
    for (const x of [-1.14, -0.57, 0, 0.57, 1.14]) {
      add(new THREE.BoxGeometry(0.14, 0.51, 0.14), stone, x, 0.575, z)
    }
  }
  add(new THREE.BoxGeometry(0.12, 0.11, 1.64), stone, -1.14, 0.65, 0)
  add(new THREE.BoxGeometry(0.14, 0.51, 0.14), stone, -1.14, 0.575, 0)

  const poleHeight = 9.3
  const poleBase = 0.51
  add(new THREE.CylinderGeometry(0.047, 0.12, poleHeight, 12), steel, 0, poleBase + poleHeight / 2, 0)
  add(new THREE.SphereGeometry(0.079, 12, 8), steel, 0, poleBase + poleHeight, 0)

  const flagWidth = 2.4
  const flagHeight = 1.6
  const geometry = new THREE.PlaneGeometry(flagWidth, flagHeight, 24, 8)
  geometry.translate(flagWidth / 2, 0, 0)
  geometry.computeBoundingSphere()
  geometry.boundingSphere!.radius += 0.4
  const cloth = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    map: flagTexture(),
    side: THREE.DoubleSide,
    roughness: 0.92,
  }))
  cloth.position.set(0.046, poleBase + poleHeight - 0.18 - flagHeight / 2, 0)
  group.add(cloth)

  const positions = geometry.getAttribute('position') as THREE.BufferAttribute
  const rest = positions.clone()
  positions.setUsage(THREE.DynamicDrawUsage)

  function wave(time: number): void {
    for (let i = 0; i < positions.count; i++) {
      const y = rest.getY(i)
      // The translated Float32 position at the hoist can be just below
      // zero. Use the exact [0, 1] texture coordinate for fractional powers.
      const span = geometry.attributes.uv.getX(i)
      const phase = span * 8 + y * 0.85 - time * 0.006
      const billow = 0.24 * Math.sin(phase) + 0.08 * Math.sin(phase * 1.7 + time * 0.003)
      positions.setY(i, y - 0.12 * span ** 2 + 0.045 * span * Math.cos(phase))
      positions.setZ(i, span ** 0.85 * billow)
    }
    positions.needsUpdate = true
    geometry.computeVertexNormals()
  }

  wave(0)
  return { cloth, wave }
}
