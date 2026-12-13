import { frameCount, markersFor } from './landmarks.js'
const names = { track: '操场', garden: '中心花园', science: '天文馆', gate: '校门' }
const $ = (id) => document.getElementById(id),
  stage = $('stage'),
  plate = $('plate'),
  pins = $('pins')
const labels = ['全景', ...Object.values(names)],
  views = ['orbit', ...Object.keys(names)]
let view = 'orbit',
  frame = 0,
  z = 1,
  dx = 0,
  dy = 0,
  W = 0,
  H = 0,
  base = 1,
  markers = false,
  timer = 0,
  notice = 0,
  hintTimer = 0,
  request = 0
let rendered = 'start'
const ground = { track: 'pitch', garden: 'bridge' },
  aerial = { pitch: 'track', bridge: 'garden' }
const orbit = () => view === 'orbit',
  wrap = (i) => ((i % frameCount) + frameCount) % frameCount,
  bound = (v, x) => Math.min(x, Math.max(-x, v)),
  icon = (id) => '<svg><use href="#' + id + '"/></svg>'
$('count').textContent = frameCount
$('backdrop').src = $('hero').src
function showNote(text) {
  clearTimeout(notice)
  $('note').hidden = false
  $('note').textContent = text
  notice = setTimeout(() => ($('note').hidden = true), 3500)
}
function hint() {
  const touch = matchMedia('(pointer:coarse)').matches
  $('tip').textContent =
    z > 1
      ? '拖动平移　·　双击还原'
      : orbit()
        ? touch
          ? '左右滑动环绕　·　双指缩放'
          : '左右拖动环绕　·　滚轮缩放'
        : touch
          ? '双指缩放　·　放大后拖动平移'
          : '滚轮缩放　·　放大后拖动平移'
  clearTimeout(hintTimer)
  $('tip').classList.remove('quiet')
  hintTimer = setTimeout(() => $('tip').classList.add('quiet'), 6500)
}
function fit() {
  W = stage.clientWidth
  H = stage.clientHeight
  const item = plate.firstElementChild,
    ratio = item.naturalWidth / item.naturalHeight || 1.5
  base = Math.min(Math.max(W, H * ratio), Math.min(W, H * ratio) * 1.19)
  if (W / H < 1.12 || W / H > 2.05) base = Math.min(W, H * ratio)
  plate.style.width = base + 'px'
  plate.style.height = base / ratio + 'px'
  position()
}
function position() {
  const w = base * z,
    h = parseFloat(plate.style.height) * z
  dx = bound(dx, z > 1 ? Math.max(0, (w - W) / 2) : 0)
  dy = bound(dy, z > 1 ? Math.max(0, (h - H) / 2) : 0)
  const portrait = (orbit() || view === 'top') && z === 1 && H > 625 && W / H < 0.73 && H - h > 352
  const tray = Math.max(130, Math.min(W * 0.56, H - h - 220))
  document.body.classList.toggle('portrait', portrait)
  document.body.style.setProperty('--tray', tray + 'px')
  const l = (W - w) / 2 + dx,
    t = portrait ? Math.max(81, (H - h - tray - 50) * 0.5) : (H - h) / 2 + dy
  plate.style.transform = 'translate3d(' + l + 'px,' + t + 'px,0) scale(' + z + ')'
  $('mag').textContent = z.toFixed(1) + '×'
  $('smaller').disabled = z <= 1
  $('bigger').disabled = z >= 5
  pins.replaceChildren()
  if (fetching || !markers || (!orbit() && view !== 'top') || stage.classList.contains('active') || timer)
    return
  const occupied = []
  const group = markersFor(frame, view === 'top').sort(
    (a, b) => Number(Boolean(b.link)) - Number(Boolean(a.link)),
  )
  for (const { name: s, x: u, y: v, link } of group) {
    const x = l + u * w,
      y = t + v * h,
      ww = s.length * (W < 720 ? 11 : 13) + (link ? 41 : 23)
    if (x < ww / 2 + 4 || x > W - ww / 2 - 4 || y < 90 || y > H - (W < 720 ? 108 : 80)) continue
    if (occupied.some(([a, b, c]) => Math.abs(x - a) < (ww + c) / 2 + 4 && Math.abs(y - b) < 45)) continue
    occupied.push([x, y, ww])
    const el = document.createElement('button')
    el.textContent = s
    el.className = 'pin'
    if (link) {
      el.insertAdjacentHTML('beforeend', icon('expand'))
      el.onclick = () => choose(link)
    } else {
      el.title = '放大查看'
      el.onclick = () => zoom(Math.min(5, Math.max(2.4, z * 1.5)), W / 2, H / 2, x, y)
    }
    el.style.left = x + 'px'
    el.style.top = y - 12 + 'px'
    pins.append(el)
  }
}

