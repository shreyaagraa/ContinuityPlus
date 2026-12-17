import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, CircleDashed, MinusCircle } from 'lucide-react'
import { extractApiError } from '../services/api'
import { getFollowUps, updateFollowUpStatus } from '../services/followupService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import BackendErrorBanner from '../components/BackendErrorBanner'
import SafetyNotice from '../components/SafetyNotice'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
  { key: 'not_applicable', label: 'Not Applicable' },
]

const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    icon: CircleDashed,
    badge: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-700',
  },
  completed: {
    label: 'Completed',
    icon: CheckCircle2,
    badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-700',
  },
  not_applicable: {
    label: 'Not Applicable',
    icon: MinusCircle,
    badge: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-white/5 dark:text-slate-400 dark:ring-slate-600',
  },
}

export default function FollowUpsPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [updating, setUpdating] = useState(null)
  const { addLog } = useActivityLog()

  const fetchItems = useCallback(async () => {
    try {
      const data = await getFollowUps()
      setItems(data?.items || [])
      setError('')
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadItems = () => {
    setLoading(true)
    setError('')
    fetchItems()
  }

  useEffect(() => {
    fetchItems()
  }, [fetchItems])

  const handleStatusChange = async (itemId, newStatus) => {
    setUpdating(itemId)
    try {
      const updated = await updateFollowUpStatus(itemId, newStatus)
      setItems((prev) =>
        prev.map((item) => (item.item_id === updated.item_id ? updated : item))
      )
      const item = items.find((i) => i.item_id === itemId)
      const patientLabel = item?.patient_name ? `${item.patient_id} (${item.patient_name})` : item?.patient_id || 'Unknown'
      addLog(`Follow-up for ${patientLabel} changed to ${newStatus}`, 'followup_updated', {
        action: 'Update Follow-up Status',
        patient: patientLabel,
        description: item?.description || itemId,
        previousStatus: item?.status || 'Unknown',
        newStatus,
      })
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setUpdating(null)
    }
  }

  const filtered = filter === 'all' ? items : items.filter((item) => item.status === filter)

  const pendingCount = items.filter((i) => i.status === 'pending').length
  const completedCount = items.filter((i) => i.status === 'completed').length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Follow-up Management
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Track pending documentation, outstanding follow-ups, and incomplete items across all patients.
        </p>
      </div>

      <BackendErrorBanner message={error} onRetry={loadItems} retrying={loading} />

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-gray-900">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Items
          </span>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {loading ? '—' : items.length}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 shadow-2xs dark:border-amber-500/30 dark:bg-amber-900/20">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Pending
          </span>
          <p className="mt-1 text-2xl font-bold text-amber-900 dark:text-amber-200">
            {loading ? '—' : pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs dark:border-emerald-500/30 dark:bg-emerald-900/20">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Completed
          </span>
          <p className="mt-1 text-2xl font-bold text-emerald-900 dark:text-emerald-200">
            {loading ? '—' : completedCount}
          </p>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Filter:
        </span>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === f.key
                ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/60 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-600 dark:hover:bg-teal-900/30'
            }`}
          >
            {f.label}
            {f.key === 'pending' && !loading && pendingCount > 0 && (
              <span className="ml-1.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Items List */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-white/10 dark:bg-gray-900">
        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100 dark:bg-white/5" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
              {items.length === 0
                ? 'No follow-up items found'
                : `No ${filter === 'all' ? '' : filter.replace('_', ' ')} items`}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {items.length === 0
                ? 'Load demo data or record visits with pending/missing items to see follow-ups here.'
                : 'Try a different filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {filtered.map((item) => {
              const config = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending
              const StatusIcon = config.icon
              return (
                <div
                  key={item.item_id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/patients/${encodeURIComponent(item.patient_id)}`}
                        className="rounded-md bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200/70 hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30 dark:hover:bg-teal-500/20"
                      >
                        {item.patient_id}
                      </Link>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${config.badge}`}>
                        <StatusIcon className="h-3 w-3" />
                        {config.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200">{item.description}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Visit: {item.visit_date || 'Date not recorded'} &middot; {item.visit_id}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <select
                      value={item.status}
                      disabled={updating === item.item_id}
                      onChange={(e) => handleStatusChange(item.item_id, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                    >
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                      <option value="not_applicable">Not Applicable</option>
                    </select>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <SafetyNotice />
    </div>
  )
}
