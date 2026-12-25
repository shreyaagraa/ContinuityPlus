import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { CalendarClock, ClipboardList, Loader2, Pill, Search, Stethoscope, User, X } from 'lucide-react'
import { extractApiError } from '../services/api'
import { searchRecords } from '../services/searchService'
import { patientLabel } from '../utils/patientLabel'
import { formatDate } from '../utils/relativeTime'

const GROUPS = {
  patient: { label: 'Patients', icon: User, all: (q) => `/patients?q=${encodeURIComponent(q)}` },
  doctor: { label: 'Doctors', icon: Stethoscope, all: (q) => `/doctors?q=${encodeURIComponent(q)}` },
  visit: { label: 'Visits', icon: CalendarClock },
  follow_up: { label: 'Follow-ups', icon: ClipboardList, all: (q) => `/follow-ups?q=${encodeURIComponent(q)}` },
  medicine: { label: 'Medicines', icon: Pill },
}

const STATUS_TEXT = { pending: 'Pending', completed: 'Completed', not_applicable: 'Not applicable' }
const EXAMPLES = ['amlodipine', 'Dr. Iyer', 'creatinine', 'asthma', 'P003']

function targetOf(result) {
  const pid = encodeURIComponent(result.patient_id || '')
  switch (result.kind) {
    case 'patient':
      return `/patients/${pid}`
    case 'doctor':
      return `/doctors/${encodeURIComponent(result.doctor_id)}`
    case 'visit':
      return `/patients/${pid}?visit=${encodeURIComponent(result.visit_id)}`
    case 'follow_up':
      return `/follow-ups?q=${encodeURIComponent(result.title)}`
    case 'medicine':
      return `/patients/${pid}`
    default:
      return '/dashboard'
  }
}

function subtitleOf(result) {
  const patient = result.patient_id ? patientLabel(result.patient_id, result.patient_name) : ''
  const parts = {
    patient: [result.patient_id, result.tags.join(', ')],
    doctor: [result.doctor_id, ...result.tags],
    visit: [patient, formatDate(result.date), result.doctor_name],
    follow_up: [STATUS_TEXT[result.status], patient, formatDate(result.date)],
    medicine: [patient, ...result.tags],
  }[result.kind]
  return (parts || []).filter(Boolean).join(' · ')
}

