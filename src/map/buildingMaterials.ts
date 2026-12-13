import * as THREE from 'three'

export const paint = {
  diningBrick: '#925b4d', studyBrick: '#b77d66', salmonBrick: '#a87264',
  staffBrick: '#b66d49', scienceBrick: '#bb886e',
  granite: '#9c9c98', redGranite: '#954e3e', cement: '#afb2b0', ivory: '#e2e3df',
  lightPanel: '#e0e3de', grayPanel: '#b5b7b6', graphite: '#615f61',
  charcoal: '#444e54', roofMembrane: '#7e837e', grayRoof: '#727b83', flashing: '#cdd3d2',
  foliageRoof: '#526d4c', greenMembrane: '#497e68', silverRoof: '#dce1df',
  glassBlue: '#577987', glassDark: '#384c58', glassReflect: '#7d9aa5',
  anodized: '#99a6aa', darkFrame: '#4a5054', whiteFrame: '#bfc5c5',
  lime: '#a8ac52', copper: '#8f5c50', soot: '#3e454a', terracotta: '#aa715d',
  whiteEnamel: '#e9ebe8', brickRed: '#7c443d', gardenConcrete: '#b9bdb5',
  metalDeck: '#c2c8c4', steelLouver: '#a0a9ab', tealLouver: '#6c888d', polishedStone: '#474044',
} as const

export type BuildingFinish = keyof typeof paint

const brick = new Set<BuildingFinish>(['diningBrick', 'studyBrick', 'salmonBrick', 'staffBrick', 'scienceBrick'])
const mineral = new Set<BuildingFinish>(['granite', 'redGranite', 'cement'])
const membrane = new Set<BuildingFinish>(['roofMembrane', 'grayRoof', 'greenMembrane', 'foliageRoof'])
const panel = new Set<BuildingFinish>(['lightPanel', 'grayPanel'])
export const glazing = new Set<BuildingFinish>(['glassBlue', 'glassDark', 'glassReflect'])

export function canvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, repeats?: [number, number], resolution = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  const size = canvas.width = canvas.height = resolution
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Building textures need a 2D canvas')
  draw(ctx, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  if (repeats) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(1 / repeats[0], 1 / repeats[1])
  }
  return texture
}

export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function masonry(color: string): THREE.Texture {
  return canvasTexture((ctx, size) => {
    const random = seeded(42839)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, size, size)
    const rows = 10
    const columns = 6
    const w = size / columns
    const h = size / rows
    for (let row = 0; row < rows; row++) {
      for (let column = -1; column < columns; column++) {
        const x = (column + (row % 2) / 2) * w
        const y = row * h
        const fade = random() - 0.5
        ctx.fillStyle = fade > 0 ? '#edd9d3' : '#442e2a'
        ctx.globalAlpha = Math.abs(fade) * 0.17
        ctx.fillRect(x, y, w, h)
        ctx.globalAlpha = 0.41
        ctx.fillStyle = '#d6c4b4'
        ctx.fillRect(x, y, w, 1.95)
        ctx.fillRect(x, y, 1.4, h)
      }
    }
    ctx.globalAlpha = 1
  }, [1.47, 0.79])
}

function grain(color: string, seams: boolean, fine: boolean): THREE.Texture {
  return canvasTexture((ctx, size) => {
    const random = seeded(127)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 5400; i++) {
      const x = random() * size
      const y = random() * size
      ctx.fillStyle = i % 2 ? '#f6f3ec' : '#282823'
      ctx.globalAlpha = (fine ? 0.14 : 0.21) * random()
      ctx.fillRect(x, y, 0.4 + random() * 2.0, 0.4 + random() * 2.0)
    }
    if (seams) {
      ctx.fillStyle = '#5b615d'
      ctx.globalAlpha = 0.28
      ctx.fillRect(0, 0, size, 1.55)
      ctx.fillRect(0, 0, 1.75, size)
    }
    ctx.globalAlpha = 1
  }, seams ? [1.32, 0.9] : [2.75, 2.75])
}

