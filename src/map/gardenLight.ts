import * as THREE from 'three'
import { gardenFootprint, toWorld } from '../data/campus'

// Integrate the actual leaf clusters once. Red follows the sun, green sees
// the broader overhead canopy. The shadow map still supplies individual
// gaps, branches, contact shadows and the shadows of buildings.
const size = 512

interface CanopyMap {
  mask: THREE.DataTexture
  origin: THREE.Vector2
  span: THREE.Vector2
  slope: THREE.Vector2
}

export function gardenLight(sun: THREE.Vector3) {
  const bounds = new THREE.Box2().setFromPoints(gardenFootprint.map(p => new THREE.Vector2(...toWorld(p))))
  bounds.expandByScalar(8)
  const span = bounds.getSize(new THREE.Vector2())
  const origin = bounds.min
  const slope = new THREE.Vector2(sun.x / sun.y, sun.z / sun.y)
  let density = new Float32Array(size * size * 2)

  function accumulate(x: number, z: number, radius: number, channel: number, weight: number) {
    const cx = (x - origin.x) * size / span.x - .5
    const cy = (z - origin.y) * size / span.y - .5
    const rx = radius * size / span.x, ry = radius * size / span.y
    const endX = Math.min(size - 1, Math.floor(cx + rx))
    const endY = Math.min(size - 1, Math.floor(cy + ry))
    for (let j = Math.max(0, Math.ceil(cy - ry)); j <= endY; j++) {
      const h = 1 - ((j - cy) / ry) ** 2
      for (let i = Math.max(0, Math.ceil(cx - rx)); i <= endX; i++) {
        const k = h - ((i - cx) / rx) ** 2
        if (k > 0) density[(j * size + i) * 2 + channel] += weight * k * k
      }
    }
  }

  function cover(point: THREE.Vector3, scale: number) {
    const { x, y, z } = point
    if (y < 1.25 || x < origin.x || z < origin.y || x > bounds.max.x || z > bounds.max.y) return
    accumulate(x - slope.x*y, z - slope.y*y, scale * 1.12 + y*.09, 0, .214)
    accumulate(x, z, scale * 1.65 + y*.44, 1, .078)
  }

  function bake(): CanopyMap {
    const pixels = new Uint8Array(density.length)
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const fade = Math.min(1, Math.min(j,i,size-1-j,size-1-i)/24)
        const k = (j * size + i) * 2
        pixels[k] = Math.round(255 * fade * (1 - Math.exp(-density[k])))
        pixels[k+1] = Math.round(255 * fade * (1 - Math.exp(-density[k+1])))
      }
    }
    // The viewer keeps the foliage object and its cover callback alive.
    // Release the 2 MiB accumulation buffer once the trees are in place.
    density = new Float32Array(0)
    const mask = new THREE.DataTexture(pixels, size, size, THREE.RGFormat)
    mask.name = '中心花园 · 树冠遮光'
    mask.generateMipmaps = true
    mask.minFilter = THREE.LinearMipmapLinearFilter
    mask.magFilter = THREE.LinearFilter
    mask.needsUpdate = true
    return { mask, origin, span, slope }
  }
  return { cover, bake }
}

export function shadeGround(mat: THREE.Material, light: CanopyMap, bounce = 1) {
  const { mask, origin, span, slope } = light
  const compile = mat.onBeforeCompile
  const key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + '-garden-light'
  mat.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer)
    shader.uniforms.groundBounce = { value: bounce }
    shader.uniforms.crownMap = { value: mask }
    shader.uniforms.groveBounds = { value: new THREE.Vector4(origin.x, origin.y, span.x, span.y) }
    shader.uniforms.sunSlope = { value: slope }
    shader.fragmentShader = `
      uniform sampler2D crownMap;
      uniform float groundBounce;
      uniform vec4 groveBounds;
      uniform vec2 sunSlope;
    ` + shader.fragmentShader.replace('#include <aomap_fragment>', `
      vec3 groundPoint = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
      vec2 grove = (groundPoint.xz - groveBounds.xy) / groveBounds.zw;
      // Back-project along the sunlight so the penumbra follows raised banks.
      float canopy = texture2D(crownMap, grove - sunSlope * groundPoint.y / groveBounds.zw).r;
      float overhead = texture2D(crownMap, grove).g;
      // Let real gaps in the shadow map reach the path and the water.
      // The large overhead lobe modulates skylight more than direct light.
      float shelter = max(canopy, .71 * overhead);
      reflectedLight.directDiffuse *= 1. - .84 * shelter;
      reflectedLight.directSpecular *= 1. - .83 * shelter;
      reflectedLight.indirectDiffuse *= 1. - vec3(.41,.33,.22)*overhead;
      // Pale paving and reflected light next to the water soften the shade.
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.067,.094,.119) * shelter * groundBounce;
      #include <aomap_fragment>
    `)
  }
}
