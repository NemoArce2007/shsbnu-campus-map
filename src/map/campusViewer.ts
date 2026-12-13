import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mapBounds, petrifiedWoodPosition, places, toWorld, type Place } from '../data/campus'
import { createCampusScene, type Architecture } from './campusScene'
import { disposeScene } from './blenderCampus'
import { facadeReflection } from './facadeReflection'
import { walkViews } from './walkViews'
import { atHeight } from './geometry'
export { loadArchitecture } from './blenderCampus'

export type ViewMode = 'orbit' | 'plan'
export type Layers = { labels: boolean; boundaries: boolean; context: boolean }

interface ViewerOptions {
  architecture?: Architecture
  viewport: HTMLDivElement
  labels: Map<string, HTMLButtonElement>
  needle: HTMLElement
  scale: HTMLElement
  scaleLabel: HTMLElement
  onSelect: (id: string) => void
  onUnavailable: () => void
}

interface Flight {
  start: number
  from: THREE.Vector3
  to: THREE.Vector3
  fromOffset: THREE.Spherical
  toOffset: THREE.Spherical
  fromZoom: number
  toZoom: number
}

const orbitDistance = 279
const orbit = new THREE.Vector3(-0.42, .89, .98).normalize().multiplyScalar(orbitDistance)
const overhead = new THREE.Vector3(0, orbitDistance, 0.0279)
const home = new THREE.Vector3(0.1, 3.4, 0)
const mapMaxZoom = 10.8
const perspectiveHalfAngle = Math.tan(THREE.MathUtils.degToRad(35 / 2))
const closeUpZoom = new Map([
  ['gate', 3.8], ['bridge', 4.7], ['petrified-wood', 9], ['table-tennis', 9], ['garden-golf', 5.8],
])
const monumentViews = new Map(Object.entries({
  // Frame each facade in metres so a tall phone still sees the ends of the building.
  gate: { direction: new THREE.Vector3(-1, .036, -.39), elevation: 3.21, halfHeight: 6.95, halfWidth: 12.4, radius: 22 },
  square: { direction: new THREE.Vector3(-1, .071, -.21), elevation: 11, halfHeight: 15.15, halfWidth: 19, radius: 34.5 },
  dorm: { direction: new THREE.Vector3(1, .55, .54), elevation: 13, halfHeight: 34, halfWidth: 56 },
  canteen: { direction: new THREE.Vector3(.58, .64, 1), elevation: 5.6, halfHeight: 25, halfWidth: 41 },
  art: { direction: new THREE.Vector3(-1, .12, -.23), elevation: 7.65, halfHeight: 10.65, halfWidth: 14.7, radius: 27 },
  boxue: { direction: new THREE.Vector3(-.25, .65, 1), elevation: 10, halfHeight: 31, halfWidth: 61 },
  zhipu: { direction: new THREE.Vector3(-.28, .59, -1), elevation: 7, halfHeight: 21, halfWidth: 38 },
  hall: { direction: new THREE.Vector3(.82, .92, -1), elevation: 8, halfHeight: 17, halfWidth: 21 },
  auditorium: { direction: new THREE.Vector3(-.94, .62, .3), elevation: 7, halfHeight: 22, halfWidth: 27 },
  innovation: { direction: new THREE.Vector3(.19, .55, -1), elevation: 7, halfHeight: 20, halfWidth: 36 },
  science: { direction: new THREE.Vector3(-.21, .66, 1), elevation: 10.5, halfHeight: 24, halfWidth: 34 },
  staff: { direction: new THREE.Vector3(.35, .67, 1), elevation: 8, halfHeight: 26, halfWidth: 44 },
  observatory: { direction: new THREE.Vector3(-.43, .72, .84), elevation: 22.3, halfHeight: 6.6, halfWidth: 7.8, radius: 18 },
  bridge: { direction: new THREE.Vector3(-1, .27, .29), elevation: 1.11, halfHeight: 3.92, halfWidth: 5.65, radius: 12.2 },
  'garden-veranda': { direction: new THREE.Vector3(-.64, .77, -.91), elevation: 1.58, halfHeight: 5.3, halfWidth: 7.1, radius: 13.9 },
  pavilion: { direction: new THREE.Vector3(0.21, .045, -1), elevation: 2.17, halfHeight: 3.45, halfWidth: 4.63, radius: 6.68 },
  gym: { direction: new THREE.Vector3(-1, .105, .13), elevation: 6.5, halfHeight: 12.25, halfWidth: 28.4, radius: 39 },
  garden: { direction: new THREE.Vector3(.19, 1.32, 1), elevation: 2.4, halfHeight: 29.5, halfWidth: 35.5 },
  'garden-golf': { direction: new THREE.Vector3(-0.62, 1.12, -1), elevation: 1.75, halfHeight: 14.6, halfWidth: 17.5 },
  // Keep the viewpoint between the garden trees and the tables.
  'table-tennis': { direction: new THREE.Vector3(0.24, 0.63, -1), elevation: 0.68, halfHeight: 3.85, halfWidth: 5.95, radius: 9.6 },
  pond: { direction: new THREE.Vector3(-1, .73, .26), elevation: .81, halfHeight: 5.9, halfWidth: 7.95, radius: 13.5 },
  basketball: { direction: new THREE.Vector3(0.17, 3.65, 1), elevation: 1.1, zoom: 3.65 },
  // Stay between the courtyard and the inscription, below the tree crowns.
  'motto-stone': { direction: new THREE.Vector3(-.19, .28, -1), elevation: .93, halfHeight: 2.26, halfWidth: 3.13, radius: 6.3 },
  'petrified-wood': { direction: new THREE.Vector3(-0.21, 0.49, -1), elevation: 0.91, halfHeight: 2.21, halfWidth: 2.28, radius: 5.82 },
  'three-sails': { direction: new THREE.Vector3(-.39, .28, 1), elevation: 1.92, halfHeight: 3.13, halfWidth: 3.47, radius: 5.95 },
}))
const [west, north] = toWorld([mapBounds.west, mapBounds.north])
const [east, south] = toWorld([mapBounds.east, mapBounds.south])
const mapCorners = [west, east].flatMap((x) =>
  [north, south].flatMap((z) => [-5, 29.5].map((y) => new THREE.Vector3(x, y, z))),
)

