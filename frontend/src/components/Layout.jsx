import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  Activity,
  ClipboardPlus,
  FileText,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  RefreshCw,
  Users,
  X,
} from 'lucide-react'
import { checkHealth, extractApiError } from '../services/api'
import SafetyNotice from './SafetyNotice'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/patients', label: 'Patient Directory', icon: Users },
  { to: '/visits/new', label: 'Record Visit', icon: ClipboardPlus },
  { to: '/briefs', label: 'Pre-Visit Brief', icon: FileText },
  { to: '/chat', label: 'Ask the Chart', icon: MessageSquareText },
]

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [health, setHealth] = useState({ status: 'checking', detail: '' })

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

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
      isActive
        ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200/80'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-slate-900">
                ContinuityPlus
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Every visit remembers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navLinkClass}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Backend Status
              </span>
              <button
                type="button"
                onClick={verifyBackend}
                className="rounded p-1 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800"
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
              <span className="text-xs font-medium text-slate-800">
                {health.status === 'connected'
                  ? `Connected ${health.detail}`
                  : health.status === 'checking'
                    ? 'Checking /health...'
                    : 'Unavailable'}
              </span>
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Clinical documentation assistant for synthetic patients only. Not for diagnosis or treatment.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <span className="text-sm font-bold text-slate-900">ContinuityPlus</span>
              <span className="ml-2 hidden text-xs text-slate-500 sm:inline">
                Every visit remembers.
              </span>
            </div>
            <div className="hidden lg:block">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Patient Continuity Agent
              </p>
            </div>
          </div>
          <SafetyNotice compact />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
