import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { courtyardLight } from './gardenLight'
import { atHeight } from './geometry'
import { footprint, southeastFootprints, type Point } from '../data/campus'

// A single low-resolution, cached view for the facade in front of the camera.
// Other windows retain a directional sky reflection and the baked interiors.
function elevation(left: Point, right: Point, depth: number) {
  const a = atHeight(left, 0)
  const b = atHeight(right, 0)
  const normal = b.clone().sub(a).cross(new THREE.Vector3(0, 1, 0)).normalize()
  const tangent = b.clone().sub(a)
  const half = tangent.length() / 2
  tangent.normalize()
  const center = a.lerp(b, .5).addScaledVector(normal, depth)
  return { center, tangent, half, normal, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, center) }
}

export function facadeReflection(scene: THREE.Scene) {
  const boxue = footprint(665144997)
  const gym = footprint(665145000)
  const dorm = footprint(297127786)
  const { science, innovation } = southeastFootprints
  const elevations = [
    elevation(boxue[0], boxue[1], .65),
    elevation([54, 153], [57, 203], -.42),
    elevation(gym[0], gym[1], 3.55),
    // Put the clip plane outside the projecting sills and fins. Otherwise
    // the backs of the window surrounds fill the reflection with black.
    elevation(boxue[1], boxue[2], .44),
    elevation(science[7], science[6], .38),
    elevation(innovation[1], innovation[2], .38),
    elevation(dorm[4], dorm[5], .38),
  ]
  const mirror = new Reflector(new THREE.BufferGeometry(), { textureWidth: 640, textureHeight: 416, multisample: 0 })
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
      if (mat.name === 'Glazing' || mat.name === 'BoxueGlazing' || mat.name === 'Polished') surfaces.add(mat)
    }
  })
  for (const mat of surfaces) {
    const reflection = mat.name === 'BoxueGlazing'
      ? 'sheen*.51 + vec3(.006,.009,.014) + diffuseColor.rgb*.14'
      : mat.name === 'Glazing' ? 'sheen*.50 + vec3(.004,.007,.011)' : 'sheen*.24'
    mat.customProgramCacheKey = () => 'facade-' + mat.name
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        courtyardImage: image, courtyardUV: { value: transform }, elevationPlane: { value: plane },
      })
      shader.fragmentShader = courtyardLight + `
        uniform sampler2D courtyardImage;
        uniform mat4 courtyardUV;
        uniform vec4 elevationPlane;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 worldNormal = transformDirectionByInverseViewMatrix(normal, viewMatrix);
        vec3 r = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float grazing = pow(1. - clamp(dot(normal,normalize(vViewPosition)), 0., 1.), 3.);
        vec3 sky = mix(vec3(.47,.59,.69),vec3(.18,.36,.63),smoothstep(.03,.89,r.y));
        float horizon = smoothstep(-.12,.13,r.y + .033*sin(61.*r.x)*cos(93.*r.z));
        vec3 courtyard = mix(vec3(.019,.024,.036),vec3(.067,.091,.119),smoothstep(-.85,.06,r.y));
        vec3 sheen = mix(courtyard * (.54+.6*grazing), sky * (.19+.44*grazing), horizon);
        vec3 world = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
        if (dot(worldNormal, elevationPlane.xyz) > .98) {
          if (abs(dot(vec4(world, 1.), elevationPlane)) < .98) {
            vec4 q = courtyardUV * vec4(world, 1.);
            vec4 sampleColor = texture2D(courtyardImage, clamp(q.xy / q.w, .002, .998));
            // A little sky scatter remains on dusty glass, even when the
            // reflected courtyard is in the shade.
            vec3 reflection = sampleColor.rgb * (.33+.43*grazing);
            sheen = mix(sheen, reflection, .68*sampleColor.a);
          }
        }
        // The recessed panes on shaded elevations reflect less bright sky.
        float openSky = smoothstep(-.28,.66,dot(worldNormal,normalize(vec3(123.,190.,155.))));
        outgoingLight += (${reflection}) * (.59+.41*openSky);
        // On the shaded side, sky reflections alternate with darker panes
        // facing the courtyard. Keep the room and blind colours visible.
        outgoingLight += sky * horizon * (.119 + .18*grazing) * courtyardSky(world, worldNormal);
        #include <opaque_fragment>
      `)
    }
  }

  // Judge distance to the bounded facade, including its ends. The point
  // of interest can be on the ground well in front of a long classroom block.
  const along = new THREE.Vector3(), forward = new THREE.Vector3()
  function activeElevation(camera: THREE.Camera, target: THREE.Vector3) {
    const eye = camera.position
    if (!(camera instanceof THREE.PerspectiveCamera) || eye.distanceToSquared(target) > 90 ** 2) return
    camera.getWorldDirection(forward)
    let nearest: typeof elevations[number] | undefined
    let best = 26 ** 2
    for (const e of elevations) {
      if (e.plane.distanceToPoint(eye) <= 1 || e.normal.dot(forward) > -.14) continue
      along.subVectors(target, e.center)
      const end = Math.max(0, Math.abs(along.dot(e.tangent)) - e.half)
      const distance = end**2 + e.plane.distanceToPoint(target)**2 + Math.max(0, target.y - 20)**2
      if (distance < best) {
        nearest = e
        best = distance
      }
    }
    return nearest
  }

  let current: typeof elevations[number] | undefined
  function update(renderer: THREE.WebGLRenderer, camera: THREE.Camera, target: THREE.Vector3, matrix: THREE.Matrix4, moving: boolean) {
    const next = moving ? undefined : activeElevation(camera, target)
    if (!next) {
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
