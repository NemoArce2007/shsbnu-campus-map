import * as THREE from 'three'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { mottoStonePosition, sailsPosition } from '../data/campus'
import { atHeight } from './geometry'

// The four columns are read top to bottom, starting on the right.
function inscriptionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 320
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '500 116px "KaiTi", "STKaiti", "Noto Serif SC", serif'
  const rows = ['方質博篤', '正朴學志']
  rows.forEach((row, line) => [...row].forEach((glyph, column) => {
    const x = 131 + column * 165
    const y = 84 + line * 140 + (column % 2) * 4
    ctx.fillStyle = 'rgba(45, 67, 49, 0.63)'
    ctx.fillText(glyph, x + 1, y + 2)
    ctx.fillStyle = '#428059'
    ctx.fillText(glyph, x, y)
  }))
  ctx.strokeStyle = '#914c3b'
  ctx.lineWidth = 2.5
  ctx.strokeRect(9, 242, 25, 25)
  ctx.strokeRect(14, 247, 15, 15)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function grainTexture(noise: ImprovedNoise): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(canvas.width, canvas.height)
  for (let row = 0; row < canvas.height; row++) {
    const polar = Math.PI * (row + 0.5) / canvas.height
    const radius = Math.sin(polar)
    const y = 0.8 * Math.cos(polar)
    for (let col = 0; col < canvas.width; col++) {
      const angle = 2 * Math.PI * (col + 0.5) / canvas.width
      const x = 2.09 * radius * Math.cos(angle)
      const z = 0.77 * radius * Math.sin(angle)
      const variation = noise.noise(x * 24, y * 25, z * 25)
      const grains = noise.noise(x * 73, y * 70, z * 70)
      const value = 220 + variation * 49 + grains * 64
      const index = (row * canvas.width + col) * 4
      pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = value
      pixels.data[index + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createMottoStone() {
  const group = new THREE.Group()
  const geometry = new THREE.SphereGeometry(1, 72, 48)
  const vertices = geometry.getAttribute('position')
  const colors = new Float32Array(vertices.count * 3)
  const noise = new ImprovedNoise()
  const granite = new THREE.Color('#848379')
  const sandstone = new THREE.Color('#b9a689')
  const paleVein = new THREE.Color('#dfd0b6')
  const color = new THREE.Color()
  const round = (value: number, exponent: number) => Math.sign(value) * Math.abs(value) ** exponent

  for (let i = 0; i < vertices.count; i++) {
    const x = 2.09 * round(vertices.getX(i), 0.82)
    const y = 0.76 + 0.79 * round(vertices.getY(i), 0.62) - 0.048 * x
    const z = 0.77 * round(vertices.getZ(i), 0.58)
    const warp = x + 0.18 * y + 0.24 * noise.noise(x * 1.5, y * 1.85, z * 1.4)
    const weathering = noise.noise(warp * 4.1, y * 2.4, z * 2.8)
    const roughness = noise.noise(x * 13.2, y * 14.7, z * 13.8)
    const broadVein = Math.exp(-((warp + 0.54) ** 2) / 0.054)
    const seams = THREE.MathUtils.smoothstep(Math.sin(warp * 13.8 + y * 1.25), 0.67, 1)
    const shoulder = 0.061 * Math.exp(-((x + 0.65) ** 2) / 0.55)
    // Bed the underside into the lawn without lowering the carved face.
    const bedding = .19 * (1 - THREE.MathUtils.smoothstep(y, .16, .49))
    vertices.setXYZ(i, x + weathering * 0.061,
      Math.max(-0.025, y + weathering * 0.084 + roughness * 0.019 + shoulder - 0.028 * Math.cos(x * 4.9) - bedding),
      z + weathering * 0.084 + roughness * 0.019)
    color.copy(granite).lerp(sandstone, THREE.MathUtils.clamp(0.45 + weathering * 0.55 + roughness * 0.52, 0, 1))
    color.lerp(paleVein, THREE.MathUtils.clamp(broadVein * 0.68 + seams * (0.22 + weathering * 0.22), 0, 1))
    color.toArray(colors, i * 3)
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const grain = grainTexture(noise)
  const rock = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.98, map: grain, bumpMap: grain, bumpScale: 0.021,
  }))
  rock.castShadow = rock.receiveShadow = true
  group.add(rock)
  const engravedFace = new DecalGeometry(rock, new THREE.Vector3(0.59, 0.82, 0.71), new THREE.Euler(), new THREE.Vector3(1.89, 0.77, 0.48))
  const lettering = new THREE.Mesh(engravedFace, new THREE.MeshStandardMaterial({
    map: inscriptionTexture(), transparent: true, depthWrite: false, roughness: 0.95,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }))
  lettering.receiveShadow = true
  group.add(lettering)
  return { group, rock }
}

const leadingEdge = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.19, 1, 0.09), new THREE.Vector3(0.035, 0.8, 0.02), new THREE.Vector3(0, 0.55, 0.13),
  new THREE.Vector3(0.12, 0.28, 0.35), new THREE.Vector3(0.39, 0, 0.62),
])
const trailingEdge = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.19, 1, 0.09), new THREE.Vector3(0.21, 0.79, -0.05), new THREE.Vector3(0.33, 0.58, -0.07),
  new THREE.Vector3(0.59, 0.40, 0.10), new THREE.Vector3(1, 0.27, 0.45),
])

