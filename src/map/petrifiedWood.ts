import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'

// Two different mineral colours, a broken upper surface and an inclined
// marker. The photograph doesn't resolve the inscription or the exact site.
function mineralTexture() {
  return canvasTexture((ctx, size) => {
    const random = seeded(63021)
    const w = size / 2
    for (let i = 0; i < 2; i++) {
      ctx.save()
      ctx.translate(w * i, 0)
      ctx.beginPath()
      ctx.rect(0, 0, w, w)
      ctx.clip()
      const stone = i ? ['#5d5048', '#413c39', '#a18566', '#dac6a1', '#c7b59a']
        : ['#b79a84', '#a17056', '#866656', '#d4cdbb', '#cec7b5']
      ctx.fillStyle = stone[0]
      ctx.fillRect(0, 0, w, w)
      // Broad exposed patches run across the grain of the broken right trunk.
      for (let k = 0; k < 32; k++) {
        const x = k < 11 ? w * 0.5 : random() * w
        const y = random() * w
        ctx.fillStyle = i && k < 11 ? '#342e2db8' : stone[k % 5]
        const rx = 10 + random() * 23, ry = 45 + random() * 104
        ctx.beginPath()
        for (let j = 0; j < 36; j++) {
          const angle = j * Math.PI / 18
          const r = 0.61 + 0.58 * random()
          ctx.lineTo(x + Math.cos(angle) * rx * r + 7 * Math.sin(angle * 2), y + Math.sin(angle) * ry * r)
        }
        ctx.fill()
      }
      for (let k = 0; k < 1700; k++) {
        const x = random() * w
        const y = random() * w
        const length = w * (0.06 + random() * 0.6)
        ctx.lineWidth = k < 55 ? 6 + random() * 19 : 0.6 + random() * 3.2
        ctx.globalAlpha = 0.08 + random() * 0.26
        const vein = Math.sin(x * 0.028 + y * 0.006) - Math.cos(x * 0.066)
        ctx.strokeStyle = stone[vein > 0.2 ? 3 + (k % 2) : k % 3]
        ctx.beginPath()
        for (let j = 0; j <= 12; j++) {
          const t = y + length * (j / 12 - 0.5)
          ctx.lineTo(x + 5 * Math.sin(x * 0.07 + t * 0.025) + random() * 3, t)
        }
        ctx.stroke()
      }
      if (i) {
        ctx.globalAlpha = 0.76
        ctx.fillStyle = '#e1cca2b3'
        ctx.beginPath()
        ctx.moveTo(187, 294)
        for (let y = 294; y >= -6; y -= 6) ctx.lineTo(178 + y * 0.16 + random() * 14, y)
        for (let y = 0; y <= 294; y += 6) ctx.lineTo(276 - y * 0.14 + random() * 21, y)
        ctx.fill()
      }
      ctx.restore()
    }
    ctx.fillStyle = '#686e80'
    ctx.fillRect(0, w, w, w)
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 12 - Math.abs(4 - i); j++) {
        ctx.fillStyle = 'rgba(228,224,195,' + (0.27 + random() * 0.39) + ')'
        for (let k = 0; k < 8; k++) ctx.fillRect(62 + i * 32 + random() * 10, w + 294 - j * 19 + random() * 12, random() * 6, 1.4)
      }
    }
    ctx.fillStyle = '#b09479'
    ctx.fillRect(w, w, w, w)
    for (let i = 0; i < 45; i++) {
      ctx.strokeStyle = i % 3 ? '#7d5a4373' : '#decdbaab'
      ctx.beginPath()
      ctx.ellipse(w * 1.5, w * 1.5, 2 + i * 4, 2 + i * 4.25, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (let k = 0; k < size * size / 5; k++) {
      ctx.fillStyle = k % 2 ? '#ffffff1f' : '#190f0a2b'
      ctx.fillRect(random() * size, random() * size, 1.5, 1.5)
    }
  }, undefined, 768)
}

export function petrifiedWood() {
  const vertices: number[] = [], uv: number[] = [], indices: number[] = []
  function trunk(index: number, x: number, z: number, radius: number, height: number) {
    const n = 40
    const rows = 12
    const start = vertices.length / 3
    const lip: number[] = []
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      for (let i = 0; i <= n; i++) {
        const u = i / n
        const a = Math.PI * (2 * u - 1)
        const groove = 0.044 * Math.sin(7 * a + t * 1.6) + 0.029 * Math.cos(13 * a + index)
        const r = radius * (1 + groove - t * (index ? 0.23 : 0.084) + 0.055 * Math.sin(6 * t + a) + 0.014 * Math.cos(45 * t + 5 * a))
        const top = height + 0.016 * Math.cos(6 * a) + (index ? 0.09 : 0.04) * Math.sin(a + 1)
        const px = x + r * Math.sin(a) - index * t * 0.067
        const pz = z + r * Math.cos(a) * (index ? 0.81 : 0.91)
        vertices.push(px, -0.036 + top * t, pz)
        uv.push(index * 0.5 + 0.006 + u * 0.487, 0.507 + 0.486 * t)
        if (j === rows) lip.push(px, top - 0.036, pz)
        if (i < n && j < rows) {
          const k = start + j * (n + 1) + i
          indices.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1)
        }
      }
    }
    const center = vertices.length / 3
    vertices.push(x - index * 0.067, height - 0.063, z, ...lip)
    uv.push(0.75, 0.25)
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (2 * i / n - 1)
      uv.push(0.75 + 0.22 * Math.sin(a), 0.25 + 0.22 * Math.cos(a))
      if (i < n) indices.push(center, center + i + 1, center + i + 2)
    }
  }
  trunk(0, -0.365, 0.13, 0.316, 1.23)
  trunk(1, 0.35, -0.333, 0.325, 1.63)
  const marker = new THREE.Shape()
  marker.moveTo(-0.48, -0.067)
  marker.lineTo(-0.39, 0.44)
  marker.bezierCurveTo(-0.34, 0.87, 0.19, 0.76, 0.31, 0.46)
  marker.lineTo(0.51, -0.07)
  marker.closePath()
  const plate = new THREE.ExtrudeGeometry(marker, { depth: 0.107, bevelSize: 0.024, bevelThickness: 0.024, bevelSegments: 2 })
  const attr = plate.getAttribute('position')
  const offset = vertices.length / 3
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i)
    const grain = Math.sin(52 * x + 12 * y) * Math.cos(13 * x + 39 * y)
    vertices.push(x + 0.282, y + 0.012 * grain, 0.71 + z - y * 0.33)
    uv.push(0.25 + x * 0.429, 0.063 + y * 0.514)
    indices.push(offset + i)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: mineralTexture(), roughness: 0.8 }))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
