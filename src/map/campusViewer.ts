import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mapBounds, places, toWorld, type Place } from '../data/campus'
import { createCampusScene } from './campusScene'
import { atHeight } from './geometry'

export type ViewMode = 'orbit' | 'plan'
export type Layers = { labels: boolean; boundaries: boolean; context: boolean }

interface ViewerOptions {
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

const orbit = new THREE.Vector3(0.36, 1.02, 0.92).normalize().multiplyScalar(279)
const overhead = new THREE.Vector3(0, 279, 0.0279)
const home = new THREE.Vector3(0.1, 3.4, 0)
const mapMaxZoom = 10.8
const exteriorViews = new Map(Object.entries({
  gate: new THREE.Vector3(-1, 0.31, 0.24),
  dorm: new THREE.Vector3(1, 0.55, 0.54),
  canteen: new THREE.Vector3(0.58, 0.64, 1),
  gym: new THREE.Vector3(-0.95, 0.61, 0.43),
  art: new THREE.Vector3(-0.85, 0.49, 0.48),
  boxue: new THREE.Vector3(-0.25, 0.65, 1),
  hall: new THREE.Vector3(0.82, 0.92, -1),
  bridge: new THREE.Vector3(-1, 0.95, 0.48),
}))
const closeUpZoom = new Map([['gate', 3.8], ['bridge', 4.7]])
const monumentViews = new Map(Object.entries({
  // Approach from the path between the stone and 博学楼 to see the inscription.
  'motto-stone': { direction: new THREE.Vector3(-0.06, 0.9, -1), elevation: 0.95, zoom: 18, distance: 7.6 },
  'three-sails': { direction: new THREE.Vector3(-0.55, 0.99, 1), elevation: 1.91, zoom: 8.8 },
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
  const bounds = new THREE.Box3().setFromPoints(mapCorners.map((corner) => corner.clone().applyMatrix4(fitCamera.matrixWorldInverse)))
  const size = bounds.getSize(new THREE.Vector3())
  const narrow = width < 650
  return Math.max(size.x * (height / width) / (narrow ? 0.94 : 0.9), size.y / (narrow ? 0.76 : 0.81))
}

export function mountCampusViewer({ viewport, labels, needle, scale, scaleLabel, onSelect, onUnavailable }: ViewerOptions) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.domElement.className = 'campus-canvas'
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

  const { scene, pickables, context, boundaries, selectionOutlines, plazaFlag } = createCampusScene()
  const viewProjection = new THREE.Matrix4()
  const visibleArea = new THREE.Frustum()
  const camera = new THREE.OrthographicCamera(-150, 150, 130, -130, 0.5, 820)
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
  controls.maxPolarAngle = 1.25
  controls.minZoom = 0.57
  controls.maxZoom = mapMaxZoom
  controls.maxTargetRadius = 155
  controls.listenToKeyEvents(renderer.domElement)

  const selection = new THREE.Raycaster()
  selection.near = camera.near
  selection.far = camera.far
  const pointer = new THREE.Vector2()
  const projected = new THREE.Vector3()
  const right = new THREE.Vector3()
  const cameraUp = new THREE.Vector3()
  const flightOffset = new THREE.Vector3()
  const northDirection = new THREE.Vector3(0, 0, -1)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const labelPlaces = [...places].sort((a, b) => a.priority - b.priority)
  const labelAnchors = new Map(places.map((place) => [place.id, atHeight(place.at, place.height)]))
  let labelSizes = new WeakMap<HTMLButtonElement, number>()
  let width = 0
  let height = 0
  let view: ViewMode = 'orbit'
  let layers: Layers = { labels: true, boundaries: false, context: true }
  let active: Place | undefined
  let flight: Flight | undefined
  let frame = 0
  let flagTimer = 0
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

  function resize(): void {
    const bounds = viewport.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    width = bounds.width
    height = bounds.height
    labelSizes = new WeakMap()
    renderer.setSize(width, height, false)
    updateFrustum()
    schedule()
  }

  function move(target: THREE.Vector3, zoom: number, animate = true, direction?: THREE.Vector3, distance?: number): void {
    const offset = camera.position.clone().sub(controls.target)
    const arrival = (direction ?? offset).clone().setLength(distance ?? offset.length())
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
    const monument = view === 'orbit' ? monumentViews.get(place.id) : undefined
    const elevation = view === 'plan' ? 0 : monument?.elevation ?? Math.max(2, place.height * 0.46)
    const zoom = monument?.zoom ?? closeUpZoom.get(place.id) ?? (place.category === 'ground' ? 1.75 : 2.25)
    const direction = view === 'orbit' ? monument?.direction ?? exteriorViews.get(place.id) : undefined
    controls.maxZoom = Math.max(mapMaxZoom, zoom * 1.15)
    move(atHeight(place.at, elevation), zoom, animate, direction, monument?.distance ?? orbit.length())
  }

  function setMode(next: ViewMode): void {
    if (view === next) return
    view = next
    flight = undefined
    const top = view === 'plan'
    controls.enableRotate = !top
    controls.minPolarAngle = top ? 0 : 0.3
    controls.maxPolarAngle = top ? 0.0001 : 1.25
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
    const budget = camera.zoom > 1.25 ? 24 : compact ? 8 : 17
    const placements = compact
      ? [[0, 5], [-25, 27], [25, 27]]
      : [[0, 6], [0, 38], [-38, 17], [38, 17]]
    for (const place of ordered) {
      const label = labels.get(place.id)
      if (!label) continue
      const focused = place.id === active?.id
      const anchor = labelAnchors.get(place.id)
      if ((!layers.labels && !focused) || !anchor || (!focused && drawn.length >= budget)) {
        label.dataset.visible = 'false'
        continue
      }
      projected.copy(anchor).project(camera)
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
        if (x - w / 2 < (compact ? 172 : 258) && y < (compact ? 76 : 100)) return false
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
    window.clearTimeout(flagTimer)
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
    if (view === 'orbit' && !reducedMotion.matches && !document.hidden) {
      camera.updateMatrixWorld()
      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      visibleArea.setFromProjectionMatrix(viewProjection)
      if (visibleArea.intersectsObject(plazaFlag.cloth)) {
        plazaFlag.wave(time)
        if (!frame) flagTimer = window.setTimeout(schedule, 32)
      }
    }
    renderer.render(scene, camera)
    renderLabels()
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    cameraUp.setFromMatrixColumn(camera.matrixWorld, 1)
    const angle = Math.atan2(northDirection.dot(right), northDirection.dot(cameraUp))
    needle.style.transform = 'rotate(' + angle + 'rad)'
    const pixelsPerMeter = (width * camera.zoom) / (camera.right - camera.left)
    const niceScale = [100, 50, 25, 20, 10, 5, 2, 1].find((span) => span * pixelsPerMeter <= 84) ?? 1
    scale.style.width = Math.round(niceScale * pixelsPerMeter) + 'px'
    const text = niceScale + ' 米'
    if (scaleLabel.textContent !== text) scaleLabel.textContent = text
  }

  function pick(event: PointerEvent): string | undefined {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    selection.setFromCamera(pointer, camera)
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
    select(place: Place | undefined) {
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
      } else if (view === 'orbit' && previous && monumentViews.get(previous.id)?.distance) {
        controls.maxZoom = mapMaxZoom
        move(controls.target.clone(), camera.zoom, true, orbit, orbit.length())
      }
      schedule()
    },
    zoom(factor: number) {
      move(controls.target.clone(), (flight?.toZoom ?? camera.zoom) * factor)
    },
    home() {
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
      cancelAnimationFrame(frame)
      window.clearTimeout(flagTimer)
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
      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          geometries.add(object.geometry)
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
        }
        if (object instanceof THREE.DirectionalLight) object.shadow.dispose()
      })
      geometries.forEach((geometry) => geometry.dispose())
      const textures = new Set<THREE.Texture>()
      materials.forEach((material) => {
        if (material instanceof THREE.MeshStandardMaterial && material.map) textures.add(material.map)
        material.dispose()
      })
      textures.forEach((texture) => texture.dispose())
      renderer.dispose()
      canvas.remove()
    },
  }
}

export type CampusViewer = ReturnType<typeof mountCampusViewer>
