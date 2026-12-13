import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { atHeight } from './geometry'
import { footprint, type Point } from '../data/campus'

// A single low-resolution, cached view for the facade in front of the camera.
// Other windows retain a directional sky reflection and the baked interiors.
function elevation(left: Point, right: Point, depth: number) {
  const a = atHeight(left, 0)
  const b = atHeight(right, 0)
  const normal = b.clone().sub(a).cross(new THREE.Vector3(0, 1, 0)).normalize()
  const center = a.lerp(b, .5).addScaledVector(normal, depth)
  return { center, normal, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, center) }
}

export function facadeReflection(scene: THREE.Scene) {
  const boxue = footprint(665144997)
  const gym = footprint(665145000)
  const elevations = [
    elevation(boxue[0], boxue[1], .65),
    elevation([54, 153], [57, 203], -.42),
    elevation(gym[0], gym[1], 3.55),
  ]
  const mirror = new Reflector(new THREE.BufferGeometry(), { textureWidth: 480, textureHeight: 320, multisample: 0 })
  const tex = mirror.getRenderTarget().texture
  const transform = new THREE.Matrix4()
  const projection = new THREE.Matrix4()
  const plane = new THREE.Vector4()
  const image = { value: null as THREE.Texture | null }
  const group = new THREE.Group()
  const material = mirror.material as THREE.ShaderMaterial
  const surfaces = new Set<THREE.MeshStandardMaterial>()
  scene.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (mat.name === 'Glazing' || mat.name === 'Polished') surfaces.add(mat)
    }
  })
  for (const mat of surfaces) {
    const glass = mat.name === 'Glazing'
    mat.customProgramCacheKey = () => 'facade-' + mat.name
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        courtyardImage: image, courtyardUV: { value: transform }, elevationPlane: { value: plane },
      })
      shader.fragmentShader = `
        uniform sampler2D courtyardImage;
        uniform mat4 courtyardUV;
        uniform vec4 elevationPlane;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 worldNormal = transformDirectionByInverseViewMatrix(normal, viewMatrix);
        vec3 r = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float grazing = pow(1. - clamp(dot(normal,normalize(vViewPosition)), 0., 1.), 3.);
        vec3 sky = mix(vec3(.47,.59,.69),vec3(.18,.36,.63),smoothstep(.03,.89,r.y));
        float horizon = smoothstep(-.12,.13,r.y + .033*sin(61.*r.x)*cos(93.*r.z));
        vec3 courtyard = mix(vec3(.032,.057,.062),vec3(.096,.119,.136),smoothstep(-.85,.06,r.y));
        vec3 sheen = mix(courtyard * (.54+.6*grazing), sky * (.24+.44*grazing), horizon);
        if (dot(worldNormal, elevationPlane.xyz) > .98) {
          vec3 world = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
          if (abs(dot(vec4(world, 1.), elevationPlane)) < .98) {
            vec4 q = courtyardUV * vec4(world, 1.);
            vec4 sampleColor = texture2D(courtyardImage, clamp(q.xy / q.w, .002, .998));
            sheen = mix(sheen, sampleColor.rgb * (.27+.41*grazing), sampleColor.a);
          }
        }
        outgoingLight += sheen * ${glass ? '.58' : '.24'};
        #include <opaque_fragment>
      `)
    }
  }

  let current: typeof elevations[number] | undefined
  function update(renderer: THREE.WebGLRenderer, camera: THREE.Camera, target: THREE.Vector3, matrix: THREE.Matrix4, moving: boolean) {
    const eye = camera.position
    const next = camera instanceof THREE.PerspectiveCamera && eye.distanceToSquared(target) < 65 ** 2
      ? elevations.find(e => e.center.distanceToSquared(target) < 21 ** 2 && e.plane.distanceToPoint(eye) > 1)
      : undefined
    if (!next || moving) {
      plane.setScalar(0)
      image.value = null
      current = undefined
      return
    }
    if (next === current && projection.equals(matrix) && !renderer.shadowMap.needsUpdate) return
    // Never sample from the render target currently being written.
    plane.setScalar(0)
    image.value = null
    if (!renderer.extensions.has('EXT_color_buffer_float')) tex.type = THREE.UnsignedByteType
    mirror.position.copy(next.center)
    mirror.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), next.normal)
    mirror.updateMatrixWorld()
    mirror.onBeforeRender(renderer, scene, camera, mirror.geometry, material, group)
    transform.copy(material.uniforms.textureMatrix.value).multiply(mirror.matrixWorld.clone().invert())
    plane.set(...next.normal.toArray(), next.plane.constant)
    image.value = tex
    projection.copy(matrix)
    current = next
  }
  function dispose() {
    mirror.geometry.dispose()
    mirror.dispose()
  }
  return { update, dispose }
}
