import * as THREE from 'three'
import { mapBounds, toWorld, type Point } from '../data/campus'
import { canvasTexture, seeded } from './buildingMaterials'

// One soft contact mask in map coordinates. ShapeGeometry and ribbons use
// the same metre-based (x, -z) UVs, even across separate paving sections.
function groundShade() {
  const [west, north] = toWorld([mapBounds.west, mapBounds.north])
  const [east, south] = toWorld([mapBounds.east, mapBounds.south])
  const mask = canvasTexture((ctx, size) => {
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, size, size)
    ctx.scale(size / (east - west), size / (south - north))
    ctx.translate(-west, -north)
  }, undefined, 1024)
  mask.colorSpace = THREE.NoColorSpace
  mask.repeat.set(1 / (east - west), 1 / (south - north))
  mask.offset.set(-west / (east - west), south / (south - north))
  const ctx = mask.image.getContext('2d') as CanvasRenderingContext2D
  function ring(points: Point[]) {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(...toWorld(p))
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(0,0,0,0.085)'
    for (const width of [0.6, 1.1, 1.9, 3.1, 5.1]) {
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  function spot(point: Point, radius: number) {
    const [x, z] = toWorld(point)
    const fade = ctx.createRadialGradient(x, z, 0, x, z, radius)
    fade.addColorStop(0, 'rgba(0,0,0,0.58)')
    fade.addColorStop(0.34, 'rgba(0,0,0,0.24)')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = fade
    ctx.fillRect(x - radius, z - radius, radius * 2, radius * 2)
  }
  return { mask, ring, spot }
}

export function landscapeMaterials() {
  const random = seeded(28719)
  function grain(ctx: CanvasRenderingContext2D, size: number, length: number) {
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = i % 2 ? '#27271824' : '#ffffea23'
      ctx.fillRect(random() * size, random() * size, 0.5 + random(), 1 + random() * length)
    }
  }
  const lawn = canvasTexture((ctx, size) => {
    ctx.fillStyle = '#e5e8d6'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 350; i++) {
      ctx.fillStyle = i % 2 ? '#ffffc915' : '#3a5d3312'
      ctx.beginPath()
      ctx.arc(random() * size, random() * size, random() * 19, 0, Math.PI * 2)
      ctx.fill()
    }
    grain(ctx, size, 3)
  }, [7.2, 7.2])
  const grit = canvasTexture((ctx, size) => {
    ctx.fillStyle = '#f4f4f4'
    ctx.fillRect(0, 0, size, size)
    grain(ctx, size, 1)
  }, [3, 3])
  function paving(plaza: boolean) {
    const texture = canvasTexture((ctx, size) => {
      const unit = size / 6
      ctx.fillStyle = '#97948e'
      ctx.fillRect(0, 0, size, size)
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; j++) {
          const tone = 246 - Math.round(random() * 16)
          ctx.fillStyle = 'rgb(' + [tone, tone - 1, tone - 4].join(',') + ')'
          ctx.fillRect(i * unit + 1, j * unit + 1, unit - 1, unit - 1)
        }
      }
      if (plaza) {
        const grid = [0, size / 3, size * 2 / 3]
        ctx.fillStyle = '#af9797'
        for (const pos of grid) {
          ctx.fillRect(pos, 0, 8, size)
          ctx.fillRect(0, pos, size, 8)
        }
        ctx.fillStyle = '#dc483f'
        for (const x of grid) for (const y of grid) ctx.fillRect(x, y, 8, 8)
      }
      grain(ctx, size, 1)
    }, plaza ? [3.6, 3.6] : [3.6, 2.4])
    texture.rotation = -0.058
    return texture
  }
  const square = paving(true)
  const stone = paving(false)
  const gardenTiles = stone.clone()
  gardenTiles.repeat.set(1 / 1.38, 1 / 1.38)
  gardenTiles.needsUpdate = true
  const lake = canvasTexture((ctx, size) => {
    ctx.fillStyle = '#438b8e'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 2300; i++) {
      const x = random() * size
      const y = random() * size
      ctx.fillStyle = i % 2 ? '#0c474e2d' : '#b5e4d937'
      ctx.beginPath()
      ctx.ellipse(x, y, 2 + random() * 16, 0.4 + random() * 1.6, -0.25 + random() * 0.45, 0, Math.PI * 2)
      ctx.fill()
    }
  }, [6, 5])
  const shade = groundShade()
  function apply(key: string, mat: THREE.MeshStandardMaterial) {
    if (['park', 'parkDark', 'golfFringe', 'golfTurf', 'turf1', 'turf2', 'turfEdge'].includes(key)) mat.map = lawn
    if (['campus', 'forecourt', 'path'].includes(key)) mat.map = stone
    if (key === 'gardenPaving') mat.map = gardenTiles
    if (['street', 'avenue', 'trackEdge', 'track', 'court', 'courtKey', 'badminton'].includes(key)) mat.map = grit
    if (key === 'plaza') mat.map = square
    if (key === 'water') {
      mat.color.set('#ffffff')
      mat.roughness = 0.31
      mat.map = lake
    }
    if (mat.map) mat.aoMap = shade.mask
  }
  return { apply, shade }
}
