import { ArrowUpRight, CircleDot, GitFork, GitPullRequest, Star, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { mapSources, osmCopyright, type Source } from './data/campus'

const media = import.meta.env.BASE_URL + 'about/'
const tabs = [
  { id: 'project', label: '项目与作者' },
  { id: 'sources', label: '资料来源' },
] as const
const models = [
  { label: 'GPT', icon: 'gpt.svg' },
  { label: 'Claude', icon: 'claude.svg' },
  { label: 'Gemini', icon: 'gemini.png' },
]
const configuredRepo = import.meta.env.VITE_GITHUB_REPOSITORY?.trim() ?? ''
const repository = /^[\w-]+\/[A-Za-z0-9_-][\w.-]*$/.test(configuredRepo)
  ? configuredRepo
  : 'NemoArce2007/shsbnu-campus-map'
const repoUrl = 'https://github.com/' + repository

export function SourceLink({ source }: { source: Source }) {
  return (
    <a className="source-link" href={source.href} target="_blank" rel="noreferrer">
      <span>{source.title}</span><ArrowUpRight size={15} aria-hidden="true" />
    </a>
  )
}

function ProjectInfo() {
  return (
    <>
      <section className="about-author-section" aria-labelledby="about-author-title">
        <h3 id="about-author-title">关于作者</h3>
        <div className="about-author">
          <div>
            <p className="author-name">徐赫铖</p>
            <p className="author-class">北师大二附中 25 届 11 班</p>
            <p className="author-note">微信添加时请备注班级和来意。</p>
          </div>
          <a className="author-qr-link" href={media + 'wechat.png'} target="_blank" rel="noreferrer" aria-label="查看徐赫铖的微信二维码大图">
            <span className="author-qr"><img src={media + 'wechat.png'} width="428" height="426" alt="徐赫铖的微信二维码" /></span>
            <span>微信扫码 <ArrowUpRight size={12} aria-hidden="true" /></span>
          </a>
        </div>
      </section>

      <section className="about-section" aria-labelledby="about-sponsor-title">
        <h3 id="about-sponsor-title">赞助商</h3>
        <a className="sponsor-link" href="https://yu3jia.top/" target="_blank" rel="noreferrer">
          <span className="sponsor-name">御三家</span>
          <span className="sponsor-models">
            {models.map((model) => (
              <span className="sponsor-model" key={model.label}>
                <img src={media + model.icon} width="22" height="22" alt="" />
                <span>{model.label}</span>
              </span>
            ))}
          </span>
          <ArrowUpRight className="sponsor-arrow" size={16} aria-hidden="true" />
        </a>
        <p className="sponsor-description">提供 GPT、Claude、Gemini、Grok 等海外 AI 会员代充服务。</p>
      </section>

      <section className="about-section" aria-labelledby="about-repo-title">
        <h3 id="about-repo-title">贡献仓库</h3>
        <div className="repo-heading">
          <GitFork size={18} aria-hidden="true" />
          <a href={repoUrl} target="_blank" rel="noreferrer">{repository}</a>
        </div>
        <p className="repo-copy">欢迎补充校园资料、纠正点位和参与代码改进。</p>
        <div className="repo-actions">
          <a className="plain-button" href={repoUrl + '/issues/new/choose'} target="_blank" rel="noreferrer"><CircleDot size={14} aria-hidden="true" /> 提 Issue</a>
          <a className="plain-button" href={repoUrl + '/pulls'} target="_blank" rel="noreferrer"><GitPullRequest size={14} aria-hidden="true" /> 提交 PR</a>
          <a className="plain-button repo-star" href={repoUrl} target="_blank" rel="noreferrer" aria-label="到 GitHub 给项目点 Star"><Star size={14} aria-hidden="true" /> 点 Star</a>
        </div>
      </section>
    </>
  )
}

export function AboutDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [active, setActive] = useState<(typeof tabs)[number]['id']>('project')

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  function moveTab(event: KeyboardEvent<HTMLDivElement>): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const index = tabs.findIndex((tab) => tab.id === active)
    const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1]
      : tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
    setActive(next.id)
    event.currentTarget.querySelector<HTMLButtonElement>('#about-tab-' + next.id)?.focus()
  }

  return (
    <dialog
      className="about-dialog"
      ref={dialog}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close() }}
      aria-labelledby="about-title"
    >
      <div className="dialog-body">
        <div className="dialog-header">
          <h2 id="about-title">关于校园地图</h2>
          <button className="icon-button" type="button" onClick={() => dialog.current?.close()} aria-label="关闭关于窗口"><X size={19} aria-hidden="true" /></button>
        </div>
        <div className="about-tabs" role="tablist" aria-label="关于校园地图的栏目" onKeyDown={moveTab}>
          {tabs.map((tab) => (
            <button
              type="button"
              role="tab"
              key={tab.id}
              id={'about-tab-' + tab.id}
              aria-selected={active === tab.id}
              aria-controls={'about-panel-' + tab.id}
              tabIndex={active === tab.id ? 0 : -1}
              onClick={() => setActive(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="about-panel" id="about-panel-project" role="tabpanel" aria-labelledby="about-tab-project" hidden={active !== 'project'} tabIndex={0}>
          <ProjectInfo />
        </div>
        <div className="about-panel about-sources" id="about-panel-sources" role="tabpanel" aria-labelledby="about-tab-sources" hidden={active !== 'sources'} tabIndex={0}>
          <p>校园轮廓和主要道路来自 OSM。地点以校方资料、720 云校园实景和校友确认信息校对，卫星影像用于核对布局。</p>
          <p>建筑高度、立面、绿化和部分铺装为示意。实景入口打开 720 云原页面，场景的可见范围由 720 云决定。</p>
          <ul className="source-list">{mapSources.map((source) => <li key={source.href}><SourceLink source={source} /></li>)}</ul>
          <a className="license-link" href={osmCopyright} target="_blank" rel="noreferrer">OSM 数据采用 ODbL 许可 <ArrowUpRight size={13} aria-hidden="true" /></a>
        </div>
      </div>
    </dialog>
  )
}