// Keep the hero visible during parsing. Decode only a small moving window
// of frames and atomically swap complete images, even when scrubbing fast.
const hero = $('hero'),
  cache = new Map()
function getImage(id) {
  if (id === 'start') return hero.decode().then(() => hero)
  if (cache.has(id)) {
    const job = cache.get(id)
    cache.delete(id)
    cache.set(id, job)
    return job
  }
  const el = document.createElement('img')
  el.className = 'photo'
  el.alt = id === 'top' ? '校园正北俯视图' : names[id] || '校园环绕视角'
  el.decoding = 'async'
  el.src = typeof id === 'number' ? 'orbit/' + String(id).padStart(3, '0') + '.webp' : id + '.webp'
  if (aerial[id]) el.alt = id === 'bridge' ? '中心花园翠湖桥' : '从足球场望向教工宿舍'
  const job = el
    .decode()
    .then(() => el)
    .catch((e) => {
      if (cache.get(id) === job) cache.delete(id)
      throw e
    })
  cache.set(id, job)
  if (cache.size > 10) cache.delete(cache.keys().next().value)
  return job
}

let lastStep = 1,
  raf = 0,
  fetching = false
let shownView = 'orbit',
  shownFrame = 0
function commitView() {
  shownFrame = frame
  shownView = view
  const hash = orbit() ? '' : '#' + view
  if (location.hash !== hash) history.replaceState(null, '', location.href.split('#')[0] + hash)
  $('angle').textContent = String(Math.round((360 * frame) / frameCount)).padStart(3, '0') + '°'
  updateControls()
}
function draw() {
  const token = ++request
  let target = view
  if (orbit()) {
    target = frame
    if (frame === 0 && !timer && !points.size) target = z > 1.1 ? 'hero' : 'start'
  }
  if (target === rendered) {
    commitView()
    fetching = false
    stage.classList.remove('busy')
    position()
    return
  }
  fetching = true
  setTimeout(() => {
    if (request === token && fetching) stage.classList.add('busy')
  }, 260)
  pins.replaceChildren()
  getImage(target)
    .then((img) => {
      if (request !== token) return
      fetching = false
      stage.classList.remove('busy')
      commitView()
      plate.replaceChildren(img)
      rendered = target
      $('backdrop').src = img.src
      fit()
      if (orbit()) {
        for (const delta of [lastStep, 2 * lastStep, -lastStep]) getImage(wrap(frame + delta)).catch(() => {})
      }
    })
    .catch(() => {
      if (request === token) {
        fetching = false
        stage.classList.remove('busy')
        view = shownView
        frame = shownFrame
        play(false)
        updateControls()
        fit()
        showNote('图片加载失败，请再次选择这个机位')
      }
    })
}
function step(n) {
  if (!orbit()) return
  lastStep = Math.sign(n) || 1
  frame = wrap(frame + n)
  if (!raf)
    raf = requestAnimationFrame(() => {
      raf = 0
      draw()
    })
}
function play(on) {
  clearInterval(timer)
  timer = 0
  if (on && orbit()) {
    timer = setInterval(() => {
      if (!fetching && !raf) step(1)
    }, 155)
    $('tip').classList.add('quiet')
  }
  $('play').innerHTML = icon(timer ? 'pause' : 'auto')
  $('play').setAttribute('aria-pressed', String(Boolean(timer)))
  $('play').title = timer ? '暂停 (空格)' : '自动环绕 (空格)'
  $('play').setAttribute('aria-label', timer ? '暂停' : '自动环绕')
  position()
}
function choose(k) {
  play(false)
  view = k
  z = 1
  dx = dy = 0
  hint()
  draw()
}
function updateControls() {
  const k = view
  const group = aerial[k] || k
  $('mode').hidden = !ground[group]
  $('high').setAttribute('aria-pressed', String(!aerial[k]))
  $('low').setAttribute('aria-pressed', String(Boolean(aerial[k])))
  $('low').textContent = group === 'garden' ? '翠湖桥' : '地面'
  $('high').onclick = () => choose(group)
  $('low').onclick = () => choose(ground[group])
  $('kind').textContent = orbit()
    ? '模拟航拍'
    : k === 'top'
      ? '正北俯视'
      : k === 'bridge'
        ? '翠湖桥'
        : k === 'pitch'
          ? '足球场'
          : names[group]
  $('turn').hidden = !orbit()
  $('landmarks').disabled = !orbit() && k !== 'top'
  $('overhead').setAttribute('aria-pressed', String(k === 'top'))
  $('overhead').querySelector('span').textContent = k === 'top' ? '环绕' : '俯视'
  for (const btn of $('views').children) btn.setAttribute('aria-pressed', String(btn.dataset.key === group))
}
views.forEach((key, i) => {
  const b = document.createElement('button')
  b.dataset.key = key
  b.textContent = labels[i]
  b.onclick = () => choose(key)
  b.setAttribute('aria-pressed', String(i === 0))
  $('views').append(b)
})
function zoom(n, x = W / 2, y = H / 2, px = x, py = y) {
  play(false)
  const old = z
  const topOffset = plate.getBoundingClientRect().top - ((H - parseFloat(plate.style.height) * old) / 2 + dy)
  py -= topOffset
  z = Math.min(5, Math.max(1, n))
  dx = x - W / 2 - ((px - W / 2 - dx) * z) / old
  dy = y - H / 2 - ((py - H / 2 - dy) * z) / old
  if ((old === 1) !== (z === 1)) hint()
  const resolutionChanged = (z > 1.1) !== (old > 1.1)
  if (orbit() && frame === 0 && resolutionChanged) draw()
  position()
}
function rotate(n) {
  play(false)
  step(n)
}
$('previous').onclick = () => rotate(-1)
$('following').onclick = () => rotate(1)
$('play').onclick = () => play(!timer)
$('overhead').onclick = () => choose(view === 'top' ? 'orbit' : 'top')
$('home').onclick = () => {
  frame = 0
  choose('orbit')
}
$('bigger').onclick = () => zoom(z * 1.35)
$('smaller').onclick = () => zoom(z / 1.35)
$('about').onclick = () => {
  play(false)
  $('aboutBox').showModal()
}