function frustumHeight(width: number, height: number, mode: ViewMode): number {
  const fitCamera = new THREE.OrthographicCamera()
  fitCamera.position.copy(mode === 'orbit' ? orbit : overhead).add(home)
  fitCamera.lookAt(home)
  fitCamera.updateMatrixWorld()
  const corners = mapCorners.map((corner) => corner.clone().applyMatrix4(fitCamera.matrixWorldInverse))
  const bounds = new THREE.Box3().setFromPoints(corners)
  const size = bounds.getSize(new THREE.Vector3())
  const narrow = width < 650
  const aspect = width / height
  const horizontalFill = narrow ? 0.94 : 0.9
  const vertical = Math.max(size.x / (aspect * horizontalFill), size.y / (narrow ? 0.76 : 0.88))
  if (mode === 'plan') return vertical

  // At the overview angle limit, camera distance grows with the height of the frame.
  // Account for the closer corners when fitting the campus, especially on narrow screens.
  const distancePerHalfHeight = Math.max(1, aspect) / perspectiveHalfAngle
  let halfHeight = vertical / 2
  for (const corner of corners) {
    const depthFromTarget = -corner.z - orbitDistance
    const requiredHalfHeight = Math.max(Math.abs(corner.x) / (aspect * horizontalFill), Math.abs(corner.y) / 0.94)
    halfHeight = Math.max(halfHeight, requiredHalfHeight - depthFromTarget / distancePerHalfHeight)
  }
  return halfHeight * 2
}