function roofCover(color: string): THREE.Texture {
  return canvasTexture((ctx, size) => {
    const random = seeded(284)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 4; i++) {
      const x = i * size / 4
      ctx.fillStyle = i % 2 ? '#ffffff03' : '#00000003'
      ctx.fillRect(x, 0, size / 4, size)
      ctx.fillStyle = '#24272738'
      ctx.fillRect(x, 0, 1.5, size)
      ctx.fillRect(x, Math.floor(random() * size), size / 4, 1)
      ctx.fillStyle = '#ffffff30'
      ctx.fillRect(x + 1.5, 0, 1, size)
    }
  }, [5.2, 7.2])
}

function stoneCladding(): THREE.Texture {
  return canvasTexture((ctx, size) => {
    const random = seeded(42)
    const light = ctx.createLinearGradient(0, 0, 0, size)
    light.addColorStop(0, '#685d62')
    light.addColorStop(0.47, '#463c40')
    light.addColorStop(0.68, '#382d32')
    light.addColorStop(1, '#534549')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 9500; i++) {
      ctx.fillStyle = i % 3 ? '#100c101a' : '#fff4ef1f'
      ctx.fillRect(random() * size, random() * size, random() * 1.6, random() * 2)
    }
    for (let i = 0; i < 6; i++) {
      const y = i * size / 6
      ctx.fillStyle = '#21191d'
      ctx.fillRect(0, y, size, 1)
      ctx.fillStyle = '#afa5a89c'
      ctx.fillRect(0, y + 1, size, 0.75)
    }
    ctx.fillStyle = '#150f15a6'
    ctx.fillRect(0, 0, 1.6, size)
  }, [1.66, 2.74])
}

function glass(color: string): THREE.Texture {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, size, size)
    const reflection = ctx.createLinearGradient(0, 0, size * 0.5, size)
    reflection.addColorStop(0, 'rgba(213,233,235,0.38)')
    reflection.addColorStop(0.34, 'rgba(190,213,228,0.12)')
    reflection.addColorStop(0.67, 'rgba(35,46,49,0.20)')
    reflection.addColorStop(1, 'rgba(45,56,57,0.44)')
    ctx.fillStyle = reflection
    ctx.fillRect(0, 0, size, size)
    // A shaded head and jambs give a recessed reveal without four extra
    // blocks per window. Keep the reflected sky lighter above the transom.
    for (const extent of [[0, 33], [17, 0]]) {
      const shade = ctx.createLinearGradient(0, 0, extent[0], extent[1])
      shade.addColorStop(0, 'rgba(9,21,31,0.68)')
      shade.addColorStop(1, 'rgba(9,21,31,0)')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, size, size)
    }
    ctx.fillStyle = '#e1eff419'
    ctx.fillRect(0, size * 0.21, size, 3)
    ctx.fillStyle = '#c5dce012'
    ctx.fillRect(0, size * 0.8, size, size * 0.2)
  })
}

export function createBuildingMaterials() {
  const materials = new Map<BuildingFinish, THREE.MeshStandardMaterial>()
  return (key: BuildingFinish): THREE.MeshStandardMaterial => {
    let material = materials.get(key)
    if (material) return material
    const color = paint[key]
    let map: THREE.Texture | undefined
    if (brick.has(key)) map = masonry(color)
    else if (panel.has(key)) map = grain(color, true, true)
    else if (mineral.has(key)) map = grain(color, false, false)
    else if (membrane.has(key)) map = roofCover(color)
    else if (key === 'polishedStone') map = stoneCladding()
    else if (glazing.has(key)) map = glass(color)
    material = new THREE.MeshStandardMaterial({
      color: map ? '#ffffff' : color,
      map: map ?? null,
      roughness: glazing.has(key) ? 0.32 : key === 'flashing' || key === 'polishedStone' || key === 'redGranite' ? 0.53 : 0.87,
      side: THREE.DoubleSide,
    })
    material.name = key
    materials.set(key, material)
    return material
  }
}