$('landmarks').onclick = () => {
  play(false)
  markers = !markers
  $('landmarks').setAttribute('aria-pressed', String(markers))
  $('landmarks').setAttribute('aria-label', markers ? '隐藏地标' : '显示地标')
  $('landmarks').title = (markers ? '隐藏' : '显示') + '地标 (L)'
  position()
}
if (!document.fullscreenEnabled) $('fullscreen').hidden = true
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    showNote('当前浏览器不支持全屏')
  }
}
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand')
  fit()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) play(false)
})
document.addEventListener('keydown', (e) => {
  if ($('aboutBox').open || $('movie').open || e.ctrlKey || e.altKey || e.metaKey) return
  const k = e.key.toLowerCase()
  if (k === ' ' && e.target.closest('button') && !e.target.closest('#play')) return
  const actions = {
    v: () => $('watch').click(),
    t: () => $('overhead').click(),
    arrowleft: () => rotate(-1),
    arrowright: () => rotate(1),
    ' ': () => $('play').click(),
    '+': () => $('bigger').click(),
    '=': () => $('bigger').click(),
    '-': () => $('smaller').click(),
    0: () => $('home').click(),
    f: () => $('fullscreen').click(),
    l: () => $('landmarks').click(),
  }
  if (Object.hasOwn(actions, k)) {
    e.preventDefault()
    actions[k]()
  }
})
stage.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    const mag = e.deltaMode === 1 ? 15 : e.deltaMode === 2 ? H : 1
    zoom(z * Math.exp(bound(-e.deltaY * mag * (e.ctrlKey ? 0.012 : 0.002), 0.42)), e.clientX, e.clientY)
  },
  { passive: false },
)
stage.addEventListener('dblclick', (e) => {
  if (!e.target.closest('button')) zoom(z > 1 ? 1 : 2, e.clientX, e.clientY)
})
const points = new Map()
let travel = 0
function gesture() {
  const [a, b] = points.values()
  return b ? [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))] : [a.x, a.y, 0]
}
stage.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.target.closest('button') || points.size >= 2) return
  stage.setPointerCapture(e.pointerId)
  points.set(e.pointerId, { x: e.clientX, y: e.clientY })
  stage.classList.add('active')
  play(false)
  travel = 0
})
stage.addEventListener('pointermove', (e) => {
  if (!points.has(e.pointerId)) return
  const [ox, oy, od] = gesture()
  points.set(e.pointerId, { x: e.clientX, y: e.clientY })
  const [x, y, d] = gesture()
  if (d) zoom((z * d) / od, x, y, ox, oy)
  else if (z > 1) {
    dx += x - ox
    dy += y - oy
    position()
  } else if (orbit()) {
    const quantum = Math.min(20, Math.max(10, W / 80))
    travel += x - ox
    const n = Math.trunc(travel / quantum)
    if (n) {
      step(-n)
      travel -= n * quantum
    }
  }
})
function release(e) {
  if (!points.delete(e.pointerId)) return
  if (points.size === 0) {
    stage.classList.remove('active')
    draw()
  }
}
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(name, release)

