import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import modelUrl from '../models/campus.glb?url'
import { places, type Point } from '../data/campus'
import type { Architecture } from './campusScene'

// GLTFLoader owns ImageBitmaps in addition to WebGL textures. Both need
// releasing, including when React unmounts while Meshopt is still decoding.
export function disposeScene(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      geometries.add(object.geometry)
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
    }
    if (object instanceof THREE.InstancedMesh) object.dispose()
    if (object instanceof THREE.DirectionalLight) object.shadow.dispose()
  })
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
    material.dispose()
  })
  textures.forEach((texture) => {
    texture.dispose()
    if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
  })
}

function glazing(material: THREE.MeshStandardMaterial) {
  // A sky strip slides across the surveyed panes as the viewer moves.
  // Keep the baked blinds and the ground reflection in the texture.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 r = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float grazing = pow(1. - clamp(dot(normal,normalize(vViewPosition)), 0., 1.), 3.);
      vec3 sky = mix(vec3(.36,.48,.56),vec3(.17,.34,.58),smoothstep(.03,.89,r.y));
      float horizon = smoothstep(-.12,.13,r.y + .033*sin(61.*r.x)*cos(93.*r.z));
      vec3 courtyard = mix(vec3(.032,.057,.062),vec3(.095,.124,.146),smoothstep(-.85,.06,r.y));
      outgoingLight += mix(courtyard * (.63+.6*grazing), sky * (.21+.39*grazing), horizon);
      #include <opaque_fragment>
    `)
  }
}

function bind(root: THREE.Group): Architecture {
  const near: THREE.Mesh[] = []
  const far: THREE.Mesh[] = []
  const pick: [THREE.Mesh, string][] = []
  const outlines = new Map<string, [Point[], number]>()
  const keys = new Set(places.map(p => p.id))
  const finishes = new Set<THREE.MeshStandardMaterial>()
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    // GLTFLoader creates a parent Group for a Blender object with multiple material slots.
    const metadata = node.userData.campus ? node.userData : node.parent?.userData
    const { campus, layer, outline, pick: selectable } = metadata ?? {}
    if (!keys.has(campus) && campus !== 'fence') throw new Error('Unknown building ' + campus)
    if (!['base', 'near', 'far'].includes(layer)) throw new Error('Unknown detail layer for ' + campus)
    if (layer === 'near') near.push(node)
    if (layer === 'far') far.push(node)
    node.castShadow = layer === 'base'
    node.receiveShadow = true
    node.geometry.computeBoundingBox()
    if (selectable && layer === 'base') pick.push([node, campus])
    if (outline && !outlines.has(campus)) outlines.set(campus, JSON.parse(outline))
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      if (mat instanceof THREE.MeshStandardMaterial) finishes.add(mat)
    }
  })
  finishes.forEach(mat => {
    if (mat.map) mat.map.anisotropy = 4
    if (mat.normalMap) mat.normalScale.setScalar(.68)
    if (mat.name === 'Glazing') glazing(mat)
    if (mat.transparent) mat.depthWrite = false
  })
  const ids = new Set(pick.map(([, id]) => id))
  for (const place of places) {
    if (place.category === 'building' && !ids.has(place.id)) throw new Error('Missing building ' + place.id)
  }
  return (map, mark, highlight) => {
    map.add(root)
    for (const [mesh, id] of pick) mark(mesh, id)
    for (const [id, [points, height]] of outlines) highlight(id, points, height)
    let detailed: boolean | undefined
    return density => {
      if ((density >= 7) === detailed) return
      detailed = density >= 7
      for (const mesh of near) mesh.visible = detailed
      for (const mesh of far) mesh.visible = !detailed
    }
  }
}

export async function loadArchitecture(signal: AbortSignal) {
  const abort = new AbortController()
  const cancel = () => abort.abort()
  signal.addEventListener('abort', cancel, { once: true })
  const timer = window.setTimeout(cancel, 15000)
  let root: THREE.Group | undefined
  try {
    const response = await fetch(modelUrl, { signal: abort.signal })
    if (!response.ok) throw new Error('Campus GLB HTTP ' + response.status)
    const data = await response.arrayBuffer()
    window.clearTimeout(timer)
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '')
    root = gltf.scene
    const create = bind(root)
    return { create, dispose: () => disposeScene(gltf.scene) }
  } catch (error) {
    if (root) disposeScene(root)
    if (!signal.aborted) console.warn('Using the procedural campus because the Blender model could not load', error)
    return undefined
  } finally {
    window.clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}
