import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Bake the little rigid parts of one landmark together. Repeated colors and
// small changes of section don't create additional materials or draw calls.
export function details() {
  const parts: THREE.BufferGeometry[] = []
  function part(geometry: THREE.BufferGeometry, tint: string) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    const color = new THREE.Color(tint)
    const count = g.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    parts.push(g)
  }

  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, yaw = 0) {
    part(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), color)
  }

  function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: string, top = radius, segments = 6) {
    const axis = b.clone().sub(a)
    const geometry = new THREE.CylinderGeometry(top, radius, axis.length(), segments)
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()))
    geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    part(geometry, color)
  }

  function mesh() {
    const geometry = mergeGeometries(parts)
    const result = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 }))
    result.castShadow = result.receiveShadow = true
    return result
  }
  return { part, box, rod, mesh }
}
