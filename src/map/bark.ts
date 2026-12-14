import * as THREE from 'three'
import { canvasTexture, seeded } from './buildingMaterials'
import { field } from './naturalTextures'

// A metre of fibrous bark, shared by the willows, garden and avenue. The
// height field is also used for the relief of the limewashed lower trunks.
export function barkMaterial() {
  const random = seeded(2815)
  const bark = canvasTexture((ctx, size) => {
    const bend = field(random,size,6,4), warp = field(random,size,16,11)
    const ridges = field(random,size,42,7), flakes = field(random,size,84,19)
    const grain = field(random,size,133,35)
    const pixels = ctx.createImageData(size,size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x + 10*bend(x,y) + 3*warp(x,y)
        const r = ridges(u,y), m = flakes(u,y)
        const cracks = Math.max(0, -r - .23 + .25*m)
        const value = 213 + 19*r + 12*m + 15*grain(u,y) - 59*cracks + 21*(random()-.5)
        const i = 4*(y*size+x)
        pixels.data[i] = value
        pixels.data[i+1] = value + 2
        pixels.data[i+2] = value - 3
        pixels.data[i+3] = 255
      }
    }
    ctx.putImageData(pixels,0,0)
  }, [1,1], 384)
  const material = new THREE.MeshStandardMaterial({
    map: bark, bumpMap: bark, bumpScale: .009, roughness: .94, vertexColors: true,
  })
  // Limewash fills the shallow grooves in the trunk without hiding its flare.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      float lime = smoothstep(.10, .23, vColor.g);
      diffuseColor *= mix(texture2D(map, vMapUv), vec4(.64,.66,.68,1.), .84 * lime);
    `).replace('#include <aomap_fragment>', `
      // Light scattered by the surrounding leaves picks out the upper
      // forks even when the trunk is backlit. Keep the limewash neutral.
      vec3 world = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
      float bounce = smoothstep(1.15, 3.9, world.y);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.142,.12,.096) * bounce;
      #include <aomap_fragment>
    `)
  }
  return material
}

const up = new THREE.Vector3(0,1,0)
const shell = new THREE.Color('#535355'), paint = new THREE.Color('#a1b7bf')

// Consecutive sections overlap at the forks so that oblique close-ups never
// see an open end. Only mature trunks need a flared base and uneven paint line.
export function branchMesh(material: THREE.MeshStandardMaterial) {
  const xyz: number[] = [], normal: number[] = [], color: number[] = [], uv: number[] = [], index: number[] = []
  function limb(a: THREE.Vector3, b: THREE.Vector3, bottom: number, top: number, whitewash = false) {
    const first = xyz.length / 3
    const length = a.distanceTo(b)
    const axis = b.clone().sub(a).normalize()
    const rot = new THREE.Quaternion().setFromUnitVectors(up, axis)
    const facets = bottom > .105 ? 18 : bottom > .05 ? 7 : 4
    const rings = whitewash ? [0,.14,.32,.65,.91,1] : [0,1]
    const seed = a.x*.47 + a.z*1.41
    const tone = new THREE.Color()
    // Intersect the base with its neighbour. Keep the flare at ground level.
    for (const [row,t] of rings.entries()) {
      const radius = bottom + (top-bottom)*t
      const reach = t*length - (row ? 0 : bottom * .42)
      for (let i = 0; i <= facets; i++) {
        const angle = 2*Math.PI*i/facets
        const n = new THREE.Vector3(Math.cos(angle),0,Math.sin(angle)).applyQuaternion(rot)
        const ridge = (.043*Math.sin(7*angle + seed + t) + .026*Math.cos(angle*5 + t*2))
        const flare = whitewash ? Math.max(.34-t,0)*(.71+.65*Math.sin(angle*5)) : 0
        const r = radius * (1+ridge+flare + (whitewash ? .114*t*t : 0))
        const p = a.clone().addScaledVector(axis, reach).addScaledVector(n,r)
        if (whitewash && t >= .9) p.y += .006*Math.sin(angle*5+seed) - .003
        xyz.push(...p.toArray())
        normal.push(...n.toArray())
        tone.copy(whitewash ? paint : shell).multiplyScalar((1 + .94*ridge)*(whitewash ? .47 + .39*t : .91))
        color.push(...tone.toArray())
        uv.push(i/facets + .1*seed, p.y*.73 + t*.09)
        if (row && i) {
          const k = first + row*(facets+1) + i
          const j = k - facets - 1
          index.push(j-1,k-1,j, j,k-1,k)
        }
      }
    }
  }
  function mesh() {
    const geometry = new THREE.BufferGeometry()
    for (const [name, values] of Object.entries({position: xyz, normal, color, uv})) {
      geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,name === 'uv' ? 2 : 3))
    }
    geometry.setIndex(index)
    const branches = new THREE.Mesh(geometry,material)
    branches.name = '树干与分枝'
    branches.castShadow = branches.receiveShadow = true
    return branches
  }
  return { limb, mesh }
}
