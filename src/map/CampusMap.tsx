import { Compass, Focus, Footprints, Layers3, LoaderCircle, Minus, Plus, RotateCcw } from 'lucide-react'
import { walkViews } from './walkViews'
import { useEffect, useRef, useState } from 'react'
import { osmCopyright, places, type Place } from '../data/campus'
import type { CampusViewer, Layers, ViewMode } from './campusViewer'

interface CampusMapProps {
  mode: ViewMode
  selected?: Place
  onSelect: (id: string) => void
}

export function CampusMap({ mode, selected, onSelect }: CampusMapProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const needle = useRef<HTMLSpanElement>(null)
  const unit = useRef<HTMLSpanElement>(null)
  const scale = useRef<HTMLSpanElement>(null)
  const layerControl = useRef<HTMLDivElement>(null)
  const viewer = useRef<CampusViewer | undefined>(undefined)
  const labels = useRef(new Map<string, HTMLButtonElement>())
  const [layers, setLayers] = useState<Layers>({ labels: true, boundaries: false, context: true })
  const [layerMenu, setLayerMenu] = useState(false)
  const [walking, setWalking] = useState(false)
  const walkView = mode === 'orbit' && selected ? walkViews[selected.id] : undefined
  function home() {
    setWalking(false)
    viewer.current?.home()
  }
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [attempt, setAttempt] = useState(0)
  const stateRef = useRef({ mode, selected, onSelect, layers })

  useEffect(() => {
    stateRef.current = { mode, selected, onSelect, layers }
  }, [mode, selected, onSelect, layers])

  useEffect(() => {
    let cancelled = false
    const request = new AbortController()
    let instance: CampusViewer | undefined
    let disposeUnattached: (() => void) | undefined
    import('./campusViewer').then(async ({ mountCampusViewer, loadArchitecture }) => {
      if (cancelled) return
      const model = await loadArchitecture(request.signal)
      if (cancelled || !viewport.current || !needle.current || !unit.current || !scale.current) {
        model?.dispose()
        return
      }
      disposeUnattached = model?.dispose
      instance = mountCampusViewer({
        architecture: model?.create,
        viewport: viewport.current,
        labels: labels.current,
        needle: needle.current,
        scale: scale.current,
        scaleLabel: unit.current,
        onSelect: (id) => stateRef.current.onSelect(id),
        onUnavailable: () => {
          if (!cancelled) {
            setWalking(false)
            setStatus('unavailable')
          }
        },
      })
      disposeUnattached = undefined
      viewer.current = instance
      instance.setLayers(stateRef.current.layers)
      instance.setMode(stateRef.current.mode)
      instance.select(stateRef.current.selected)
      setStatus('ready')
    }).catch((error: unknown) => {
      disposeUnattached?.()
      if (!cancelled) {
        console.error('Campus map renderer could not start', error)
        setStatus('unavailable')
      }
    })
    return () => {
      cancelled = true
      request.abort()
      viewer.current = undefined
      instance?.dispose()
    }
  }, [attempt])

  useEffect(() => {
    setWalking(false)
    viewer.current?.setMode(mode)
    viewer.current?.select(selected)
  }, [mode, selected])
  useEffect(() => viewer.current?.setLayers(layers), [layers])

  useEffect(() => {
    if (!layerMenu) return
    const dismiss = (event: PointerEvent) => {
      if (!layerControl.current?.contains(event.target as Node)) setLayerMenu(false)
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setLayerMenu(false)
      layerControl.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', keydown)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', keydown)
    }
  }, [layerMenu])

  return (
    <section className="map-area" aria-label="校园地图">
      <div className="map-viewport" ref={viewport} data-map-status={status}>
        <div className="map-heading">
          <h2>校园全景</h2>
          <p>高中本部 · 西城区新街口外大街 12 号</p>
        </div>

        <button className="compass map-button" type="button" onClick={home} disabled={status !== 'ready'} aria-label="恢复地图朝向" title="恢复地图朝向">
          <span className="compass-north">北</span>
          <span className="compass-needle" ref={needle} aria-hidden="true" />
        </button>

        {status === 'loading' && (
          <div className="map-message" role="status"><LoaderCircle aria-hidden="true" size={18} className="loading-icon" /> 正在绘制校园</div>
        )}
        {status === 'unavailable' && (
          <div className="map-fallback">
            <img src={import.meta.env.BASE_URL + 'campus-plan.png'} alt="北师大二附中高中本部平面标注图" />
            <div className="fallback-actions">
              <span>当前无法渲染 3D</span>
              <button type="button" className="plain-button" onClick={() => { setStatus('loading'); setAttempt((n) => n + 1) }}><RotateCcw size={15} /> 重试</button>
            </div>
          </div>
        )}

        <div className="map-labels" aria-label="地图点位" hidden={status !== 'ready'}>
          {places.map((place) => (
            <button
              key={place.id}
              ref={(element) => {
                if (element) labels.current.set(place.id, element)
                else labels.current.delete(place.id)
              }}
              type="button"
              className="map-label"
              data-id={place.id}
              data-tone={place.tone}
              data-active={selected?.id === place.id}
              aria-pressed={selected?.id === place.id}
              onClick={() => onSelect(place.id)}
            >
              <span className="location-dot" aria-hidden="true" />
              {place.name}
            </button>
          ))}
        </div>

        {walkView && status === 'ready' && (
          <button className="walk-view map-button" type="button" onClick={() => {
            viewer.current?.select(selected, !walking)
            setWalking(!walking)
          }}>
            {walking ? <RotateCcw size={16} aria-hidden="true" /> : <Footprints size={16} aria-hidden="true" />}
            {walking ? '返回原视角' : walkView.label}
          </button>
        )}
        <div className="map-tools">
          <div className="zoom-buttons">
            <button className="map-button" type="button" title="放大" aria-label="放大" disabled={status !== 'ready'} onClick={() => viewer.current?.zoom(1.3)}><Plus size={19} /></button>
            <button className="map-button" type="button" title="缩小" aria-label="缩小" disabled={status !== 'ready'} onClick={() => viewer.current?.zoom(1 / 1.3)}><Minus size={19} /></button>
          </div>
          <button className="map-button" type="button" title="查看全校" aria-label="查看全校" disabled={status !== 'ready'} onClick={home}><Focus size={18} /></button>
          <div className="layers-control" ref={layerControl}>
            <button className="map-button" type="button" title="图层" aria-label="图层" aria-expanded={layerMenu} aria-controls={layerMenu ? 'layers-popover' : undefined} disabled={status !== 'ready'} onClick={() => setLayerMenu(!layerMenu)}><Layers3 size={18} /></button>
            {layerMenu && status === 'ready' && (
              <div className="layers-popover" id="layers-popover">
                <h3>显示图层</h3>
                {([
                  ['labels', '地点标注'],
                  ['boundaries', 'OSM 校园边界'],
                  ['context', '周边建筑'],
                ] as const).map(([id, name]) => (
                  <label key={id} className="layer-option">
                    <span>{name}</span>
                    <input type="checkbox" checked={layers[id]} onChange={(event) => setLayers({ ...layers, [id]: event.currentTarget.checked })} />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          className="map-scale"
          data-enabled={status === 'ready'}
          aria-label={mode === 'orbit' ? '地图比例尺，按视图中心附近的地面换算' : '地图比例尺'}
        >
          <span ref={unit} />
          <span className="scale-rule" ref={scale} />
        </div>
      </div>

      <div className="map-footer">
        <a href={osmCopyright} target="_blank" rel="noreferrer">© OpenStreetMap 贡献者</a>
        <span className="map-gestures">
          <Compass size={13} aria-hidden="true" />
          <span className="desktop-gestures">{mode === 'orbit' ? '拖动旋转 · 滚轮缩放 · 右键平移' : '拖动平移 · 滚轮缩放'}</span>
          <span className="touch-gestures">{mode === 'orbit' ? '拖动旋转 · 捏合缩放' : '拖动平移 · 捏合缩放'}</span>
        </span>
      </div>
    </section>
  )
}
