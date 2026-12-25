import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  ChevronDown,
  ClipboardList,
  ClipboardPlus,
  Database,
  FileText,
  LayoutDashboard,
  Loader2,
  Menu,
  MessageSquareText,
  Moon,
  Monitor,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  Stethoscope,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { checkHealth, extractApiError } from '../services/api'
import { loadDemoData, notifyDataChanged, resetDemoData } from '../services/demoService'
import { getPatients } from '../services/patientService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { useTheme } from '../contexts/ThemeContext'
import { patientLabel } from '../utils/patientLabel'
import Breadcrumbs from './Breadcrumbs'
import GlobalSearch from './GlobalSearch'
import SafetyNotice from './SafetyNotice'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/patients', label: 'Patient Directory', icon: Users },
  { to: '/doctors', label: 'Doctors', icon: Stethoscope },
  { to: '/visits/new', label: 'Record Visit', icon: ClipboardPlus },
  { to: '/briefs', label: 'Pre-Visit Brief', icon: FileText },
  { to: '/chat', label: 'Ask the Chart', icon: MessageSquareText },
  { to: '/follow-ups', label: 'Follow-ups', icon: ClipboardList },
  { to: '/activity-log', label: 'Activity Log', icon: ScrollText },
]

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 1024)
  const [health, setHealth] = useState({ status: 'checking', detail: '' })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [demoProgress, setDemoProgress] = useState(null)
  const [demoBanner, setDemoBanner] = useState(null)
  const progressTimer = useRef(null)
  const hideTimer = useRef(null)
  const demoLoading = demoProgress?.status === 'loading'

  const navigate = useNavigate()
  const { pathname } = useLocation()

  // On phones/tablets the sidebar overlays the page, so close it once the user has navigated.
  useEffect(() => {
    if (window.innerWidth < 1024) setSidebarOpen(false)
  }, [pathname])
  const { theme, setTheme } = useTheme()
  const { addLog } = useActivityLog()
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

  const fetchHealth = useCallback(async () => {
    try {
      const data = await checkHealth()
      setHealth({
        status: data?.status === 'ok' ? 'connected' : 'error',
        detail: data?.version ? `v${data.version}` : '',
      })
    } catch (err) {
      const parsed = extractApiError(err)
      setHealth({ status: 'error', detail: parsed.message })
    }
  }, [])

  const verifyBackend = () => {
    setHealth((prev) => ({ ...prev, status: 'checking' }))
    fetchHealth()
  }

  useEffect(() => {
    fetchHealth()
  }, [fetchHealth])

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Cmd+K / Ctrl+K works everywhere, including inside text fields.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((open) => !open)
        return
      }
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.ctrlKey || e.metaKey || e.altKey) return

      const shortcuts = {
        '/': () => { e.preventDefault(); setSearchOpen(true) },
        'd': () => navigate('/doctors'),
        'n': () => navigate('/visits/new'),
        'b': () => navigate('/briefs'),
        'c': () => navigate('/chat'),
        'f': () => navigate('/follow-ups'),
        '?': () => setShowShortcuts((prev) => !prev),
      }
      shortcuts[e.key]?.()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [navigate])

  useEffect(
    () => () => {
      clearInterval(progressTimer.current)
      clearTimeout(hideTimer.current)
    },
    []
  )

  const finishProgress = (status) => {
    clearInterval(progressTimer.current)
    setDemoProgress((prev) => ({ ...prev, status, value: status === 'done' ? 100 : prev.value }))
    hideTimer.current = setTimeout(() => setDemoProgress(null), status === 'done' ? 1500 : 3000)
  }

  const handleLoadDemo = async () => {
    clearTimeout(hideTimer.current)
    setDemoBanner(null)
    const startedAt = Date.now()
    setDemoProgress({ value: 2, seconds: 0, status: 'loading' })
    // The server gives no progress events, so the bar eases toward 90% and only completes on the real response.
    progressTimer.current = setInterval(() => {
      const elapsed = Date.now() - startedAt
      setDemoProgress((prev) =>
        prev?.status === 'loading'
          ? { ...prev, value: Math.max(2, 90 * (1 - Math.exp(-elapsed / 6000))), seconds: Math.floor(elapsed / 1000) }
          : prev
      )
    }, 200)

    try {
      const res = await loadDemoData()
      finishProgress('done')

      if (!res.patients_loaded) {
        setDemoBanner({ tone: 'info', text: res.message })
        return
      }

      setDemoBanner(
        res.hindsight_retained
          ? { tone: 'success', text: res.message }
          : { tone: 'warning', text: `${res.message} Saving to patient memory failed, so briefs and chart answers may be incomplete.` }
      )
      notifyDataChanged()

      const patientList = await getPatients()
        .then((data) => data?.patients || [])
        .catch(() => [])
      addLog(`Demo data loaded (${res.patients_loaded} patients, ${res.visits_loaded} visits)`, 'demo_loaded', {
        action: 'Load Demo Data',
        patients: patientList.length
          ? patientList.map((p) => patientLabel(p.patient_id, p.full_name)).join(', ')
          : `${res.patients_loaded} synthetic patients`,
        visits: `${res.visits_loaded} clinical visits across all patients`,
        doctors: `${res.doctors_loaded ?? 0} synthetic doctors`,
        hindsightMemory: res.hindsight_retained ? 'Saved' : 'Failed to save',
        result: res.message,
      })
    } catch (err) {
      finishProgress('error')
      setDemoBanner({ tone: 'error', text: `Failed to load demo data. ${extractApiError(err).message}` })
    }
  }

  const handleResetDemo = async () => {
    setResetting(true)
    try {
      await resetDemoData()
      addLog('Demo data reset', 'demo_reset', {
        action: 'Reset Demo Data',
        result: 'All in-memory patient, visit and doctor data cleared',
      })
      setConfirmReset(false)
      setDemoProgress(null)
      setDemoBanner({ tone: 'info', text: 'Demo data cleared.' })
      notifyDataChanged()
    } catch {
      // silent
    } finally {
      setResetting(false)
    }
  }

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
      isActive
        ? 'bg-olive-50 text-olive-800 ring-1 ring-olive-200/80 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30'
        : 'text-greige-600 hover:bg-greige-100 hover:text-greige-900 dark:text-greige-400 dark:hover:bg-white/5 dark:hover:text-greige-200'
    }`

  const themeButtons = [
    { value: 'light', icon: Sun, label: 'Light' },
    { value: 'dark', icon: Moon, label: 'Dark' },
    { value: 'system', icon: Monitor, label: 'System' },
  ]

  return (
    <div className="min-h-screen bg-paper text-greige-900 print:bg-white dark:bg-ink-950 dark:text-greige-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-greige-900/30 backdrop-blur-[1px] lg:hidden print:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col border-r border-greige-200 bg-white transition-transform duration-200 dark:border-white/10 dark:bg-ink-900 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-greige-200 px-5 dark:border-white/10">
          <Link to="/" className="flex items-center gap-2.5" aria-label="ContinuityPlus home page">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-olive-700 text-white shadow-xs dark:bg-olive-600">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-greige-900 dark:text-white">
                ContinuityPlus
              </p>
              <p className="text-[11px] font-medium text-greige-500 dark:text-greige-500">
                Every visit remembers.
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-greige-500 hover:bg-greige-100 dark:text-greige-400 dark:hover:bg-white/5"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navLinkClass}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        {/* Settings Panel */}
        <div className="shrink-0 border-t border-greige-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setSettingsOpen(!settingsOpen)}
            className="flex w-full items-center justify-between px-5 py-3 text-xs font-semibold text-greige-600 transition hover:bg-greige-50 dark:text-greige-400 dark:hover:bg-white/5"
          >
            <span className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Settings
            </span>
            <ChevronDown className={`h-4 w-4 transition-transform ${settingsOpen ? 'rotate-180' : ''}`} />
          </button>

          {settingsOpen && (
            <div className="space-y-4 border-t border-greige-100 px-5 py-4 dark:border-white/10">
              {/* Theme Toggle */}
              <div>
                <p className="mb-2 text-[11px] font-semibold text-greige-500 dark:text-greige-400">
                  Theme
                </p>
                <div className="flex gap-1">
                  {themeButtons.map(({ value, icon: Icon, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTheme(value)}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                        theme === value
                          ? 'bg-olive-700 text-white shadow-xs dark:bg-olive-600'
                          : 'border border-greige-200 bg-white text-greige-600 hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Backend Status */}
              <div className="rounded-lg border border-greige-200 bg-greige-50 p-3 dark:border-white/10 dark:bg-white/5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-greige-600 dark:text-greige-400">
                    Backend Status
                  </span>
                  <button
                    type="button"
                    onClick={verifyBackend}
                    className="rounded p-1 text-greige-500 transition hover:bg-greige-200/70 hover:text-greige-800 dark:hover:bg-white/10 dark:hover:text-greige-200"
                    title="Recheck backend health"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${health.status === 'checking' ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      health.status === 'connected'
                        ? 'bg-emerald-500'
                        : health.status === 'checking'
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    }`}
                  />
                  <span className="text-xs font-medium text-greige-800 dark:text-greige-200">
                    {health.status === 'connected'
                      ? `Connected ${health.detail}`
                      : health.status === 'checking'
                        ? 'Checking...'
                        : 'Unavailable'}
                  </span>
                </div>
              </div>

              {/* Demo Data Controls */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-greige-500 dark:text-greige-400">
                  Demo Data
                </p>

                <button
                  type="button"
                  onClick={handleLoadDemo}
                  disabled={demoLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-olive-300 bg-olive-50 px-3 py-2 text-xs font-semibold text-olive-800 transition hover:bg-olive-100 disabled:cursor-wait disabled:opacity-70 dark:border-olive-500/30 dark:bg-olive-500/10 dark:text-olive-300 dark:hover:bg-olive-500/20"
                >
                  {demoLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Database className="h-3.5 w-3.5" />
                  )}
                  {demoLoading ? 'Loading demo data...' : 'Load Demo Data'}
                </button>

                {demoProgress && (
                  <div
                    role="progressbar"
                    aria-label="Loading demo data"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(demoProgress.value)}
                  >
                    <div className="h-1.5 overflow-hidden rounded-full bg-greige-200 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full transition-[width,background-color] duration-300 ease-out ${
                          demoProgress.status === 'error'
                            ? 'bg-rose-500'
                            : demoProgress.status === 'done'
                              ? 'bg-emerald-500'
                              : 'bg-olive-600 dark:bg-olive-500'
                        }`}
                        style={{ width: `${demoProgress.value}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium text-greige-500 dark:text-greige-400">
                      <span>
                        {demoProgress.status === 'loading'
                          ? 'Saving patients & visits to memory...'
                          : demoProgress.status === 'done'
                            ? 'Done'
                            : 'Stopped'}
                      </span>
                      <span className="tabular-nums">{demoProgress.seconds}s</span>
                    </div>
                  </div>
                )}

                {demoBanner && (
                  <p
                    role="status"
                    className={`rounded-md px-3 py-1.5 text-[11px] font-medium leading-relaxed ${
                      {
                        success: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300',
                        warning: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
                        error: 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300',
                        info: 'bg-greige-100 text-greige-700 dark:bg-white/5 dark:text-greige-300',
                      }[demoBanner.tone]
                    }`}
                  >
                    {demoBanner.text}
                  </p>
                )}

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-greige-200 bg-white px-3 py-2 text-xs font-semibold text-greige-600 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset Demo Data
                  </button>
                ) : (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 dark:border-rose-500/30 dark:bg-rose-500/10">
                    <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                      Are you sure? This clears all session data.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={handleResetDemo}
                        disabled={resetting}
                        className="flex-1 rounded-md bg-rose-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {resetting ? 'Resetting...' : 'Yes, Reset'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="flex-1 rounded-md border border-greige-300 bg-white px-2 py-1.5 text-xs font-semibold text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[10px] leading-relaxed text-greige-500 dark:text-greige-500">
                Clinical documentation assistant for synthetic patients only. Not for diagnosis or treatment.
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div
        className={`flex min-h-screen flex-col transition-[margin] duration-200 print:!ml-0 ${
          sidebarOpen ? 'lg:ml-68' : 'ml-0'
        }`}
      >
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-greige-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8 dark:border-white/10 dark:bg-ink-900/95">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg border border-greige-200 p-2 text-greige-600 hover:bg-greige-100 dark:border-white/10 dark:text-greige-400 dark:hover:bg-white/5"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border sm:w-72 sm:flex-none border-greige-200 bg-greige-50/80 px-3 py-1.5 text-left text-sm text-greige-500 transition hover:border-greige-300 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-greige-400 dark:hover:bg-white/10"
              aria-label="Search everything"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">Search everything...</span>
              <kbd className="hidden rounded border border-greige-200 bg-white px-1.5 font-mono text-[10px] font-semibold text-greige-500 sm:inline dark:border-white/10 dark:bg-transparent">
                {isMac ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>
          </div>
          <SafetyNotice compact />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 print:!mx-0 print:!max-w-full print:!px-0">
          <Breadcrumbs />
          <Outlet />
        </main>
      </div>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Keyboard Shortcuts Cheat Sheet */}
      {showShortcuts && (
        <div className="fixed bottom-4 right-4 z-50 w-56 rounded-xl border border-greige-200 bg-white p-4 shadow-lg dark:border-white/10 dark:bg-ink-900">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-greige-700 dark:text-greige-200">Keyboard Shortcuts</span>
            <button
              type="button"
              onClick={() => setShowShortcuts(false)}
              className="rounded p-0.5 text-greige-400 hover:text-greige-600 dark:hover:text-greige-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-1.5 text-[11px]">
            {[
              ['/', 'Search everything'],
              [isMac ? '⌘K' : 'Ctrl K', 'Search from anywhere'],
              ['D', 'Doctors'],
              ['N', 'Record Visit'],
              ['B', 'Pre-Visit Brief'],
              ['C', 'Ask the Chart'],
              ['F', 'Follow-ups'],
              ['?', 'Toggle this panel'],
            ].map(([key, desc]) => (
              <div key={key} className="flex items-center justify-between">
                <span className="text-greige-500 dark:text-greige-400">{desc}</span>
                <kbd className="rounded border border-greige-200 bg-greige-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-greige-700 dark:border-white/10 dark:bg-white/5 dark:text-greige-300">
                  {key}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
