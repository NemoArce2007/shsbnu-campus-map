import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

export const waterLevel = 0.151

// Both pools lie on the same plane. Cache one mirrored scene, then refract
// the reflected image with cross-waves without rendering the campus twice
// on every ripple frame.
export function gardenWater(occlusion: THREE.Texture) {
  const pools: THREE.Mesh[] = []
  const mirror = new Reflector(new THREE.BufferGeometry(), { textureWidth: 640, textureHeight: 480, multisample: 0 })
  mirror.position.y = waterLevel
  mirror.rotation.x = -Math.PI / 2
  mirror.updateMatrixWorld()
  const reflection = (mirror.material as THREE.ShaderMaterial).uniforms
  const clock = { value: 0 }
  const weight = { value: 0 }
  const material = new THREE.MeshStandardMaterial({
    color: '#234f48', roughness: 0.21, aoMap: occlusion,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      waveTime: clock, mirrorWeight: weight, mirrorImage: reflection.tDiffuse, mirrorUV: reflection.textureMatrix,
    })
    shader.vertexShader = 'varying vec3 lakePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n lakePosition = (modelMatrix * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = `
      varying vec3 lakePosition;
      uniform float waveTime, mirrorWeight;
      uniform mat4 mirrorUV;
      uniform sampler2D mirrorImage;
    ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 p = lakePosition.xz;
      float t = waveTime;
      float fine = 1.0 - smoothstep(0.035, 0.125, length(fwidth(p)));
      float swell = sin(dot(p, vec2(1.73, 2.93)) + t * 0.86);
      float wind = cos(dot(p, vec2(-4.3, 1.53)) - t * 1.21);
      vec2 slope = vec2(
        sin(p.x * 7.7 + p.y * 3.4 + 1.8 * wind - t * 1.94) + swell,
        cos(p.y * 12.3 - p.x * 4.1 + 1.9 * swell + t * 2.27) + wind
      ) * vec2(0.014, 0.018);
      slope += fine * vec2(
        cos(p.y * 31.1 + p.x * 14.3 - 2.1 * wind + t * 3.5),
        sin(p.y * 41.3 - p.x * 11.7 + 3.0 * swell - t * 3.9)
      ) * vec2(0.010, 0.013);
      vec3 rippleNormal = normalize(vec3(slope.x, 1., slope.y));
      normal = normalize(mat3(viewMatrix) * rippleNormal);
    `).replace('#include <opaque_fragment>', `
      vec3 eye = normalize(cameraPosition - lakePosition);
      float facing = isOrthographic ? 1.0 : clamp(dot(eye, rippleNormal), 0.0, 1.0);
      vec3 sky = mix(vec3(0.125, 0.25, 0.36), vec3(0.53, 0.68, 0.78), 1.0 - facing);
      vec4 reflected = vec4(0.0);
      if (mirrorWeight > 0.0) {
        vec4 q = mirrorUV * vec4(p.x, -p.y, 0.0, 1.0);
        vec2 bend = (mat3(viewMatrix) * vec3(slope.x, 0., slope.y)).xy;
        // A shallow viewing angle stretches the reflection along the
        // ripples. Blur only the small shared reflection, never the shore.
        vec2 centre = clamp(q.xy / q.w + bend * vec2(.049,.092), .002, .998);
        vec2 spread = vec2(.0029, .0082) * (1. - .8 * facing);
        reflected = .28 * texture2D(mirrorImage, centre);
        reflected += .18 * (texture2D(mirrorImage, centre+spread) + texture2D(mirrorImage, centre-spread));
        spread.x = -spread.x;
        reflected += .18 * (texture2D(mirrorImage, centre+spread) + texture2D(mirrorImage, centre-spread));
      }
      // The sky between the trees remains visible in shallow ripples.
      // Use the reflected scene but soften it with a small angular spread.
      float shoreView = 1. - smoothstep(.15, .62, facing);
      vec3 environment = mix(sky, reflected.rgb, reflected.a * mirrorWeight);
      environment = mix(environment, sky, .031 * shoreView) * vec3(.86, 1.08, 1.18);
      float fresnel = 0.086 + .72 * pow(1.0 - facing, 1.57);
      float shimmer = pow(max(0., dot(normalize(vec2(0.45, 0.89)), slope) * 16.4), 6.0);
      outgoingLight = mix(outgoingLight, environment, fresnel);
      outgoingLight += vec3(0.44, 0.52, 0.49) * shimmer * fine * (0.45 + 0.55 * swell);
      #include <opaque_fragment>
    `)
  }

  const previous = new THREE.Matrix4()
  const group = new THREE.Group()
  let lastCapture = -Infinity
  function update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, projection: THREE.Matrix4,
    frustum: THREE.Frustum, pixelsPerMetre: number, time: number, animate: boolean, moving: boolean) {
    const inView = camera instanceof THREE.PerspectiveCamera && pixelsPerMetre > 6 && pools.some(p => frustum.intersectsObject(p))
    if (!inView) {
      weight.value = 0
      return false
    }
    if (animate) clock.value = time * 0.001
    if (renderer.shadowMap.needsUpdate) weight.value = 0
    if ((!weight.value || !previous.equals(projection)) && (!moving || time - lastCapture > 100)) {
      if (!renderer.extensions.has('EXT_color_buffer_float')) mirror.getRenderTarget().texture.type = THREE.UnsignedByteType
      pools.forEach(pool => { pool.visible = false })
      try {
        mirror.onBeforeRender(renderer, scene, camera, mirror.geometry, material, group)
      } finally {
        pools.forEach(pool => { pool.visible = true })
      }
      previous.copy(projection)
      lastCapture = time
      weight.value = 1
    }
    return animate
  }
  function dispose() {
    mirror.geometry.dispose()
    mirror.dispose()
  }
  return { material, pools, update, dispose }
}
