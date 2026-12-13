import {
  ArrowLeft, ArrowRight, ArrowUpRight, Binoculars, Box, Building2,
  Drone, GraduationCap, Info, Map, MapPin, Search, Trees, X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AboutDialog, SourceLink } from './AboutDialog'
import { CampusMap } from './map/CampusMap'
import type { ViewMode } from './map/campusViewer'
import {
  campusPanorama, categoryNames, panoramaUrl, placeIndex, places, type Category, type Place,
} from './data/campus'

const filters: { id: 'all' | Category; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'building', label: '楼栋' },
  { id: 'ground', label: '场地' },
  { id: 'facility', label: '设施' },
]

const icons = { study: GraduationCap, life: Building2, sport: MapPin, garden: Trees }
const visibleGroups: Category[] = ['building', 'ground', 'facility']

function PlaceIcon({ place }: { place: Place }) {
  const Icon = icons[place.tone]
  return <span className="spot-icon" data-tone={place.tone}><Icon size={18} strokeWidth={1.65} aria-hidden="true" /></span>
}

interface DirectoryProps {
  selected?: Place
  onSelect: (id: string) => void
  onDeselect: () => void
}

function Directory({ selected, onSelect, onDeselect }: DirectoryProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | Category>('all')
  const results = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const detailTitle = useRef<HTMLHeadingElement>(null)
  const previousSelection = useRef<HTMLElement | null>(null)
  const matching = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    return places.filter((place) => (filter === 'all' || place.category === filter)
      && (!normalized || [place.name, place.area, ...(place.aliases ?? []), ...(place.interior ?? [])]
        .some((term) => term.toLocaleLowerCase().includes(normalized))))
  }, [filter, query])

  useEffect(() => {
    if (results.current) results.current.scrollTop = 0
  }, [filter, query])

  useEffect(() => {
    if (selected) {
      const focused = document.activeElement as HTMLElement | null
      if (focused?.classList.contains('directory-row')) previousSelection.current = focused
      detailTitle.current?.focus({ preventScroll: true })
    } else if (previousSelection.current) {
      const name = previousSelection.current.dataset.place
      results.current?.querySelector<HTMLButtonElement>('[data-place="' + name + '"]')?.focus({ preventScroll: true })
      previousSelection.current = null
    }
  }, [selected])

  return (
    <aside className="directory" aria-label="校园地点列表">
      {selected ? (
        <div className="place-detail">
          <button type="button" className="back-button" onClick={onDeselect}><ArrowLeft size={17} /> 地点列表</button>
          <div className="detail-heading">
            <PlaceIcon place={selected} />
            <h2 ref={detailTitle} tabIndex={-1}>{selected.name}</h2>
            <p>{categoryNames[selected.category]} <span aria-hidden="true">·</span> {selected.area}</p>
          </div>
          <p className="detail-description">{selected.description}</p>
          {selected.interior && (
            <section className="detail-interior" aria-label="楼内空间">
              <h3>楼内空间</h3>
              <ul>{selected.interior.map((space) => <li key={space}>{space}</li>)}</ul>
              <p>校友平面图及校方资料</p>
            </section>
          )}
          {selected.panorama && (
            <a className="panorama-button" href={panoramaUrl(selected.panorama)} target="_blank" rel="noreferrer">
              <Binoculars size={17} aria-hidden="true" /><span>查看 720 云实景</span><ArrowUpRight size={16} aria-hidden="true" />
            </a>
          )}
          {selected.sources.length > 0 && (
            <section className="detail-sources" aria-label="点位参考资料">
              <h3>参考资料</h3>
              <ul className="source-list">{selected.sources.map((source) => <li key={source.href}><SourceLink source={source} /></li>)}</ul>
            </section>
          )}
        </div>
      ) : (
        <>
          <div className="directory-controls">
            <div className="directory-heading">
              <h2>校园地点</h2>
              <span aria-live="polite">{matching.length} 个点位</span>
            </div>
            <label className="search-box">
              <Search size={17} strokeWidth={1.8} aria-hidden="true" />
              <input ref={input} type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} aria-label="搜索地点" placeholder="搜索楼栋、场地或设施" />
              {query && <button className="clear-search" type="button" aria-label="清除搜索" onClick={() => { setQuery(''); input.current?.focus() }}><X size={15} /></button>}
            </label>
            <div className="filters" role="group" aria-label="筛选地点">
              {filters.map((item) => (
                <button type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}</button>
              ))}
            </div>
          </div>
          <div className="directory-results" ref={results}>
            {matching.length === 0 && (
              <div className="empty-results"><Search aria-hidden="true" size={24} /><p>没有找到匹配的地点</p><button type="button" className="plain-button" onClick={() => { setQuery(''); setFilter('all'); input.current?.focus() }}>查看全部地点</button></div>
            )}
            {visibleGroups.map((category) => {
              const group = matching.filter((place) => place.category === category)
              return group.length > 0 && (
                <section className="location-group" key={category}>
                  <h3>{categoryNames[category]}</h3>
                  <ul>
                    {group.map((place) => (
                      <li key={place.id}>
                        <button className="directory-row" data-place={place.id} type="button" onClick={() => {
                          previousSelection.current = document.activeElement as HTMLElement | null
                          onSelect(place.id)
                        }}>
                          <PlaceIcon place={place} />
                          <span className="row-text"><strong>{place.name}</strong><small>{place.area}</small></span>
                          <ArrowRight className="row-arrow" size={16} strokeWidth={1.6} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      )}
    </aside>
  )
}

export default function App() {
  const [mode, setMode] = useState<ViewMode>('orbit')
  const [selected, setSelected] = useState<Place>()
  const [showAbout, setShowAbout] = useState(false)

  function openPlace(id: string): void {
    const place = placeIndex.get(id)
    if (!place) return
    setSelected(place)
    if (window.matchMedia('(max-width: 760px)').matches && window.scrollY > 128) {
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    }
  }

  return (
    <div className="app-shell">
      <header className="masthead">
        <h1 className="identity">
          <img className="school-lockup" src={import.meta.env.BASE_URL + 'school-lockup.png'} alt="北师大二附中" width="223" height="55" />
        </h1>
        <div className="view-switch" role="group" aria-label="地图视角">
          <button type="button" aria-pressed={mode === 'orbit'} onClick={() => setMode('orbit')}><Box size={16} aria-hidden="true" />三维地图</button>
          <button type="button" aria-pressed={mode === 'plan'} onClick={() => setMode('plan')}><Map size={16} aria-hidden="true" />俯视地图</button>
          <a href={import.meta.env.BASE_URL + 'tour/index.html'} target="_blank" rel="noopener" title="在新标签页打开模拟航拍漫游">
            <Drone size={16} aria-hidden="true" />航拍漫游
          </a>
        </div>
        <div className="header-actions">
          <a className="header-action" href={campusPanorama} target="_blank" rel="noreferrer">
            <Binoculars size={17} aria-hidden="true" /><span>实景全景</span><ArrowUpRight className="external-icon" size={13} aria-hidden="true" />
          </a>
          <button className="header-action" type="button" aria-haspopup="dialog" onClick={() => setShowAbout(true)}>
            <Info size={17} aria-hidden="true" /><span>关于作者</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <CampusMap mode={mode} selected={selected} onSelect={openPlace} />
        <Directory selected={selected} onSelect={openPlace} onDeselect={() => setSelected(undefined)} />
      </main>
      {showAbout && <AboutDialog onClose={() => setShowAbout(false)} />}
    </div>
  )
}
