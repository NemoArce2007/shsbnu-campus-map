import * as THREE from 'three'
import { courtyardLight } from './gardenLight'
import { canvasTexture, seeded } from './buildingMaterials'

// Smooth periodic fields. The last cell interpolates back to the first, so
// streaks and veins can cross UV seams without a border in the mipmaps.
export function field(random: () => number, size: number, nx: number, ny = nx) {
  const grid = Float32Array.from({ length: nx * ny }, () => random() * 2 - 1)
  const smooth = (t: number) => t*t*(3-2*t)
  return (x: number, y: number) => {
    const u = x * nx / size, v = y * ny / size
    const i = Math.floor(u), j = Math.floor(v)
    const x0 = (i % nx + nx) % nx, x1 = (x0 + 1) % nx
    const a = ((j % ny + ny) % ny) * nx, b = (a + nx) % grid.length
    const tx = smooth(u-i), ty = smooth(v-j)
    return (grid[a+x0]*(1-tx) + grid[a+x1]*tx) * (1-ty) + (grid[b+x0]*(1-tx) + grid[b+x1]*tx) * ty
  }
}

export function meadow() {
  const random = seeded(10537)
  return canvasTexture((ctx, size) => {
    const soil = field(random,size,5,7), drift = field(random,size,16,13)
    const clumps = field(random,size,48), moss = field(random,size,118)
    const pixels = ctx.createImageData(size, size)
    const data = pixels.data
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = 4 * (y*size+x)
        const n = clumps(x,y), m = moss(x,y)
        const dryness = soil(x+n*8,y+m*5)*.76 + drift(x,y)*.65 + .38*n + .2*m
        const straw = Math.max(0, dryness-.38)
        const value = 204 + 22*dryness + 21*n + 18*m + 58*(random()-.5)
        data[i] = value + 15*dryness + 49*straw
        data[i+1] = value + 6 - 20*straw
        data[i+2] = value - 12 - 25*dryness + 26*straw
        data[i+3] = 255
      }
    }
    ctx.putImageData(pixels,0,0)
    // Short straw and blade highlights in locally aligned patches.
    for (const color of ['#404c2599','#fcf6bd93','#f2faca85','#42563883']) {
      ctx.strokeStyle = color
      ctx.lineWidth = .92
      ctx.beginPath()
      for (let i = 0; i < 11500; i++) {
        const x = random()*size, y = random()*size
        const yaw = drift(x,y)*4 + 3.6*random()
        const length = 1 + random()*3.6
        ctx.moveTo(x,y)
        ctx.lineTo(x + length*Math.cos(yaw),y + length*Math.sin(yaw))
      }
      ctx.stroke()
    }
  }, [18.7,21.4], 768)
}

// Pack three independent scales into one map shared by all masonry and
// roofing. Each channel covers many repeats of the metric Blender texture.
export function weathering() {
  const random = seeded(761)
  const mask = canvasTexture((ctx, size) => {
    const cloud = field(random,size,7,5), stone = field(random,size,29)
    const runoff = field(random,size,120,5), streak = field(random,size,226,15)
    const pixels = ctx.createImageData(size, size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = 4*(y*size+x)
        const damp = .68*cloud(x,y) + .45*stone(x,y)
        pixels.data[i] = 128 + 117*damp
        pixels.data[i+1] = 228 - 24*damp + 8*random()
        pixels.data[i+2] = 128 + 87*runoff(x,y) + 55*streak(x,y)
        pixels.data[i+3] = 255
      }
    }
    ctx.putImageData(pixels,0,0)
  }, [8.7,9.3], 384)
  mask.colorSpace = THREE.NoColorSpace
  return mask
}

export function weatherSurface(material: THREE.MeshStandardMaterial, mask: THREE.Texture) {
  material.roughnessMap = mask
  const roof = material.name === 'Roofing'
  material.customProgramCacheKey = () => 'weather-' + material.name
  material.onBeforeCompile = shader => {
    shader.fragmentShader = courtyardLight + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      vec3 patina = texture2D(roughnessMap, vRoughnessMapUv).rgb;
      float roughnessFactor = min(1., roughness * (patina.g + .109));
      float wash = patina.r - .5;
      float runoff = patina.b - .5;
      diffuseColor.rgb *= 1. + wash * vec3(.36,.31,.25) + runoff * ${roof ? '.076' : '.22'};
    `).replace('#include <aomap_fragment>', `
      // Direct sunlight, cool skylight on upward planes, and a little warm
      // light reflected from the courtyard. Occlusion is baked in Blender.
      vec3 facadeNormal = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 wp = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
      float elevation = smoothstep(.5, 18., wp.y);
      float sky = mix(elevation, 1., max(0., facadeNormal.y));
      float lowWall = (1.-abs(facadeNormal.y)) * (1.-elevation);
      reflectedLight.indirectDiffuse *= mix(vec3(.48,.56,.68),vec3(.93,1.04,1.14),sky);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.042,.03,.021)*lowWall;
      // Vertical walls looking away from the sun still see the open
      // sky and receive diffuse reflection from the sunlit courtyard.
      // Use the geometric normal so mortar and brick share an exposure.
      vec3 plane = transformDirectionByInverseViewMatrix(nonPerturbedNormal, viewMatrix);
      float openShade = courtyardSky(wp, plane);
      vec3 skylight = mix(vec3(.044,.075,.090), vec3(.65,.73,.81), elevation);
      vec3 courtyard = vec3(.19,.16,.125) * (1. - .54*elevation);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (skylight + courtyard) * openShade;
      reflectedLight.directDiffuse *= vec3(1.135,1.095,1.094);
      #include <aomap_fragment>
    `)
  }
}