export function mountCampusViewer({ architecture, viewport, labels, needle, scale, scaleLabel, onSelect, onUnavailable }: ViewerOptions) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.domElement.className = 'campus-canvas'
  renderer.domElement.dataset.model = architecture ? 'blender' : 'procedural'
  renderer.domElement.tabIndex = 0
  renderer.domElement.setAttribute('aria-label', '交互式校园地图')
  renderer.setClearColor(0, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const { scene, pickables, context, boundaries, selectionOutlines, plazaFlag, lake, canopyMask, updateDetail, frameSun, rise } = createCampusScene(architecture)
  const reflections = architecture ? facadeReflection(scene) : undefined
  const haze = new THREE.Fog('#dae9f6', 8, 150)
  const viewProjection = new THREE.Matrix4()
  const visibleArea = new THREE.Frustum()
  // Both views use the same pan, orbit and zoom controls for framing.
  const camera = new THREE.OrthographicCamera(-150, 150, 130, -130, 0.5, 820)
  const perspectiveCamera = new THREE.PerspectiveCamera()
  let renderedCamera: THREE.OrthographicCamera | THREE.PerspectiveCamera = camera
  camera.position.copy(orbit).add(home)
  camera.lookAt(home)
  viewport.prepend(renderer.domElement)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(home)
  controls.enableDamping = true
  controls.dampingFactor = 0.13
  controls.rotateSpeed = 0.57
  controls.zoomSpeed = 0.77
  controls.panSpeed = 0.82
  controls.zoomToCursor = true
  controls.minPolarAngle = 0.3
  controls.maxPolarAngle = 1.54
  controls.minZoom = 0.57
  controls.maxZoom = mapMaxZoom
  controls.maxTargetRadius = 155
  controls.listenToKeyEvents(renderer.domElement)

  const selection = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const projected = new THREE.Vector3()
  const right = new THREE.Vector3()
  const cameraUp = new THREE.Vector3()
  const viewDirection = new THREE.Vector3()
  const eyeOffset = new THREE.Vector3()
  const scaleReference = new THREE.Vector3()
  const flightOffset = new THREE.Vector3()
  const northDirection = new THREE.Vector3(0, 0, -1)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const labelPlaces = [...places].sort((a, b) => a.priority - b.priority)
  const labelAnchors = new Map(places.map((place) => [place.id, atHeight(place.at, place.height)]))
  // Seen from above, the north edge of the inclined marker projects higher
  // than the trunks. Keep the label above both without moving the focus point.
  const markerEdge = atHeight(petrifiedWoodPosition, 0.82)
  markerEdge.z -= 1
  const projectedEdge = new THREE.Vector3()
  let labelSizes = new WeakMap<HTMLButtonElement, number>()
  let width = 0
  let height = 0
  let view: ViewMode = 'orbit'
  let layers: Layers = { labels: true, boundaries: false, context: true }
  let active: Place | undefined
  let autoFrame = false
  let walk = false
  let flight: Flight | undefined
  let frame = 0
  let animationTimer = 0
  let disposed = false
  let pointerDown: { id: number; x: number; y: number } | undefined
  let multiTouch = false

  function schedule(): void {
    if (!frame && !disposed) frame = requestAnimationFrame(render)
  }

  function updateFrustum(): void {
    const vertical = frustumHeight(width, height, view)
    const horizontal = vertical * width / height
    camera.left = -horizontal / 2
    camera.right = horizontal / 2
    camera.top = vertical / 2
    camera.bottom = -vertical / 2
    camera.updateProjectionMatrix()
  }

  function syncPerspectiveCamera(): void {
    eyeOffset.subVectors(camera.position, controls.target)
    const distance = eyeOffset.length()
    const halfHeight = camera.top / camera.zoom
    const aspect = width / height
    // A distant eye looking south would see 博学楼 in front of the plaque.
    // Put the eye on the garden walk for this close-up.
    const local = distance < orbitDistance - 0.01
    const fullDistance = Math.max(orbitDistance, halfHeight * Math.max(1, aspect) / perspectiveHalfAngle)
    const pullback = THREE.MathUtils.smoothstep(halfHeight, Math.max(5.35, .86 * distance), Math.max(24, 1.8 * distance))
    const viewDistance = local ? THREE.MathUtils.lerp(distance, fullDistance, pullback)
      : fullDistance
    // Tilt up over the roof on the way out, instead of passing through the
    // teaching block when the user backs away from the entrance.
    const clearance = Math.max(0.245, 6.62 / viewDistance)
    if (local && !walk && distance < 20 && -eyeOffset.z > clearance * distance) {
      eyeOffset.z = -clearance * distance
      eyeOffset.y = Math.sqrt(Math.max(0, distance ** 2 - eyeOffset.x ** 2 - eyeOffset.z ** 2))
    }
    // Raise the eye as the street view widens, preserving its azimuth.
    if (local && pullback > 0) {
      const y = Math.max(eyeOffset.y, .62 * distance * Math.sqrt(pullback))
      eyeOffset.setY(0).setLength(Math.sqrt(Math.max(0, distance ** 2 - y ** 2))).setY(y)
    }
    const depthShift = viewDistance - distance

    // Match the orthographic framing at the target. Pull back for wide views to limit perspective.
    perspectiveCamera.position.copy(controls.target).addScaledVector(eyeOffset, viewDistance / distance)
    if (local) perspectiveCamera.lookAt(controls.target)
    else perspectiveCamera.quaternion.copy(camera.quaternion)
    perspectiveCamera.aspect = aspect
    perspectiveCamera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfHeight / viewDistance))
    perspectiveCamera.near = local ? Math.max(0.14, viewDistance * 0.01) : camera.near + depthShift
    perspectiveCamera.far = local ? camera.far : camera.far + depthShift
    perspectiveCamera.updateProjectionMatrix()
    perspectiveCamera.updateMatrixWorld()
  }

  function resize(): void {
    const bounds = viewport.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    width = bounds.width
    height = bounds.height
    labelSizes = new WeakMap()
    renderer.setSize(width, height, false)
    updateFrustum()
    // Refit the selected facade on rotation, but leave a manual orbit or zoom alone.
    if (active && autoFrame) focus(active, false)
    schedule()
  }

  function move(target: THREE.Vector3, zoom: number, animate = true, direction?: THREE.Vector3, radius?: number): void {
    const offset = camera.position.clone().sub(controls.target)
    const arrival = (direction ?? offset).clone().setLength(radius ?? offset.length())
    const sceneZoom = THREE.MathUtils.clamp(zoom, controls.minZoom, controls.maxZoom)
    if (animate && !reducedMotion.matches) {
      flight = {
        start: performance.now(), from: controls.target.clone(), to: target,
        fromOffset: new THREE.Spherical().setFromVector3(offset),
        toOffset: new THREE.Spherical().setFromVector3(arrival),
        fromZoom: camera.zoom, toZoom: sceneZoom,
      }
    } else {
      flight = undefined
      controls.target.copy(target)
      camera.position.copy(target).add(arrival)
      camera.zoom = sceneZoom
      camera.updateProjectionMatrix()
      controls.update()
    }
    schedule()
  }

  function focus(place: Place, animate = true): void {
    const ground = walk && view === 'orbit' ? walkViews[place.id] : undefined
    if (ground) {
      const target = atHeight(ground.lookAt, ground.height)
      const offset = atHeight(ground.eye, 1.75 + rise(ground.eye)).sub(target)
      const zoom = Math.min(camera.top / ground.halfHeight, camera.right / ground.halfWidth)
      controls.maxZoom = Math.max(mapMaxZoom, zoom * 1.15)
      autoFrame = true
      move(target, zoom, animate, offset, offset.length())
      return
    }
    const monument = view === 'orbit' ? monumentViews.get(place.id) : undefined
    autoFrame = Boolean(monument?.halfHeight)
    const elevation = view === 'plan' ? 0 : monument?.elevation ?? Math.max(2, place.height * 0.46)
    const zoom = monument?.halfHeight ? Math.min(camera.top / monument.halfHeight, camera.right / monument.halfWidth)
      : monument?.zoom ?? closeUpZoom.get(place.id) ?? (place.category === 'ground' ? 1.75 : 2.25)
    const direction = monument?.direction
    controls.maxZoom = Math.max(mapMaxZoom, zoom * 1.15)
    const target = atHeight(place.at, elevation)
    if (monument && place.id === 'pavilion') target.x += 0.8
    if (monument && place.id === 'gate') target.z += 5.2
    if (monument && place.id === 'square') target.copy(atHeight([491, 200], elevation))
    if (monument && place.id === 'art') target.x -= 4
    if (monument && place.id === 'gym') target.x -= 12.1
    if (monument && place.id === 'garden') target.copy(atHeight([689, 386], elevation))
    move(target, zoom, animate, direction, monument?.radius ?? orbitDistance)
  }

  function setMode(next: ViewMode): void {
    if (view === next) return
    walk = false
    view = next
    flight = undefined
    const top = view === 'plan'
    controls.enableRotate = !top
    controls.minPolarAngle = top ? 0 : 0.3
    controls.maxPolarAngle = top ? 0.0001 : 1.54
    controls.mouseButtons.LEFT = top ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE
    controls.touches.ONE = top ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE
    controls.target.copy(home)
    camera.position.copy(top ? overhead : orbit).add(home)
    camera.zoom = 1
    controls.update()
    updateFrustum()
    if (active) focus(active, false)
    schedule()
  }

  function renderLabels(): void {
    const ordered = active ? [active, ...labelPlaces.filter((place) => place.id !== active?.id)] : labelPlaces
    const drawn: Array<{ x: number; y: number; w: number }> = []
    const compact = width < 610
    const closeUp = view === 'orbit' && perspectiveCamera.position.distanceTo(controls.target) < 45
    const budget = camera.zoom > 1.25 ? 24 : compact ? 8 : 13
    const placements = compact
      ? [[0, 5], [-25, 27], [25, 27]]
      : [[0, 6], [0, 38], [-38, 17], [38, 17]]
    for (const place of ordered) {
      const label = labels.get(place.id)
      if (!label) continue
      const focused = place.id === active?.id
      const anchor = labelAnchors.get(place.id)
      if (walk || ((!layers.labels || closeUp) && !focused) || !anchor || (!focused && drawn.length >= budget)) {
        label.dataset.visible = 'false'
        continue
      }
      projected.copy(anchor)
      // Clear the long edges of both tables when viewed straight down.
      if (view === 'plan' && place.id === 'table-tennis') projected.z -= 1.15
      projected.project(renderedCamera)
      if (place.id === 'petrified-wood') {
        projectedEdge.copy(markerEdge).project(renderedCamera)
        projected.y = Math.max(projected.y, projectedEdge.y)
      }
      const anchorX = (projected.x * 0.5 + 0.5) * width
      const anchorY = (0.5 - projected.y * 0.5) * height
      let w = labelSizes.get(label)
      if (!w) {
        w = label.offsetWidth
        if (w) labelSizes.set(label, w)
      }
      const placement = placements.find(([dx, dy]) => {
        const x = anchorX + dx
        const y = anchorY - dy
        if (Math.abs(projected.z) >= 1 || y < 36 || y > height - 23 || x < w / 2 + 8 || x > width - w / 2 - 8) return false
        if (x + w / 2 > width - (compact ? 61 : 69) && (y < 88 || y > height - 195)) return false
        if (viewport.dataset.detail !== 'true' && x - w / 2 < (compact ? 172 : 258) && y < (compact ? 76 : 100)) return false
        return focused || drawn.every((other) => {
          const separated = Math.abs(x - other.x) > (w + other.w) / 2 + 6 || Math.abs(y - other.y) > (compact ? 24 : 29)
          if (!separated) return false
          const top = Math.max(y, other.y - 25)
          const bottom = Math.min(anchorY, other.y + 2)
          if (top >= bottom) return true
          const from = THREE.MathUtils.lerp(x, anchorX, (top - y) / dy)
          const to = THREE.MathUtils.lerp(x, anchorX, (bottom - y) / dy)
          return Math.min(from, to) > other.x + other.w / 2 + 2 || Math.max(from, to) < other.x - other.w / 2 - 2
        })
      })
      label.dataset.visible = String(Boolean(placement))
      if (!placement) continue
      const [dx, dy] = placement
      const x = Math.round(anchorX + dx)
      const y = Math.round(anchorY - dy)
      drawn.push({ x, y, w })
      label.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%, -100%)'
      label.style.setProperty('--stem-height', Math.hypot(dx, dy) + 'px')
      label.style.setProperty('--stem-rotation', Math.atan2(dx, dy) + 'rad')
    }
  }

  function render(time: number): void {
    frame = 0
    window.clearTimeout(animationTimer)
    if (!width || !height || disposed) return
    if (flight) {
      const duration = 540
      const progress = Math.min(1, (time - flight.start) / duration)
      const eased = 1 - (1 - progress) ** 3
      controls.target.lerpVectors(flight.from, flight.to, eased)
      const a = flight.fromOffset
      const b = flight.toOffset
      const turns = b.theta - a.theta
      const turn = Math.atan2(Math.sin(turns), Math.cos(turns))
      flightOffset.setFromSphericalCoords(
        THREE.MathUtils.lerp(a.radius, b.radius, eased),
        THREE.MathUtils.lerp(a.phi, b.phi, eased),
        a.theta + turn * eased,
      )
      camera.position.copy(controls.target).add(flightOffset)
      camera.zoom = THREE.MathUtils.lerp(flight.fromZoom, flight.toZoom, eased)
      camera.updateProjectionMatrix()
      if (progress < 1) schedule()
      else flight = undefined
    }
    controls.update()
    if (view === 'orbit') syncPerspectiveCamera()
    renderedCamera = view === 'orbit' ? perspectiveCamera : camera
    const animate = view === 'orbit' && !reducedMotion.matches && !document.hidden
    const density = renderer.domElement.height * camera.zoom / (2 * camera.top)
    const detail = String(camera.zoom > 1.5)
    if (viewport.dataset.detail !== detail) viewport.dataset.detail = detail
    if (updateDetail(density)) renderer.shadowMap.needsUpdate = true
    const nearEye = view === 'orbit' && perspectiveCamera.position.distanceToSquared(controls.target) < 65 ** 2
    // Fade across actual depth, keeping the model's artificial camera pullback
    // out of the optical path. Orthographic plans stay clear at all zoom levels.
    const sight = perspectiveCamera.position.distanceTo(controls.target)
    haze.near = 8 + Math.max(0, sight - 25)
    haze.far = haze.near + THREE.MathUtils.lerp(171, 685, THREE.MathUtils.smoothstep(sight, 14, 98))
    scene.fog = view === 'orbit' ? haze : null
    if (frameSun(controls.target, nearEye && !flight ? Math.max(camera.top, camera.right) / camera.zoom : Infinity)) {
      renderer.shadowMap.needsUpdate = true
    }
    viewProjection.multiplyMatrices(renderedCamera.projectionMatrix, renderedCamera.matrixWorldInverse)
    visibleArea.setFromProjectionMatrix(viewProjection)
    const waving = animate && visibleArea.intersectsObject(plazaFlag.cloth)
    if (waving) plazaFlag.wave(time)
    reflections?.update(renderer, renderedCamera, controls.target, viewProjection, !!frame)
    const rippling = lake.update(renderer, scene, renderedCamera, viewProjection, visibleArea, density, time, animate, !!frame)
    if ((waving || rippling) && !frame) animationTimer = window.setTimeout(schedule, 32)
    renderer.render(scene, renderedCamera)
    renderLabels()
    right.setFromMatrixColumn(renderedCamera.matrixWorld, 0)
    cameraUp.setFromMatrixColumn(renderedCamera.matrixWorld, 1)
    const angle = Math.atan2(northDirection.dot(right), northDirection.dot(cameraUp))
    needle.style.transform = 'rotate(' + angle + 'rad)'
    const groundDepth = view === 'orbit'
      ? -scaleReference.copy(controls.target).setY(0).applyMatrix4(renderedCamera.matrixWorldInverse).z
      : 1
    const pixelsPerMeter = width * renderedCamera.projectionMatrix.elements[0] / (2 * groundDepth)
    const niceScale = [100, 50, 25, 20, 10, 5, 2, 1].find((span) => span * pixelsPerMeter <= 84) ?? 1
    scale.style.width = Math.round(niceScale * pixelsPerMeter) + 'px'
    const text = (view === 'orbit' ? '约 ' : '') + niceScale + ' 米'
    if (scaleLabel.textContent !== text) scaleLabel.textContent = text
  }

  function pick(event: PointerEvent): string | undefined {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    selection.setFromCamera(pointer, renderedCamera)
    viewDirection.setFromMatrixColumn(renderedCamera.matrixWorld, 2).negate()
    const depthPerMeter = selection.ray.direction.dot(viewDirection)
    selection.near = renderedCamera.near / depthPerMeter
    selection.far = renderedCamera.far / depthPerMeter
    return selection.intersectObjects(pickables, false)[0]?.object.userData.place as string | undefined
  }

  function down(event: PointerEvent): void {
    if (pointerDown && pointerDown.id !== event.pointerId) multiTouch = true
    else if (event.button === 0) pointerDown = { id: event.pointerId, x: event.clientX, y: event.clientY }
    renderer.domElement.classList.add('is-dragging')
  }

  function up(event: PointerEvent): void {
    const start = pointerDown
    if (start?.id !== event.pointerId) return
    const tap = Math.hypot(start.x - event.clientX, start.y - event.clientY) < 6 && !multiTouch
    cancelPointer()
    if (tap) {
      const place = pick(event)
      if (place) onSelect(place)
    }
  }

  function cancelPointer(): void {
    pointerDown = undefined
    multiTouch = false
    renderer.domElement.classList.remove('is-dragging')
  }

  function hover(event: PointerEvent): void {
    if (pointerDown || event.pointerType !== 'mouse') return
    renderer.domElement.classList.toggle('is-pickable', Boolean(pick(event)))
  }

  function cancelFlight(): void {
    autoFrame = false
    flight = undefined
  }

  function contextLost(event: Event): void {
    event.preventDefault()
    onUnavailable()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(viewport)
  controls.addEventListener('change', schedule)
  controls.addEventListener('start', cancelFlight)
  document.addEventListener('visibilitychange', schedule)
  reducedMotion.addEventListener('change', schedule)
  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', cancelPointer)
  canvas.addEventListener('lostpointercapture', cancelPointer)
  canvas.addEventListener('pointermove', hover)
  canvas.addEventListener('webglcontextlost', contextLost)
  renderer.shadowMap.needsUpdate = true
  boundaries.visible = false
  controls.update()
  resize()

  return {
    setMode,
    setLayers(next: Layers) {
      layers = next
      if (context.visible !== next.context) renderer.shadowMap.needsUpdate = true
      context.visible = next.context
      boundaries.visible = next.boundaries
      schedule()
    },
    select(place: Place | undefined, ground = false) {
      walk = !!(ground && place && walkViews[place.id] && view === 'orbit')
      const previous = active
      active = place
      if (previous) {
        const highlight = selectionOutlines.get(previous.id)
        if (highlight) highlight.visible = false
      }
      if (place) {
        const highlight = selectionOutlines.get(place.id)
        if (highlight) highlight.visible = true
        focus(place)
      } else if (controls.maxZoom > mapMaxZoom) {
        controls.maxZoom = mapMaxZoom
        move(controls.target.clone(), camera.zoom, true, orbit, orbitDistance)
      }
      schedule()
    },
    zoom(factor: number) {
      autoFrame = false
      // A second tap during a flight must keep its destination and eye radius.
      if (flight) flight.toZoom = THREE.MathUtils.clamp(flight.toZoom * factor, controls.minZoom, controls.maxZoom)
      else move(controls.target.clone(), camera.zoom * factor)
    },
    home() {
      walk = false
      autoFrame = false
      flight = undefined
      controls.maxZoom = mapMaxZoom
      controls.target.copy(home)
      camera.position.copy(view === 'plan' ? overhead : orbit).add(home)
      camera.zoom = 1
      camera.updateProjectionMatrix()
      controls.update()
      schedule()
    },
    dispose() {
      disposed = true
      delete viewport.dataset.detail
      cancelAnimationFrame(frame)
      window.clearTimeout(animationTimer)
      document.removeEventListener('visibilitychange', schedule)
      reducedMotion.removeEventListener('change', schedule)
      controls.dispose()
      observer.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', cancelPointer)
      canvas.removeEventListener('lostpointercapture', cancelPointer)
      canvas.removeEventListener('pointermove', hover)
      canvas.removeEventListener('webglcontextlost', contextLost)
      disposeScene(scene)
      reflections?.dispose()
      canopyMask.dispose()
      lake.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}

export type CampusViewer = ReturnType<typeof mountCampusViewer>
