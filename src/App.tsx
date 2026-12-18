import { useCallback, useEffect, useState } from 'react'
import { Activity, CheckCircle2, FlagTriangleRight, Gauge, ListOrdered, RefreshCw, Settings2, X, XCircle } from 'lucide-react'
import type { DashboardData, View } from '@/types/dashboard'
import { exportWorkbook, isDashboardData, parseWorkbook } from '@/lib/workbook'
import { LiveLeaderboard } from '@/components/LiveLeaderboard'
import { AllRaces } from '@/components/AllRaces'
import { DataManager } from '@/components/DataManager'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PasswordGate } from '@/components/PasswordGate'
import { MANAGER_PASSWORD_SHA256, MANAGER_SESSION_KEY } from '@/config'
import { findGithubWorkbookUrl } from '@/lib/githubWorkbook'
import './App.css'

const STORAGE_KEY = 'rc-racing-dashboard-v1'

const viewFromHash = (): View => {
  const value = window.location.hash.replace('#', '')
  return value === 'races' || value === 'manage' ? value : 'live'
}

interface ConfirmState {
  title: string
  description: string
  action: () => void
  confirmLabel?: string
}

export default function App() {
  const [view, setView] = useState<View>(viewFromHash)
  const [data, setData] = useState<DashboardData | null>(null)
  const [source, setSource] = useState<'bundled' | 'local'>('bundled')
  const [dataOrigin, setDataOrigin] = useState<'github' | 'bundled'>('bundled')
  const [managerUnlocked, setManagerUnlocked] = useState(() => {
    try { return window.sessionStorage.getItem(MANAGER_SESSION_KEY) === 'true' } catch { return false }
  })
  const [fileName, setFileName] = useState('data.xlsx')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)

  const loadDefaultData = useCallback(async () => {
    setLoading(true)
    setError('')
    let remoteWarning = ''
    try {
      let remoteUrl: string | null = null
      try {
        remoteUrl = await findGithubWorkbookUrl()
        if (remoteUrl) {
          const remoteResponse = await fetch(remoteUrl, { cache: 'no-store' })
          if (!remoteResponse.ok) throw new Error(`GitHub workbook returned ${remoteResponse.status}.`)
          const remoteData = parseWorkbook(await remoteResponse.arrayBuffer())
          setData(remoteData)
          setSource('bundled')
          setDataOrigin('github')
          setFileName('data.xlsx · GitHub')
          return
        }
      } catch (reason) {
        remoteWarning = remoteUrl ? 'The GitHub workbook could not be read. The bundled copy is being used instead.' : reason instanceof Error ? reason.message : ''
      }

      const response = await fetch(`${import.meta.env.BASE_URL}data.xlsx`, { cache: 'no-store' })
      if (!response.ok) throw new Error(`Could not load data.xlsx (${response.status}).`)
      const nextData = parseWorkbook(await response.arrayBuffer())
      setData(nextData)
      setSource('bundled')
      setDataOrigin('bundled')
      setFileName('data.xlsx')
      if (remoteWarning && remoteUrl) setToast({ type: 'error', text: remoteWarning })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The workbook could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const onHashChange = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (isDashboardData(parsed)) {
          setData(parsed)
          setSource('local')
          setFileName('Local browser copy')
          setLoading(false)
          return
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY)
    }
    void loadDefaultData()
  }, [loadDefaultData])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const saveLocal = (nextData: DashboardData, nextFileName?: string) => {
    const stamped = { ...nextData, updatedAt: new Date().toISOString() }
    setData(stamped)
    setSource('local')
    if (nextFileName) setFileName(nextFileName)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped))
    } catch {
      setToast({ type: 'error', text: 'The change is visible, but browser storage is full. Export the workbook now to keep your work.' })
    }
  }

  const handleUpload = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setToast({ type: 'error', text: 'Please choose an .xlsx workbook.' })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast({ type: 'error', text: 'The workbook is larger than 5 MB. Please reduce its size before uploading.' })
      return
    }
    setBusy(true)
    try {
      const nextData = parseWorkbook(await file.arrayBuffer())
      saveLocal(nextData, file.name)
      setToast({ type: 'success', text: `${file.name} loaded. The dashboard is now using this browser copy.` })
    } catch (reason) {
      setToast({ type: 'error', text: reason instanceof Error ? reason.message : 'The workbook could not be read.' })
    } finally {
      setBusy(false)
    }
  }

  const handleExport = () => {
    if (!data) return
    const url = URL.createObjectURL(exportWorkbook(data))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'data.xlsx'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setToast({ type: 'success', text: 'data.xlsx exported. Replace public/data.xlsx in the repository to publish these changes.' })
  }

  const handleReset = async () => {
    window.localStorage.removeItem(STORAGE_KEY)
    await loadDefaultData()
    setToast({ type: 'success', text: 'The original workbook has been restored.' })
  }

  const unlockManager = async (password: string) => {
    const bytes = new TextEncoder().encode(password)
    const digest = await window.crypto.subtle.digest('SHA-256', bytes)
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    if (hash !== MANAGER_PASSWORD_SHA256) return false
    try { window.sessionStorage.setItem(MANAGER_SESSION_KEY, 'true') } catch { /* Access still applies to this render. */ }
    setManagerUnlocked(true)
    return true
  }

  const lockManager = () => {
    try { window.sessionStorage.removeItem(MANAGER_SESSION_KEY) } catch { /* The local state is still locked. */ }
    setManagerUnlocked(false)
  }

  const visibleGames = data?.games.filter((game) => game.show) ?? []
  const formattedUpdate = data ? new Intl.DateTimeFormat('en-HK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(data.updatedAt)) : ''
  const hero = view === 'live'
    ? { kicker: 'Live timing', subtitle: 'RC Racing Competition' }
    : view === 'races'
      ? { kicker: 'Race directory', subtitle: 'All Races & Participants' }
      : { kicker: 'Data control', subtitle: 'Workbook & Results Manager' }

  return (
    <div className="app-shell">
      <div className="track-decoration" aria-hidden="true"><span /><span /><span /></div>
      <header className="site-header">
        <a className="brand" href="#live" aria-label="Youth College (International) — RC Racing Dashboard home">
          <img className="brand-mark" src={`${import.meta.env.BASE_URL}logo.jpg`} alt="" width="44" height="44" />
          <span className="brand-name"><strong>Youth College</strong><small>(International)</small></span>
        </a>
        <nav className="main-nav" aria-label="Dashboard navigation">
          <a href="#live" className={view === 'live' ? 'active' : ''} aria-current={view === 'live' ? 'page' : undefined}><Activity size={17} />Live Leaderboard</a>
          <a href="#races" className={view === 'races' ? 'active' : ''} aria-current={view === 'races' ? 'page' : undefined}><ListOrdered size={17} />All Races</a>
        </nav>
        <a href="#manage" className={`manage-link${view === 'manage' ? ' active' : ''}`} aria-current={view === 'manage' ? 'page' : undefined}><Settings2 size={17} /><span>Manage data</span></a>
      </header>

      <main>
        <section className="hero" aria-labelledby="event-title">
          <div className="hero-badges">
            <span className="hero-kicker"><Gauge size={14} aria-hidden="true" />{hero.kicker}</span>
            {data && <span className="update-badge"><RefreshCw size={13} aria-hidden="true" />Updated {formattedUpdate}</span>}
          </div>
          <h1 id="event-title">Christmas Cup Inter-school RC Car Competition 2026</h1>
          <p>{hero.subtitle}</p>
          {data && view !== 'manage' && (
            <div className="event-stats" aria-label="Event summary">
              <span><strong>{visibleGames.length}</strong> visible races</span>
              <span><strong>{data.drivers.length}</strong> registered drivers</span>
              <span><strong>{data.games.length}</strong> scheduled games</span>
            </div>
          )}
        </section>

        <div className="content-wrap">
          {loading && <div className="loading-state" role="status"><span className="loading-flag"><FlagTriangleRight size={26} /></span><p>Loading event data…</p></div>}
          {!loading && error && <div className="error-state" role="alert"><XCircle size={28} /><h2>Event data unavailable</h2><p>{error}</p><button className="button button-primary" onClick={() => void loadDefaultData()}><RefreshCw size={17} />Try again</button></div>}
          {!loading && !error && data && view === 'live' && <LiveLeaderboard data={data} games={visibleGames} />}
          {!loading && !error && data && view === 'races' && <AllRaces data={data} games={visibleGames} totalGames={data.games.length} />}
          {!loading && !error && data && view === 'manage' && (managerUnlocked ? (
            <DataManager
              data={data}
              source={source}
              origin={dataOrigin}
              fileName={fileName}
              busy={busy}
              onChange={saveLocal}
              onUpload={(file) => void handleUpload(file)}
              onExport={handleExport}
              onReset={() => void handleReset()}
              onLock={lockManager}
              onConfirm={(title, description, action, confirmLabel) => setConfirm({ title, description, action, confirmLabel })}
            />
          ) : <PasswordGate onUnlock={unlockManager} />)}
        </div>
      </main>

      <footer><FlagTriangleRight size={15} aria-hidden="true" /><span>Excel-powered static dashboard</span><span className="footer-dot">•</span><span>No server required</span></footer>

      {toast && <div className={`toast toast--${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.type === 'success' ? <CheckCircle2 size={19} /> : <XCircle size={19} />}<span>{toast.text}</span><button onClick={() => setToast(null)} aria-label="Dismiss notification"><X size={17} /></button></div>}
      <ConfirmDialog open={Boolean(confirm)} title={confirm?.title ?? ''} description={confirm?.description ?? ''} confirmLabel={confirm?.confirmLabel} onConfirm={() => confirm?.action()} onClose={() => setConfirm(null)} />
    </div>
  )
}
