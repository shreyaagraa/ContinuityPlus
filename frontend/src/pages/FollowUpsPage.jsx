import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, CircleDashed, MinusCircle, Search, X } from 'lucide-react'
import { extractApiError } from '../services/api'
import { getFollowUps, updateFollowUpStatus } from '../services/followupService'
import { DATA_CHANGED_EVENT } from '../services/demoService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { patientLabel } from '../utils/patientLabel'
import { formatDate, isoDate, timeAgo } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientAvatar from '../components/PatientAvatar'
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
    badge: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  },
  completed: {
    label: 'Completed',
    icon: CheckCircle2,
    badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
  },
  not_applicable: {
    label: 'Not Applicable',
    icon: MinusCircle,
    badge: 'bg-greige-100 text-greige-600 ring-greige-200 dark:bg-white/5 dark:text-greige-400 dark:ring-white/10',
  },
}

export default function FollowUpsPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [searchParams] = useSearchParams()
  const qParam = searchParams.get('q') || ''
  const [searchQuery, setSearchQuery] = useState(qParam)
  const [syncedQ, setSyncedQ] = useState(qParam)
  const [updating, setUpdating] = useState(null)
  const [selected, setSelected] = useState(() => new Set())
  const [bulkUpdating, setBulkUpdating] = useState(false)
  const { addLog } = useActivityLog()

  // A new ?q= (from search or a dashboard link) replaces what was typed, even when this page is already open.
  if (qParam !== syncedQ) {
    setSyncedQ(qParam)
    setSearchQuery(qParam)
  }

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
    window.addEventListener(DATA_CHANGED_EVENT, fetchItems)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, fetchItems)
  }, [fetchItems])

  const handleStatusChange = async (itemId, newStatus) => {
    setUpdating(itemId)
    try {
      const updated = await updateFollowUpStatus(itemId, newStatus)
      setItems((prev) =>
        prev.map((item) => (item.item_id === updated.item_id ? updated : item))
      )
      const item = items.find((i) => i.item_id === itemId)
      const label = item ? patientLabel(item.patient_id, item.patient_name) : 'Unknown'
      addLog(`Follow-up for ${label} changed to ${STATUS_CONFIG[newStatus]?.label || newStatus}`, 'followup_updated', {
        action: 'Update Follow-up Status',
        patient: label,
        description: item?.description || itemId,
        previousStatus: STATUS_CONFIG[item?.status]?.label || 'Unknown',
        newStatus: STATUS_CONFIG[newStatus]?.label || newStatus,
      })
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setUpdating(null)
    }
  }

  const handleBulkStatus = async (newStatus) => {
    const targets = filtered.filter((item) => selected.has(item.item_id) && item.status !== newStatus)
    if (targets.length === 0) {
      setSelected(new Set())
      return
    }
    setBulkUpdating(true)
    setError('')
    const results = await Promise.allSettled(targets.map((item) => updateFollowUpStatus(item.item_id, newStatus)))
    const updatedById = new Map(
      results.filter((r) => r.status === 'fulfilled').map((r) => [r.value.item_id, r.value])
    )
    setItems((prev) => prev.map((item) => updatedById.get(item.item_id) || item))
    const failed = results.length - updatedById.size
    const label = STATUS_CONFIG[newStatus]?.label || newStatus
    if (updatedById.size > 0) {
      const patientsTouched = [...new Set(targets.map((t) => patientLabel(t.patient_id, t.patient_name)))]
      addLog(`${updatedById.size} follow-up${updatedById.size === 1 ? '' : 's'} changed to ${label}`, 'followup_updated', {
        action: 'Bulk Update Follow-ups',
        newStatus: label,
        items: updatedById.size,
        patients: patientsTouched.join(', '),
      })
    }
    if (failed > 0) {
      const firstError = results.find((r) => r.status === 'rejected')?.reason
      setError(`${failed} of ${results.length} items could not be updated. ${extractApiError(firstError).message}`)
      setSelected(new Set(targets.filter((t) => !updatedById.has(t.item_id)).map((t) => t.item_id)))
    } else {
      setSelected(new Set())
    }
    setBulkUpdating(false)
  }

  const toggleSelected = (itemId) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const searchWords = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const filtered = items.filter((item) => {
    if (filter !== 'all' && item.status !== filter) return false
    if (searchWords.length === 0) return true
    const haystack = [
      item.patient_id,
      item.patient_name,
      item.description,
      item.visit_id,
      item.doctor_name,
      STATUS_CONFIG[item.status]?.label,
    ]
      .join(' ')
      .toLowerCase()
    return searchWords.every((w) => haystack.includes(w))
  })

  const pendingCount = items.filter((i) => i.status === 'pending').length
  const completedCount = items.filter((i) => i.status === 'completed').length

  // Selection only ever applies to items currently on screen, so a filter change can't act on hidden rows.
  const selectedVisible = filtered.filter((item) => selected.has(item.item_id))
  const allVisibleSelected = filtered.length > 0 && selectedVisible.length === filtered.length
  const toggleAllVisible = () => {
    setSelected(allVisibleSelected ? new Set() : new Set(filtered.map((item) => item.item_id)))
  }

  const summaryCard = (key, active) =>
    `rounded-xl border p-4 text-left shadow-2xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-olive-600/40 ${
      active ? 'ring-2 ring-olive-600/50 dark:ring-olive-400/50' : ''
    } ${
      {
        all: 'border-greige-200 bg-white hover:bg-greige-50 dark:border-white/10 dark:bg-ink-900 dark:hover:bg-white/5',
        pending: 'border-amber-200 bg-amber-50/50 hover:bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10 dark:hover:bg-amber-500/15',
        completed: 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/15',
      }[key]
    }`

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">
          Follow-ups
        </h1>
        <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
          Track pending documentation, outstanding follow-ups, and incomplete items across all patients.
        </p>
      </div>

      <BackendErrorBanner message={error} onRetry={loadItems} retrying={loading} />

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <button type="button" onClick={() => setFilter('all')} aria-pressed={filter === 'all'} className={summaryCard('all', filter === 'all')}>
          <span className="text-xs font-semibold text-greige-500 dark:text-greige-400">
            Total Items
          </span>
          <p className="mt-1 text-2xl font-bold text-greige-900 dark:text-white">
            {loading ? '—' : items.length}
          </p>
        </button>
        <button type="button" onClick={() => setFilter('pending')} aria-pressed={filter === 'pending'} className={summaryCard('pending', filter === 'pending')}>
          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            Pending
          </span>
          <p className="mt-1 text-2xl font-bold text-amber-900 dark:text-amber-200">
            {loading ? '—' : pendingCount}
          </p>
        </button>
        <button type="button" onClick={() => setFilter('completed')} aria-pressed={filter === 'completed'} className={summaryCard('completed', filter === 'completed')}>
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Completed
          </span>
          <p className="mt-1 text-2xl font-bold text-emerald-900 dark:text-emerald-200">
            {loading ? '—' : completedCount}
          </p>
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-greige-500">
          Filter:
        </span>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === f.key
                ? 'bg-olive-700 text-white shadow-xs dark:bg-olive-600'
                : 'border border-greige-200 bg-white text-greige-700 hover:border-olive-300 hover:bg-olive-50/60 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:border-olive-500/30 dark:hover:bg-olive-500/10'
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
      <div className="rounded-xl border border-greige-200 bg-white shadow-2xs dark:border-white/10 dark:bg-ink-900">
        <div className="flex flex-col gap-3 border-b border-greige-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-greige-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient, doctor, item or visit ID..."
              aria-label="Search follow-ups"
              className="w-full rounded-lg border border-greige-300 py-2 pr-9 pl-9 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-2 right-2 rounded p-0.5 text-greige-400 hover:text-greige-700 dark:hover:text-greige-200"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-4">
            {filtered.length > 0 && !loading && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-greige-600 dark:text-greige-400">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = selectedVisible.length > 0 && !allVisibleSelected
                  }}
                  onChange={toggleAllVisible}
                  className="h-4 w-4 rounded border-greige-300 accent-olive-700"
                />
                Select all shown
              </label>
            )}
            <span className="text-xs font-medium text-greige-500 dark:text-greige-400">
              Showing {filtered.length} of {items.length} items
            </span>
          </div>
        </div>

        {selectedVisible.length > 0 && (
          <div
            role="toolbar"
            aria-label="Update selected follow-ups"
            className="flex flex-wrap items-center gap-2 border-b border-olive-200 bg-olive-50/70 px-4 py-2.5 dark:border-olive-500/20 dark:bg-olive-500/10"
          >
            <span className="mr-1 text-xs font-semibold text-olive-900 dark:text-olive-200">
              {selectedVisible.length} selected
            </span>
            {[
              ['completed', 'Mark completed'],
              ['not_applicable', 'Not applicable'],
              ['pending', 'Back to pending'],
            ].map(([status, label]) => (
              <button
                key={status}
                type="button"
                disabled={bulkUpdating}
                onClick={() => handleBulkStatus(status)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                  status === 'completed'
                    ? 'bg-olive-700 text-white hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500'
                    : 'border border-greige-300 bg-white text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              disabled={bulkUpdating}
              onClick={() => setSelected(new Set())}
              className="ml-auto text-xs font-medium text-greige-600 hover:text-greige-900 disabled:opacity-50 dark:text-greige-400 dark:hover:text-greige-200"
            >
              {bulkUpdating ? 'Updating...' : 'Clear selection'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg bg-greige-100 dark:bg-white/5" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
            <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
              {items.length === 0
                ? 'No follow-up items found'
                : searchQuery.trim()
                  ? 'No items match your search'
                  : `No ${STATUS_CONFIG[filter]?.label.toLowerCase() || ''} items`}
            </p>
            <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
              {items.length === 0
                ? 'Load demo data or record visits with pending/missing items to see follow-ups here.'
                : searchQuery.trim()
                  ? 'Try a different search, or clear it to see all items.'
                  : 'Try a different filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-greige-100 dark:divide-white/5">
            {filtered.map((item) => {
              const config = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending
              const StatusIcon = config.icon
              return (
                <div
                  key={item.item_id}
                  className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    selected.has(item.item_id) ? 'bg-olive-50/40 dark:bg-olive-500/5' : ''
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected.has(item.item_id)}
                      onChange={() => toggleSelected(item.item_id)}
                      aria-label={`Select: ${item.description}`}
                      className="mt-2 h-4 w-4 shrink-0 rounded border-greige-300 accent-olive-700"
                    />
                    <PatientAvatar
                      patientId={item.patient_id}
                      name={item.patient_name}
                      size="sm"
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/patients/${encodeURIComponent(item.patient_id)}`}
                          className="rounded-md bg-olive-50 px-2.5 py-0.5 text-xs font-bold text-olive-800 ring-1 ring-olive-200/70 hover:bg-olive-100 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30 dark:hover:bg-olive-500/20"
                        >
                          {item.patient_id}
                        </Link>
                        {item.patient_name && (
                          <span className="text-xs font-semibold text-greige-700 dark:text-greige-300">
                            {item.patient_name}
                          </span>
                        )}
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${config.badge}`}>
                          <StatusIcon className="h-3 w-3" />
                          {config.label}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-greige-800 dark:text-greige-200">{item.description}</p>
                      <p className="mt-0.5 text-xs text-greige-500 dark:text-greige-400">
                        {item.visit_date ? (
                          <>
                            Visit{' '}
                            <time
                              dateTime={isoDate(item.visit_date)}
                              title={formatDate(item.visit_date)}
                              className="cursor-help"
                            >
                              {timeAgo(item.visit_date)}
                            </time>
                          </>
                        ) : (
                          'Visit date not recorded'
                        )}
                        {item.doctor_name && (
                          <>
                            {' '}&middot;{' '}
                            <Link
                              to={`/doctors/${encodeURIComponent(item.doctor_id)}`}
                              className="hover:text-olive-800 hover:underline dark:hover:text-olive-300"
                            >
                              {item.doctor_name}
                            </Link>
                          </>
                        )}{' '}
                        &middot; {item.visit_id}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <select
                      value={item.status}
                      disabled={updating === item.item_id || bulkUpdating}
                      onChange={(e) => handleStatusChange(item.item_id, e.target.value)}
                      className="rounded-lg border border-greige-300 bg-white px-3 py-1.5 text-xs font-medium text-greige-700 focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300"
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
