import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'
import { details } from './detailGeometry'

// Horizontal sections, in metres: elevation, half width, front and back.
// +Z faces the school. The bronze and plinth share the pavilion's local axes.
type Section = [number, number, number, number]
type Point3 = [number, number, number]
const v = (p: Point3) => new THREE.Vector3(...p)

function sculpture() {
  const metal = details()
  const bronze = '#797572', shadow = '#5a5555', highlight = '#968d82', hair = '#514d4e'

  function form(rows: Section[], color: string, sides = 24, face = false) {
    const vertices: number[] = [], triangles: number[] = []
    for (const [k, [y, w, front, back]] of rows.entries()) {
      for (let i = 0; i < sides; i++) {
        const a = i * Math.PI * 2 / sides
        const x = w * Math.sin(a)
        const c = Math.cos(a)
        let z = (front + back + (front - back) * c) / 2
        if (face && c > 0) {
          const bump = (cx: number, cy: number, sx: number, sy: number) =>
            Math.exp(-(((Math.abs(x) - cx) / sx) ** 2 + ((y - cy) / sy) ** 2))
          z += c * (0.016 * bump(0.08, 1.513, 0.05, 0.031) - 0.019 * bump(0.062, 1.56, 0.04, 0.021)
            + 0.019 * bump(0.059, 1.592, 0.051, 0.025) + 0.018 * bump(0, 1.535, 0.026, 0.074)
            - 0.009 * bump(0.077, 1.439, 0.03, 0.048))
        }
        vertices.push(x, y, z)
        if (k > 0) {
          const b = (k - 1) * sides
          const m = b + i, n = b + (i + 1) % sides
          triangles.push(m, n, m + sides, n, n + sides, m + sides)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    g.setIndex(triangles)
    g.computeVertexNormals()
    metal.part(g, color)
  }
  function line(points: Point3[], radius: number, shade: string, taper = 0.75) {
    const path = new THREE.CatmullRomCurve3(points.map(v))
    const tube = new THREE.TubeGeometry(path, 8, radius, 6)
    const pos = tube.getAttribute('position')
    const p = new THREE.Vector3()
    for (let i = 0; i <= 8; i++) {
      const center = path.getPointAt(i / 8)
      for (let j = i * 7; j < (i + 1) * 7; j++) {
        p.fromBufferAttribute(pos, j).lerp(center, taper * (i / 8) ** 2)
        pos.setXYZ(j, p.x, p.y, p.z)
      }
    }
    metal.part(tube, shade)
  }

  // Sloping shoulder line, robe, collar and neck.
  form([[1.102, 0.355, 0.175, -0.171], [1.132, 0.367, 0.181, -0.176], [1.22, 0.373, 0.161, -0.163],
    [1.264, 0.344, 0.145, -0.155], [1.317, 0.215, 0.128, -0.14], [1.375, 0.134, 0.104, -0.132],
    [1.486, 0.116, 0.106, -0.118], [1.5, 0, 0, 0]], shadow, 32)
  form([[1.356, 0.085, 0.136, -0.079], [1.401, 0.111, 0.16, -0.11], [1.445, 0.129, 0.16, -0.129],
    [1.477, 0.137, 0.159, -0.136], [1.51, 0.146, 0.16, -0.151], [1.536, 0.148, 0.157, -0.161],
    [1.555, 0.144, 0.156, -0.166], [1.571, 0.143, 0.156, -0.168], [1.59, 0.146, 0.16, -0.168],
    [1.608, 0.147, 0.159, -0.165], [1.632, 0.148, 0.157, -0.161], [1.671, 0.145, 0.151, -0.154],
    [1.714, 0.134, 0.135, -0.15], [1.749, 0.111, 0.101, -0.135], [1.774, 0.06, 0.043, -0.124],
    [1.776, 0, -0.05, -0.05]], bronze, 40, true)
  // Swept-back hair, crown and the ridge across its top.
  form([[1.369, 0.081, -0.069, -0.129], [1.475, 0.147, -0.012, -0.196],
    [1.59, 0.167, 0.061, -0.204], [1.686, 0.159, 0.089, -0.192],
    [1.738, 0.141, 0.118, -0.161], [1.772, 0.108, 0.085, -0.144], [1.78, 0, 0, 0]], hair)
  form([[1.749, 0.118, 0.083, -0.137], [1.781, 0.131, 0.079, -0.145],
    [1.815, 0.102, 0.046, -0.116], [1.823, 0, -0.03, -0.03]], shadow, 12)
  line([[-0.14, 1.786, 0.04], [0, 1.798, 0.055], [0.14, 1.788, 0.034]], 0.014, bronze, 0)
  form([[1.474, 0.013, 0.175, 0.146], [1.495, 0.031, 0.215, 0.135],
    [1.514, 0.028, 0.218, 0.132], [1.562, 0.015, 0.182, 0.14], [1.597, 0.008, 0.17, 0.148]], bronze, 14)

  for (const side of [-1, 1]) {
    const p = (x: number, y: number, z: number): Point3 => [side * x, y, z]
    const relief = (x: number, y: number, z: number, w: number, h: number, d: number, shade: string) =>
      metal.part(new THREE.SphereGeometry(1, 10, 7).scale(w, h, d).translate(x * side, y, z), shade)
    relief(0.152, 1.509, 0.006, 0.029, 0.061, 0.033, bronze)
    relief(0.162, 1.515, 0.033, 0.013, 0.032, 0.008, shadow)
    line([p(0.129, 1.58, -0.046), p(0.157, 1.576, -0.087), p(0.222, 1.522, -0.149)], 0.034, hair, 0.94)
    relief(0.028, 1.494, 0.174, 0.019, 0.014, 0.021, bronze)
    relief(0.022, 1.486, 0.191, 0.009, 0.005, 0.005, shadow)
    line([p(0.012, 1.592, 0.176), p(0.066, 1.612, 0.155), p(0.115, 1.594, 0.104)], 0.008, shadow)
    line([p(0.021, 1.558, 0.159), p(0.057, 1.57, 0.147), p(0.101, 1.558, 0.119)], 0.007, highlight)
    line([p(0.023, 1.554, 0.16), p(0.056, 1.558, 0.151), p(0.099, 1.557, 0.12)], 0.0042, '#393533')
    relief(0.059, 1.561, 0.145, 0.008, 0.007, 0.006, '#3a3534')
    line([p(0.03, 1.54, 0.16), p(0.063, 1.539, 0.151), p(0.116, 1.551, 0.104)], 0.004, bronze)
    line([p(0.042, 1.49, 0.169), p(0.065, 1.469, 0.151), p(0.09, 1.413, 0.118)], 0.006, highlight)
    line([p(0.01, 1.47, 0.176), p(0.055, 1.454, 0.166), p(0.082, 1.426, 0.151),
      p(0.096, 1.349, 0.163)], 0.018, shadow)
    line([p(0.013, 1.482, 0.189), p(0.063, 1.461, 0.177), p(0.098, 1.415, 0.156)], 0.005, bronze)
    // Broad crossed lapels with a fine raised line along their inner edge.
    line([p(0.126, 1.391, 0.008), p(0.18, 1.335, 0.055), p(0.117, 1.232, 0.151),
      p(-0.033, 1.113, 0.175)], 0.025, bronze, 0.46)
    line([p(0.2, 1.307, 0.043), p(0.177, 1.25, 0.125), p(0.018, 1.114, 0.185)], 0.009, highlight)
    line([p(0.314, 1.252, 0.07), p(0.254, 1.182, 0.129), p(0.186, 1.115, 0.158)], 0.013, '#695d54')
  }
  for (let i = 0; i < 2; i++) {
    const y = 1.64 + i * 0.025
    line([[-0.084, y, 0.123], [0, y - 0.01, 0.156 - i * 0.004], [0.084, y, 0.123]], 0.0025, '#6b6159')
  }
  // A continuous chin casting behind the curved, tapering beard locks.
  form([[1.166, 0.006, 0.205, 0.192], [1.249, 0.052, 0.216, 0.132], [1.339, 0.09, 0.191, 0.088],
    [1.405, 0.106, 0.172, 0.035], [1.431, 0.088, 0.152, 0.078]], hair)
  for (let i = -7; i <= 7; i++) {
    const t = i / 7
    const depth = Math.sqrt(1 - 0.91 * t * t)
    const wave = Math.sin(4 * i)
    line([[t * 0.103, 1.42, 0.094 + depth * 0.075], [t * 0.091 + wave * 0.006, 1.381, 0.115 + depth * 0.078],
      [t * 0.089 - 0.009, 1.329 + 0.015 * wave, 0.127 + depth * 0.081],
      [t * 0.064 + 0.011 * Math.sin(i), 1.271, 0.144 + depth * 0.075],
      [t * 0.042 - 0.012, 1.144 + Math.abs(t) * 0.104 + 0.025 * wave, 0.198 + 0.012 * depth]],
    0.013, ['#635e5b', '#555152', '#68615e'][(i + 7) % 3], 0.96)
  }
  line([[-0.057, 1.431, 0.146], [0, 1.437, 0.164], [0.057, 1.431, 0.146]], 0.005, '#443633')
  const mesh = metal.mesh()
  // Slight variation in the casting catches light at close range. Sample
  // positions, so that vertices shared by adjacent triangles get equal wear.
  const positions = mesh.geometry.getAttribute('position')
  const tints = mesh.geometry.getAttribute('color')
  const tint = new THREE.Color()
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    const wear = Math.sin(316 * x + 134 * y) * Math.cos(374 * z - 163 * y)
    tint.fromBufferAttribute(tints, i).multiplyScalar(1.16 + wear * 0.37)
    tints.setXYZ(i, tint.r, tint.g, tint.b)
  }
  mesh.material.roughness = 0.43
  mesh.material.metalness = 0.18
  return mesh
}

export function zuChongzhi() {
  const plinth = details()
  plinth.box(0, 0.151, 0, 0.685, 0.118, 0.509, '#4b4645')
  plinth.box(0, 0.645, 0, 0.592, 0.918, 0.444, '#484442')
  plinth.box(0, 1.093, 0, 0.612, 0.03, 0.46, '#645c56')
  // Inner casting keeps the silhouette when the head spans just a pixel.
  plinth.part(new THREE.CylinderGeometry(0.112, 0.34, 0.22, 10).scale(1, 1, 0.47).translate(0, 1.216, 0), '#514740')
  plinth.part(new THREE.SphereGeometry(1, 8, 6).scale(0.118, 0.254, 0.129).translate(0, 1.545, -0.013), '#514740')
  const base = plinth.mesh()
  base.material.roughness = 0.38
  // Only the columns of incised strokes are visible in the alumni photograph.
  const inscription = canvasTexture((ctx) => {
    const random = seeded(314159)
    ctx.fillStyle = '#454140'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 15 - i % 3; j++) {
        ctx.fillStyle = 'rgba(192,182,156,' + (0.11 + random() * 0.24) + ')'
        for (let k = 0; k < 10; k++) ctx.fillRect(14 + i * 30 + random() * 12, 8 + j * 15 + random() * 8, 1 + random() * 5, 1.1)
      }
    }
  })
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.85), new THREE.MeshStandardMaterial({ map: inscription }))
  panel.position.set(0, 0.652, 0.223)
  const bronze = sculpture()
  base.add(bronze, panel)
  return { base, bronze, panel }
}