function createSails() {
  const pieces: THREE.BufferGeometry[] = []
  function tube(points: THREE.Vector3[], radius: number, segments: number): void {
    pieces.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 6, false))
  }
  const profiles = [
    { x: -2.03, y: 0, z: 0.14, width: 1.61, height: 1.99, depth: 0.83, yaw: -0.22, rows: 12, ribs: 9 },
    { x: -0.68, y: 0, z: -0.05, width: 2.72, height: 3.52, depth: 1.12, yaw: 0.10, rows: 22, ribs: 15 },
    { x: -0.20, y: 2.36, z: -0.58, width: 1.36, height: 1.48, depth: 0.64, yaw: -0.29, rows: 11, ribs: 8 },
  ]
  for (const { x, y, z, width, height, depth, yaw, rows, ribs } of profiles) {
    const offset = new THREE.Vector3(x, y, z)
    const up = new THREE.Vector3(0, 1, 0)
    function panelPoint(across: number, down: number, spacing = 0): THREE.Vector3 {
      const point = leadingEdge.getPoint(down).lerp(trailingEdge.getPoint(down), across)
      const cupping = Math.sin(Math.PI * across) * down
      point.set(point.x * width, (point.y - 0.043 * cupping) * height, (point.z - 0.39 * cupping) * depth + spacing)
      return point.applyAxisAngle(up, yaw).add(offset)
    }
    for (let rib = 0; rib <= ribs; rib++) {
      const border = rib === 0 || rib === ribs
      tube(Array.from({ length: 15 }, (_, row) => panelPoint(rib / ribs, row / 14)), border ? 0.034 : 0.015, 19)
    }
    for (let row = 1; row <= rows; row++) {
      tube(Array.from({ length: 7 }, (_, rib) => panelPoint(rib / 6, row / rows)), row === rows ? 0.032 : 0.014, 9)
    }
    tube(Array.from({ length: 15 }, (_, row) => panelPoint(0, row / 14, -0.095)), 0.025, 19)
    for (let rung = 1; rung <= 10; rung++) {
      tube([panelPoint(0, rung / 10), panelPoint(0, rung / 10, -0.095)], 0.014, 1)
    }
  }

  // Paired rails form the small ladder frames visible across the open panels.
  for (const [start, end] of [
    [new THREE.Vector3(-2.25, 1.25, 0.26), new THREE.Vector3(2.32, 0.10, 0.51)],
    [new THREE.Vector3(-1.17, 2.49, -0.18), new THREE.Vector3(0.98, 2.85, -0.40)],
  ]) {
    const separation = new THREE.Vector3(0, 0.085, 0.025)
    tube([start, end], 0.023, 1)
    tube([start.clone().add(separation), end.clone().add(separation)], 0.023, 1)
    const rungCount = Math.ceil(start.distanceTo(end) / 0.20)
    for (let i = 0; i <= rungCount; i++) {
      const rung = start.clone().lerp(end, i / rungCount)
      tube([rung, rung.clone().add(separation)], 0.014, 1)
    }
  }

  const geometry = mergeGeometries(pieces)!
  pieces.forEach((piece) => piece.dispose())
  const sails = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: '#bcc3bf', roughness: 0.36, metalness: 0.46,
  }))
  sails.castShadow = sails.receiveShadow = true
  return sails
}

export function addGardenMonuments(parent: THREE.Group, mark: (mesh: THREE.Object3D, id: string) => void): void {
  const { group, rock } = createMottoStone()
  group.position.copy(atHeight(mottoStonePosition, 0.12))
  group.rotation.y = Math.PI + 0.12
  parent.add(group)
  mark(rock, 'motto-stone')

  const sails = createSails()
  sails.position.copy(atHeight(sailsPosition, 0.14))
  sails.rotation.y = -0.09
  parent.add(sails)
  mark(sails, 'three-sails')
}
