import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'
import { details } from './detailGeometry'
import { atHeight } from './geometry'
import type { Point } from '../data/campus'

// Narrow lanceolate leaves carried by pendant whips. A curved strip follows
// each group of shoots, keeping the whole canopy in a single draw call.
function willowLeaves() {
  return canvasTexture((ctx, size) => {
    const random = seeded(4311)
    for (let i = 0; i < 10; i++) {
      const x = (.13 + .74 * random()) * size
      const height = (.51 + random() * .48) * size
      const spread = (.5 - x / size) * .29
      const wave = random() * 6.28
      const at = (u: number) => x + size * (u * spread + .025 * Math.sin(u * 9 + wave))
      ctx.strokeStyle = '#848044'
      ctx.lineWidth = 1.42
      ctx.beginPath()
      for (let j = 0; j <= 32; j++) ctx.lineTo(at(j / 32), j * height / 32)
      ctx.stroke()
      for (let j = 0; j < 52; j++) {
        const u = j / 52
        const length = size * (.025 + .070 * random()) * (1 - u * .24)
        ctx.save()
        ctx.translate(at(u), u * height)
        ctx.rotate((.31 + random() * .66) * (j % 2 ? 1 : -1))
        ctx.fillStyle = ['#e6e9cc', '#a5b494', '#fffed3', '#cecf9b'][j % 4]
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(-.22 * length, .47 * length, 0, length)
        ctx.quadraticCurveTo(.10 * length, .58 * length, 0, 0)
        ctx.fill()
        ctx.restore()
      }
    }
  }, undefined, 512)
}

function trunk() {
  const texture = canvasTexture((ctx, size) => {
    const random = seeded(165)
    ctx.fillStyle = '#625b4e'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 1450; i++) {
      const x = random() * size, y = random() * size
      const end = y + random() * 105 + 10
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + random()*15 - 7, (end + y)*.5, x + random()*9 - 5, end)
      ctx.strokeStyle = i % 2 ? '#1b1a1890' : '#97897163'
      ctx.lineWidth = 1 + 3 * random()
      ctx.stroke()
    }
    ctx.fillStyle = '#d1d1c6ed'
    ctx.fillRect(0, size*.57, size, size*.43)
  }, undefined, 384)
  const geom = new THREE.CylinderGeometry(.21, .3, 2.80, 28, 14)
  const pos = geom.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i) + 1.28
    const angle = Math.atan2(z, x)
    const r = 1 + .065*Math.sin(angle*9 + h) + .18*Math.exp(-h*5)
    pos.setXYZ(i, x*r + .062*h, h, z*r - .015*h)
  }
  geom.computeVertexNormals()
  const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: texture, roughness: .88 }))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function weepingWillow(position: Point, rise: number) {
  const random = seeded(267)
  const tree = new THREE.Group()
  tree.position.copy(atHeight(position, rise))
  const boughs = details()
  const vertices: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = []
  const offset = (a: number, r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
  const fork = offset(-.21, .18, 2.68)
  tree.add(trunk())
  for (let i = 0; i < 7; i++) {
    boughs.rod(offset(i * 2.4, .53, .04), new THREE.Vector3(0, .46, 0), .071, '#857e6c', .134, 7)
  }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4
    const radius = 2.25 + random() * 1.57
    const height = 5.92 + random() * 2.29 - .4 * radius
    const joint = offset(a, radius * .43, 3.39 + random() * .92)
    const apex = offset(a + .27, radius * .8, height)
    boughs.rod(fork, joint, .133, '#69563f', .086, 7)
    boughs.rod(joint, apex, .094, '#604f38', .034, 7)
    for (let j = 0; j < 9; j++) {
      const bearing = a + (random() - .5) * .96
      const reach = radius * (.59 + random() * .68)
      const top = height + .24 * random()
      // Carry lower shoots over the water, leaving clearance above the walk.
      const clearance = Math.cos(bearing) * reach < -1.3 ? 2.44 : 1.09
      const length = Math.min(top - clearance, 2.94 + 2.65 * random())
      const tip = offset(bearing, reach, top)
      boughs.rod(apex, tip, .031, '#756340', .012, 5)
      const width = .38 + random() * .46
      const right = offset(bearing + .4 + 2.4 * random(), width, 0)
      const tint = new THREE.Color(['#6b963c', '#498347', '#82a749', '#739740'][j % 4])
      const first = vertices.length / 3
      for (let k = 0; k <= 6; k++) {
        const t = k / 6
        const slope = Math.pow(t, 1.55)
        const p = offset(bearing + .066 * Math.sin(t * 5), reach + .83 * Math.sin(t * 2.1), top - slope * length)
        const color = tint.clone().multiplyScalar(1.42 - slope * .82)
        for (const s of [-1, 1]) {
          vertices.push(...p.clone().addScaledVector(right, s * (1 - .32 * t)).toArray())
          uv.push((s + 1) / 2, 1 - t)
          colors.push(...color.toArray())
        }
        const l = first + k * 2
        if (k) indices.push(l-2,l-1,l, l,l-1,l+1)
      }
    }
  }
  const shoots = new THREE.BufferGeometry()
  shoots.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  shoots.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  shoots.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  shoots.setIndex(indices)
  shoots.computeVertexNormals()
  const foliage = new THREE.Mesh(shoots, new THREE.MeshLambertMaterial({
    map: willowLeaves(), alphaTest: .32, side: THREE.DoubleSide, vertexColors: true, emissive: '#111a08',
  }))
  foliage.castShadow = foliage.receiveShadow = true
  tree.add(boughs.mesh(), foliage)
  return tree
}
