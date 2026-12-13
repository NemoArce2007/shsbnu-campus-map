import * as THREE from 'three'
import { mapBounds, toWorld, type Point } from '../data/campus'
import { meadow } from './naturalTextures'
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
    fade.addColorStop(0, 'rgba(0,0,0,0.76)')
    fade.addColorStop(.16, 'rgba(0,0,0,.47)')
    fade.addColorStop(0.34, 'rgba(0,0,0,0.33)')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = fade
    ctx.fillRect(x - radius, z - radius, radius * 2, radius * 2)
  }
  // Local contact and wear around the separate stone treads.
  function tread(at: Point, yaw: number) {
    ctx.save()
    ctx.translate(...toWorld(at))
    ctx.rotate(-yaw)
    ctx.scale(.47,.78)
    const shadow = ctx.createRadialGradient(0,0,.31,0,0,1)
    shadow.addColorStop(0, 'rgba(0,0,0,.73)')
    shadow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = shadow
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  return { mask, ring, spot, tread }
}

export function landscapeMaterials() {
  const random = seeded(28719)
  function grain(ctx: CanvasRenderingContext2D, size: number, length: number) {
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = i % 2 ? '#27271824' : '#ffffea23'
      ctx.fillRect(random() * size, random() * size, 0.5 + random(), 1 + random() * length)
    }
  }
  const lawn = meadow()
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
  // Brush-finished granite. The treads use local 0–1 UVs on each face.
  const granite = canvasTexture((ctx, size) => {
    ctx.fillStyle = '#f4efe7'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 4800; i++) {
      ctx.fillStyle = i % 2 ? '#656a7b43' : '#b3ae9974'
      ctx.fillRect(random()*size, random()*size, .8+random(), 1 + 4*random())
    }
    grain(ctx,size,1.2)
  })
  const square = paving(true)
  const stone = paving(false)
  // Narrow, staggered stone courses leading to the bridge.
  const gardenTiles = canvasTexture((ctx, size) => {
    ctx.fillStyle = '#72787c'
    ctx.fillRect(0, 0, size, size)
    const w = size / 6, h = size / 12
    for (let j = 0; j < 12; j++) {
      for (let i = -1; i < 6; i++) {
        const tone = 221 + Math.round(26 * random())
        ctx.fillStyle = `rgb(${tone-4},${tone-2},${tone})`
        ctx.fillRect((i + (j % 2) * .5) * w + .8, j*h + .8, w - 1, h - 1)
      }
    }
    grain(ctx, size, .9)
  }, [1.69, 1.77], 512)
  // In (x, -z) UV space this runs across the north bridge approach.
  gardenTiles.rotation = Math.atan2(4, 27)
  // Vary the rubber at a much larger scale than the flecks in the surface.
  const rubber = canvasTexture((ctx, size) => {
    ctx.fillStyle = '#f5eeeb'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 170; i++) {
      const x = random()*size, y = random()*size, r = 3 + 38*random()
      const wash = ctx.createRadialGradient(x, y, 0, x, y, r)
      wash.addColorStop(0, i % 2 ? '#fff8c639' : '#421b221e')
      wash.addColorStop(1, '#ffffff00')
      ctx.fillStyle = wash
      ctx.fillRect(x-r,y-r,2*r,2*r)
    }
    grain(ctx, size, 1)
  }, [11,11], 512)
  const shade = groundShade()
  function apply(key: string, mat: THREE.MeshStandardMaterial) {
    if (['park', 'parkDark', 'golfFringe', 'golfTurf', 'turf1', 'turf2'].includes(key)) {
      mat.map = lawn
      // A rotated, finer second frequency breaks repetition across large pitches.
      mat.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec3 clump = texture2D(map,mat2(3.26,1.48,-1.48,3.26)*vMapUv).rgb;
          diffuseColor.rgb *= .64 + .61 * clump;
        `)
      }
    }
    if (['campus', 'forecourt', 'path'].includes(key)) mat.map = stone
    if (key === 'gardenPaving') mat.map = gardenTiles
    if (['street', 'avenue', 'court', 'courtKey', 'badminton'].includes(key)) mat.map = grit
    if (key === 'trackEdge' || key === 'track') mat.map = rubber
    if (key === 'plaza') mat.map = square
    if (mat.map) mat.aoMap = shade.mask
    if (key === 'footstep') {
      mat.map = granite
      mat.bumpMap = granite
      mat.bumpScale = .0016
    }
  }
  return { apply, shade }
}