for (const key of Object.keys(names)) {
  const tile = document.createElement('button'),
    picture = document.createElement('img')
  picture.alt = ''
  picture.loading = 'lazy'
  picture.decoding = 'async'
  picture.src = 'thumb/' + key + '.webp'
  tile.append(picture, names[key])
  tile.onclick = () => choose(key)
  $('tiles').append(tile)
}
const film = $('movie'),
  clip = $('movieClip')
$('watch').onclick = () => {
  play(false)
  film.showModal()
  if (!clip.getAttribute('src')) {
    clip.poster = 'poster.webp'
    clip.src = 'orbit.mp4'
  }
  if (clip.ended) clip.currentTime = 0
  clip.play().catch(() => {})
}
clip.addEventListener('error', () => {
  clip.hidden = true
  $('mediaError').hidden = false
})
$('retryVideo').onclick = () => {
  $('mediaError').hidden = true
  clip.hidden = false
  clip.load()
  clip.play().catch(() => {})
}
$('dismiss').onclick = () => film.close()
film.addEventListener('close', () => clip.pause())
for (const box of [film, $('aboutBox')])
  box.onclick = (e) => {
    const r = box.getBoundingClientRect()
    if (
      e.target === box &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      box.close()
  }

hero.onload = fit
hero.onerror = () => {
  if (hero.getAttribute('src') === 'start.webp') {
    hero.src = 'orbit/000.webp'
    if (rendered === 'start') $('backdrop').src = hero.src
  } else if (rendered === 'start') {
    showNote('首图加载失败，请切换角度或刷新页面')
  }
}
if (hero.complete && !hero.naturalWidth) hero.onerror()
window.addEventListener('resize', fit)
fit()
// Links to a still never start the film. Only load known camera names.
function openLinkedView() {
  const key = location.hash.slice(1)
  choose([...Object.keys(names), ...Object.keys(aerial), 'top'].includes(key) ? key : 'orbit')
}
window.addEventListener('hashchange', openLinkedView)
openLinkedView()
if (orbit()) {
  for (const n of [1, frameCount - 1]) getImage(n).catch(() => {})
}