export default function GlobalSearch({ open, onClose }) {
  const [query, setQuery] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const navigate = useNavigate()
  const listId = useId()

  const trimmed = query.trim()

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement
    inputRef.current?.focus()
    inputRef.current?.select()
    return () => previous?.focus?.()
  }, [open])

  // Debounced search; an older request is cancelled when the query changes.
  useEffect(() => {
    if (!open || !trimmed) return undefined
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await searchRecords(trimmed, { signal: controller.signal })
        setData(res)
        setError('')
        setActive(0)
      } catch (err) {
        if (axios.isCancel(err)) return
        setError(extractApiError(err).message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 160)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [trimmed, open])

  const results = useMemo(() => (trimmed && data?.query?.trim() === trimmed ? data.results : []), [data, trimmed])
  const totals = data?.totals || {}

  const grouped = useMemo(() => {
    const groups = []
    results.forEach((result, index) => {
      const last = groups[groups.length - 1]
      if (last?.kind === result.kind) last.items.push({ result, index })
      else groups.push({ kind: result.kind, items: [{ result, index }] })
    })
    return groups
  }, [results])

  const go = (to) => {
    onClose()
    navigate(to)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown' && results.length) {
      e.preventDefault()
      setActive((i) => (i + 1) % results.length)
    } else if (e.key === 'ArrowUp' && results.length) {
      e.preventDefault()
      setActive((i) => (i - 1 + results.length) % results.length)
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      go(targetOf(results[active]))
    }
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!open) return null

  const showEmpty = trimmed && !loading && !error && data?.query?.trim() === trimmed && results.length === 0

  return (
    <div className="fixed inset-0 z-50 print:hidden" role="dialog" aria-modal="true" aria-label="Search everything">
      <div className="absolute inset-0 bg-greige-900/30 backdrop-blur-[2px] dark:bg-black/50" onClick={onClose} />
      <div
        onKeyDown={handleKeyDown}
        className="relative mx-auto mt-[10vh] w-[min(42rem,calc(100%-2rem))] overflow-hidden rounded-xl border border-greige-200 bg-white shadow-2xl dark:border-white/10 dark:bg-ink-900"
      >
        <div className="flex items-center gap-3 border-b border-greige-200 px-4 dark:border-white/10">
          {loading && trimmed ? (
            <Loader2 className="h-4.5 w-4.5 shrink-0 animate-spin text-greige-400" />
          ) : (
            <Search className="h-4.5 w-4.5 shrink-0 text-greige-400" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patients, doctors, visits, medicines, follow-ups..."
            aria-label="Search everything"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
            className="h-14 flex-1 bg-transparent text-base text-greige-900 placeholder:text-greige-400 focus:outline-none dark:text-white"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
              className="rounded p-1 text-greige-400 hover:text-greige-700 dark:hover:text-greige-200"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd className="rounded border border-greige-200 px-1.5 py-0.5 font-mono text-[10px] text-greige-500 dark:border-white/10">
              Esc
            </kbd>
          )}
        </div>

        <div ref={listRef} id={listId} role="listbox" className="max-h-[60vh] overflow-y-auto">
          {!trimmed && (
            <div className="px-4 py-5">
              <p className="text-xs text-greige-500 dark:text-greige-400">
                One search across every record in this session. Try:
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setQuery(example)
                      inputRef.current?.focus()
                    }}
                    className="rounded-full border border-greige-200 px-3 py-1 text-xs font-medium text-greige-700 hover:border-olive-300 hover:bg-olive-50/60 dark:border-white/10 dark:text-greige-300 dark:hover:border-olive-500/30 dark:hover:bg-olive-500/10"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && trimmed && <p className="px-4 py-5 text-sm text-rose-700 dark:text-rose-300">{error}</p>}

          {showEmpty && (
            <p className="px-4 py-8 text-center text-sm text-greige-500 dark:text-greige-400">
              Nothing matches &ldquo;{trimmed}&rdquo;.
            </p>
          )}

          {grouped.map(({ kind, items }) => {
            const group = GROUPS[kind]
            const Icon = group.icon
            const total = totals[kind] || items.length
            return (
              <div key={kind} className="border-b border-greige-100 py-1.5 last:border-b-0 dark:border-white/5">
                <div className="flex items-center justify-between px-4 pb-1 pt-1.5">
                  <span className="text-[11px] font-semibold text-greige-500 dark:text-greige-400">
                    {group.label}
                    {total > items.length && <span className="font-normal"> &middot; {items.length} of {total}</span>}
                  </span>
                  {group.all && total > items.length && (
                    <button
                      type="button"
                      onClick={() => go(group.all(trimmed))}
                      className="text-[11px] font-semibold text-olive-700 hover:underline dark:text-olive-400"
                    >
                      See all
                    </button>
                  )}
                </div>
                {items.map(({ result, index }) => (
                  <button
                    key={`${result.kind}:${result.id}`}
                    id={`${listId}-${index}`}
                    data-index={index}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => go(targetOf(result))}
                    className={`flex w-full items-start gap-3 px-4 py-2 text-left ${
                      index === active ? 'bg-olive-50 dark:bg-olive-500/10' : ''
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        index === active ? 'text-olive-700 dark:text-olive-400' : 'text-greige-400'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-greige-900 dark:text-white">
                        {result.title}
                      </span>
                      <span className="block truncate text-xs text-greige-500 dark:text-greige-400">
                        {subtitleOf(result)}
                      </span>
                      {result.match && (
                        <span className="mt-0.5 block truncate text-[11px] text-greige-500 italic dark:text-greige-500">
                          {result.match}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )
          })}
        </div>

        {results.length > 0 && (
          <div className="flex items-center gap-4 border-t border-greige-100 px-4 py-2 text-[11px] text-greige-500 dark:border-white/10 dark:text-greige-400">
            <span>
              <kbd className="font-mono">↑</kbd> <kbd className="font-mono">↓</kbd> to move
            </span>
            <span>
              <kbd className="font-mono">Enter</kbd> to open
            </span>
            <span>
              <kbd className="font-mono">Esc</kbd> to close
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
