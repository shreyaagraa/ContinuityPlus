import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ClipboardPlus,
  FlaskConical,
  Gauge,
  GitCompareArrows,
  ListChecks,
  Minus,
  NotebookPen,
  Pill,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { getPatients } from '../services/patientService'
import { getPatientVisits } from '../services/visitService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { patientLabel } from '../utils/patientLabel'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientSelector from '../components/PatientSelector'
import SafetyNotice from '../components/SafetyNotice'
import { compareVisits, formatVisitDate, sortVisits } from '../utils/visitDiff'

const STATUS_STYLES = {
  added: {
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
    cell: 'bg-emerald-50 text-emerald-950 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-100 dark:ring-emerald-500/25',
  },
  changed: {
    dot: 'bg-sky-500',
    pill: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
    cell: 'bg-sky-50 text-sky-950 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-100 dark:ring-sky-500/25',
  },
  removed: {
    dot: 'bg-rose-500',
    pill: 'bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
    cell: 'bg-rose-50 text-rose-950 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-100 dark:ring-rose-500/25',
  },
  unchanged: {
    dot: 'bg-greige-400 dark:bg-greige-500',
    pill: 'bg-greige-100 text-greige-600 ring-greige-200 dark:bg-white/5 dark:text-greige-400 dark:ring-white/10',
    cell: 'bg-greige-50 text-greige-700 ring-greige-200 dark:bg-white/5 dark:text-greige-300 dark:ring-white/10',
  },
}

const LIST_LABELS = {
  medications: { changed: 'Changed', added: 'New in later visit', removed: 'Not listed in later visit', unchanged: 'Unchanged' },
  allergies: { changed: 'Changed', added: 'Newly documented', removed: 'Not listed in later visit', unchanged: 'Unchanged' },
  labs: { changed: 'Updated', added: 'New in later visit', removed: 'Not listed in later visit', unchanged: 'Unchanged' },
  pending: { changed: 'Still pending · reworded', added: 'Newly pending', removed: 'No longer listed', unchanged: 'Still pending' },
}

const SHORT_LABELS = {
  medications: { changed: 'changed', added: 'new', removed: 'not listed', unchanged: 'unchanged' },
  allergies: { changed: 'changed', added: 'new', removed: 'not listed', unchanged: 'unchanged' },
  labs: { changed: 'updated', added: 'new', removed: 'not listed', unchanged: 'unchanged' },
  pending: { changed: 'carried over', added: 'new', removed: 'no longer listed', unchanged: 'carried over' },
  measurements: { changed: 'changed', added: 'new', removed: 'not re-recorded', unchanged: 'unchanged' },
}

const TEXT_LABELS = {
  changed: 'Updated',
  added: 'Newly documented',
  removed: 'Not documented in later visit',
  unchanged: 'Unchanged',
}

const STATUS_KEYS = ['changed', 'added', 'removed', 'unchanged']

const diffCount = (c, kind) => (kind === 'pending' ? c.added + c.removed : c.changed + c.added + c.removed)

// Reworded and identical pending items are both "carried over"; show them as one count.
const summaryCounts = (c, kind) =>
  kind === 'pending' ? { ...c, changed: c.changed + c.unchanged, unchanged: 0 } : c

function StatusPill({ status, label }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLES[status].pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLES[status].dot}`} />
      {label}
    </span>
  )
}

function CountSummary({ counts, labels }) {
  const parts = STATUS_KEYS.filter((k) => counts[k] > 0)
  if (parts.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-greige-500 dark:text-greige-400">
      {parts.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLES[k].dot}`} />
          {counts[k]} {labels[k]}
        </span>
      ))}
    </div>
  )
}

function Section({ id, icon: Icon, title, summary, footer, children }) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-xl border border-greige-200 bg-white shadow-2xs dark:border-white/10 dark:bg-ink-900"
    >
      <div className="flex flex-col gap-2 border-b border-greige-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-olive-50 text-olive-700 dark:bg-olive-500/15 dark:text-olive-400">
            <Icon className="h-4 w-4" />
          </span>
          <h2 className="text-sm font-bold text-greige-900 dark:text-white">{title}</h2>
        </div>
        {summary}
      </div>
      <div className="px-5 py-4">{children}</div>
      {footer && (
        <div className="border-t border-greige-100 px-5 py-3 text-xs leading-relaxed text-greige-500 dark:border-white/10 dark:text-greige-400">
          {footer}
        </div>
      )}
    </section>
  )
}

function ColumnHeadings({ earlierLabel, laterLabel }) {
  return (
    <div className="mb-2 hidden grid-cols-[minmax(0,1fr)_1.25rem_minmax(0,1fr)_12rem] items-center gap-3 px-1 text-[11px] font-semibold text-greige-500 sm:grid">
      <span>{earlierLabel}</span>
      <span />
      <span>{laterLabel}</span>
      <span className="text-right">Status</span>
    </div>
  )
}

function DiffCell({ text, tone, side }) {
  if (!text) {
    return (
      <div className="rounded-lg px-3 py-2 text-xs italic text-greige-400 border border-dashed border-greige-200 dark:border-white/10 dark:text-greige-500">
        <span className="mr-1 font-semibold not-italic text-greige-400 sm:hidden">{side}:</span>
        Not listed
      </div>
    )
  }
  return (
    <div className={`rounded-lg px-3 py-2 text-sm ring-1 ring-inset ${STATUS_STYLES[tone].cell}`}>
      <span className="mr-1 text-[11px] font-semibold opacity-60 sm:hidden">{side}:</span>
      {text}
    </div>
  )
}

function ListDiff({ rows, kind, onlyDiffs, earlierLabel, laterLabel }) {
  const visible = onlyDiffs ? rows.filter((r) => r.status !== 'unchanged') : rows
  if (rows.length === 0) {
    return <p className="text-sm italic text-greige-400 dark:text-greige-500">Not documented in either visit.</p>
  }
  if (visible.length === 0) {
    return <p className="text-sm text-greige-500 dark:text-greige-400">No differences — all items unchanged.</p>
  }
  return (
    <div>
      <ColumnHeadings earlierLabel={earlierLabel} laterLabel={laterLabel} />
      <ul className="space-y-3 sm:space-y-2">
        {visible.map((row, idx) => {
          const beforeTone = row.status === 'removed' ? 'removed' : 'unchanged'
          const afterTone = row.status === 'unchanged' ? 'unchanged' : row.status
          return (
            <li
              key={`${row.status}-${idx}`}
              className={`grid items-center gap-2 border-b border-greige-100 pb-3 last:border-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_1.25rem_minmax(0,1fr)_12rem] sm:gap-3 sm:border-0 sm:pb-0 dark:border-white/5 ${
                row.status === 'unchanged' ? 'opacity-75' : ''
              }`}
            >
              <DiffCell text={row.before} tone={beforeTone} side="Earlier" />
              <ArrowRight className="hidden h-4 w-4 text-greige-300 sm:block dark:text-greige-600" />
              <DiffCell text={row.after} tone={afterTone} side="Later" />
              <div className="sm:text-right">
                <StatusPill status={row.status} label={LIST_LABELS[kind][row.status]} />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Tokens({ tokens, tone }) {
  const highlight =
    tone === 'removed'
      ? 'rounded bg-rose-100 px-0.5 text-rose-900 line-through decoration-rose-400/70 dark:bg-rose-500/20 dark:text-rose-200'
      : 'rounded bg-emerald-100 px-0.5 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200'
  return tokens.map((t, i) => (
    <span key={i}>
      {t.changed ? <span className={highlight}>{t.text}</span> : t.text}
      {i < tokens.length - 1 ? ' ' : ''}
    </span>
  ))
}

function TextBlock({ title, result, earlierLabel, laterLabel, onlyDiffs }) {
  if (onlyDiffs && (result.status === 'unchanged' || result.status === 'empty')) return null
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-greige-500 dark:text-greige-400">{title}</h3>
        {result.status !== 'empty' && <StatusPill status={result.status} label={TEXT_LABELS[result.status]} />}
      </div>
      {result.status === 'empty' ? (
        <p className="text-sm italic text-greige-400 dark:text-greige-500">Not documented in either visit.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { label: earlierLabel, text: result.before, tokens: result.beforeTokens, tone: 'removed' },
            { label: laterLabel, text: result.after, tokens: result.afterTokens, tone: 'added' },
          ].map((side) => (
            <div
              key={side.label}
              className="rounded-lg border border-greige-200 bg-greige-50/60 p-3 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <p className="mb-1.5 text-[11px] font-semibold text-greige-500">{side.label}</p>
              {side.text ? (
                <p className="text-sm leading-relaxed text-greige-800 dark:text-greige-200">
                  {side.tokens ? <Tokens tokens={side.tokens} tone={side.tone} /> : side.text}
                </p>
              ) : (
                <p className="text-sm italic text-greige-400 dark:text-greige-500">Not documented</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function DirectionIcon({ direction }) {
  if (direction === 1) return <ArrowUp className="h-3.5 w-3.5" />
  if (direction === -1) return <ArrowDown className="h-3.5 w-3.5" />
  if (direction === 0) return <Minus className="h-3.5 w-3.5" />
  return null
}

function MeasurementsTable({ rows, onlyDiffs, earlierLabel, laterLabel }) {
  const visible = onlyDiffs ? rows.filter((r) => r.status !== 'unchanged') : rows
  if (visible.length === 0) {
    return <p className="text-sm text-greige-500 dark:text-greige-400">No differences — all measurements unchanged.</p>
  }
  const cell = (value, unit) =>
    value ? (
      <span className="font-semibold tabular-nums text-greige-900 dark:text-white">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-greige-500 dark:text-greige-400">{unit}</span>}
      </span>
    ) : (
      <span className="text-xs italic text-greige-400 dark:text-greige-500">Not recorded</span>
    )

  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[34rem] text-sm">
        <thead>
          <tr className="text-left text-[11px] font-semibold text-greige-500">
            <th className="pb-2 pr-3 font-semibold">Measurement</th>
            <th className="pb-2 pr-3 font-semibold">{earlierLabel}</th>
            <th className="pb-2 pr-3 font-semibold">{laterLabel}</th>
            <th className="pb-2 text-right font-semibold">Change</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-greige-100 dark:divide-white/5">
          {visible.map((row) => (
            <tr key={row.key} className={row.status === 'unchanged' ? 'opacity-75' : ''}>
              <td className="py-2.5 pr-3 font-medium text-greige-700 dark:text-greige-300">{row.label}</td>
              <td className="py-2.5 pr-3">{cell(row.before, row.before ? row.unit : '')}</td>
              <td className="py-2.5 pr-3">{cell(row.after, row.after ? row.unit : '')}</td>
              <td className="py-2.5 text-right">
                {row.status === 'added' && <StatusPill status="added" label="Only in later visit" />}
                {row.status === 'removed' && <StatusPill status="removed" label="Not re-recorded" />}
                {(row.status === 'changed' || row.status === 'unchanged') && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-greige-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-greige-700 dark:bg-white/10 dark:text-greige-200">
                    <DirectionIcon direction={row.direction} />
                    {row.delta}
                    {row.unit && row.status === 'changed' && row.direction !== null && (
                      <span className="font-normal text-greige-500 dark:text-greige-400">{row.unit}</span>
                    )}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function VisitCard({ role, visit, number, total }) {
  return (
    <div className="h-full rounded-xl border border-greige-200 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-ink-900">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-olive-700 dark:text-olive-400">{role} visit</span>
        <span className="text-[11px] font-medium text-greige-400">
          Visit {number} of {total}
        </span>
      </div>
      <p className="mt-1.5 text-lg font-bold tracking-tight text-greige-900 dark:text-white">{formatVisitDate(visit)}</p>
      <p className="mt-0.5 text-sm font-medium text-greige-700 dark:text-greige-300">{visit.chief_complaint}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="inline-block rounded-full bg-greige-100 px-2 py-0.5 text-[11px] font-medium text-greige-600 dark:bg-white/10 dark:text-greige-400">
          {visit.visit_type}
        </span>
        {visit.doctor_name && (
          <span className="text-xs text-greige-500 dark:text-greige-400">{visit.doctor_name}</span>
        )}
      </div>
    </div>
  )
}

function GlanceTile({ icon: Icon, label, kind, counts, labels, documented, onClick }) {
  const n = diffCount(counts, kind)
  const breakdown = kind === 'pending' ? summaryCounts(counts, kind) : { ...counts, unchanged: 0 }
  return (
    <button
      type="button"
      onClick={onClick}
      className="group rounded-xl border border-greige-200 bg-white p-4 text-left shadow-2xs transition hover:border-olive-300 hover:shadow-xs dark:border-white/10 dark:bg-ink-900 dark:hover:border-olive-500/40"
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-greige-500 dark:text-greige-400">
        <Icon className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
        {label}
      </div>
      {documented ? (
        <>
          <p className="mt-2 text-2xl font-bold tabular-nums text-greige-900 dark:text-white">
            {n}
            <span className="ml-1.5 text-xs font-medium text-greige-500 dark:text-greige-400">
              {n === 1 ? 'difference' : 'differences'}
            </span>
          </p>
          <div className="mt-1.5">
            {n > 0 || breakdown.changed > 0 ? (
              <CountSummary counts={breakdown} labels={labels} />
            ) : (
              <p className="text-xs text-greige-500 dark:text-greige-400">Everything unchanged</p>
            )}
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm italic text-greige-400 dark:text-greige-500">Not documented</p>
      )}
    </button>
  )
}

function Legend() {
  const items = [
    ['added', 'New in later visit'],
    ['changed', 'Changed'],
    ['removed', 'Not listed in later visit'],
    ['unchanged', 'Unchanged'],
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-greige-500 dark:text-greige-400">
      {items.map(([k, label]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${STATUS_STYLES[k].dot}`} />
          {label}
        </span>
      ))}
    </div>
  )
}

const selectClass =
  'w-full rounded-lg border border-greige-300 bg-white px-3 py-2 text-sm text-greige-900 focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white dark:[color-scheme:dark]'

export default function VisitComparisonPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const patientId = searchParams.get('patientId') || ''
  const aParam = searchParams.get('a')
  const bParam = searchParams.get('b')

  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [visits, setVisits] = useState([])
  const [loadingVisits, setLoadingVisits] = useState(false)
  const [error, setError] = useState('')
  const [onlyDiffs, setOnlyDiffs] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const { addLog } = useActivityLog()
  const lastLogged = useRef('')

  useEffect(() => {
    getPatients()
      .then((data) => setPatients(data?.patients || []))
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoadingPatients(false))
  }, [reloadKey])

  useEffect(() => {
    if (!patientId) {
      setVisits([])
      return undefined
    }
    let cancelled = false
    setVisits([])
    setLoadingVisits(true)
    setError('')
    getPatientVisits(patientId)
      .then((data) => {
        if (!cancelled) setVisits(sortVisits(data?.visits || []))
      })
      .catch((err) => {
        if (cancelled) return
        const parsed = extractApiError(err)
        setVisits([])
        if (parsed.status !== 404) setError(parsed.message)
      })
      .finally(() => {
        if (!cancelled) setLoadingVisits(false)
      })
    return () => {
      cancelled = true
    }
  }, [patientId, reloadKey])

  const { earlierIdx, laterIdx } = useMemo(() => {
    const a = visits.findIndex((v) => v.visit_id === aParam)
    const b = visits.findIndex((v) => v.visit_id === bParam)
    if (a !== -1 && b !== -1 && a < b) return { earlierIdx: a, laterIdx: b }
    return { earlierIdx: visits.length - 2, laterIdx: visits.length - 1 }
  }, [visits, aParam, bParam])

  const canCompare = visits.length >= 2 && earlierIdx >= 0
  const earlier = canCompare ? visits[earlierIdx] : null
  const later = canCompare ? visits[laterIdx] : null
  const result = useMemo(() => (earlier && later ? compareVisits(earlier, later) : null), [earlier, later])

  const patient = patients.find((p) => p.patient_id === patientId)
  const label = patientLabel(patientId, patient?.full_name)

  useEffect(() => {
    if (!result || !earlier || !later || loadingPatients) return
    const key = `${earlier.visit_id}|${later.visit_id}`
    if (lastLogged.current === key) return
    lastLogged.current = key
    addLog(`Visits compared for ${label}`, 'visits_compared', {
      action: 'Compare Visits',
      patient: label,
      earlierVisit: `Visit ${earlierIdx + 1} · ${formatVisitDate(earlier)}`,
      laterVisit: `Visit ${laterIdx + 1} · ${formatVisitDate(later)}`,
      differencesFound: result.totalDifferences,
    })
  }, [result, earlier, later, earlierIdx, laterIdx, label, loadingPatients, addLog])

  const selectPair = useCallback(
    (a, b) => setSearchParams({ patientId, a: visits[a].visit_id, b: visits[b].visit_id }, { replace: true }),
    [patientId, visits, setSearchParams]
  )

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const earlierLabel = earlier ? `Earlier · ${formatVisitDate(earlier)}` : 'Earlier'
  const laterLabel = later ? `Later · ${formatVisitDate(later)}` : 'Later'

  const visitOption = (v, i) => `Visit ${i + 1} · ${formatVisitDate(v)} · ${v.chief_complaint}`

  const notesDiffs = result
    ? ['subjective_notes', 'objective_notes', 'documented_plan'].filter(
        (k) => !['unchanged', 'empty'].includes(result.text[k].status)
      ).length
    : 0

  const sections = result
    ? [
        { key: 'measurements', show: result.measurements.length > 0, n: diffCount(result.counts.measurements) },
        { key: 'medications', show: true, n: diffCount(result.counts.medications) },
        { key: 'allergies', show: true, n: diffCount(result.counts.allergies) },
        { key: 'labs', show: true, n: diffCount(result.counts.labs) },
        { key: 'pending', show: true, n: diffCount(result.counts.pending, 'pending') },
        { key: 'notes', show: true, n: notesDiffs },
      ]
    : []
  const isVisible = (key) => {
    const s = sections.find((x) => x.key === key)
    return s && s.show && (!onlyDiffs || s.n > 0)
  }
  const nothingVisible = result && onlyDiffs && result.totalDifferences === 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {patientId && (
            <Link
              to={`/patients/${encodeURIComponent(patientId)}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-greige-500 hover:text-greige-800 dark:text-greige-400 dark:hover:text-greige-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {patient ? patient.full_name : `Patient ${patientId}`}
            </Link>
          )}
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-greige-900 dark:text-white">Compare Visits</h1>
          <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
            See exactly what changed in the documentation between two visits for the same patient.
          </p>
        </div>
      </div>

      <BackendErrorBanner
        message={error}
        onRetry={() => setReloadKey((k) => k + 1)}
        retrying={loadingVisits}
      />

      {/* Controls */}
      <div className="space-y-4 rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
        <PatientSelector
          patients={patients}
          value={patientId}
          onChange={(id) => setSearchParams(id ? { patientId: id } : {}, { replace: true })}
          loading={loadingPatients}
        />

        {canCompare && (
          <>
            <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-greige-500 dark:text-greige-400">
                  Earlier visit
                </label>
                <select
                  value={earlier.visit_id}
                  onChange={(e) => selectPair(visits.findIndex((v) => v.visit_id === e.target.value), laterIdx)}
                  className={selectClass}
                >
                  {visits.map((v, i) => (
                    <option key={v.visit_id} value={v.visit_id} disabled={i >= laterIdx}>
                      {visitOption(v, i)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hidden flex-col items-center pb-1.5 sm:flex">
                <span className="mb-1 whitespace-nowrap text-[11px] font-semibold text-greige-400">
                  {result.days === 0 ? 'Same day' : `${result.days} ${result.days === 1 ? 'day' : 'days'}`}
                </span>
                <ArrowRight className="h-4 w-4 text-olive-600 dark:text-olive-400" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-greige-500 dark:text-greige-400">
                  Later visit
                </label>
                <select
                  value={later.visit_id}
                  onChange={(e) => selectPair(earlierIdx, visits.findIndex((v) => v.visit_id === e.target.value))}
                  className={selectClass}
                >
                  {visits.map((v, i) => (
                    <option key={v.visit_id} value={v.visit_id} disabled={i <= earlierIdx}>
                      {visitOption(v, i)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-greige-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                {visits.length >= 3 && (
                  <>
                    <span className="text-xs font-medium text-greige-500 dark:text-greige-400">Quick pick:</span>
                    {[
                      { label: 'Latest two visits', a: visits.length - 2, b: visits.length - 1 },
                      { label: 'First vs latest', a: 0, b: visits.length - 1 },
                    ].map((preset) => {
                      const active = earlierIdx === preset.a && laterIdx === preset.b
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => selectPair(preset.a, preset.b)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition ${
                            active
                              ? 'bg-olive-50 text-olive-800 ring-olive-300 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/40'
                              : 'text-greige-600 ring-greige-300 hover:bg-greige-50 dark:text-greige-300 dark:ring-white/15 dark:hover:bg-white/5'
                          }`}
                        >
                          {preset.label}
                        </button>
                      )
                    })}
                  </>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={onlyDiffs}
                onClick={() => setOnlyDiffs((v) => !v)}
                className="inline-flex items-center gap-2.5 self-start text-sm font-medium text-greige-700 sm:self-auto dark:text-greige-300"
              >
                <span
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
                    onlyDiffs ? 'bg-olive-600 dark:bg-olive-500' : 'bg-greige-300 dark:bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                      onlyDiffs ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                Show only differences
              </button>
            </div>
          </>
        )}
      </div>

      {/* Empty / loading states */}
      {!patientId && (
        <div className="rounded-xl border border-dashed border-greige-300 bg-white/70 p-10 text-center dark:border-white/10 dark:bg-ink-900/50">
          <GitCompareArrows className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
          <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">Select a patient to begin</p>
          <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
            Patients with two or more documented visits can be compared side by side.
          </p>
        </div>
      )}

      {patientId && loadingVisits && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-32 animate-pulse rounded-xl bg-greige-100 dark:bg-white/5" />
            ))}
          </div>
          <div className="h-48 animate-pulse rounded-xl bg-greige-100 dark:bg-white/5" />
        </div>
      )}

      {patientId && !loadingVisits && !error && visits.length < 2 && (
        <div className="rounded-xl border border-dashed border-greige-300 bg-white/70 p-10 text-center dark:border-white/10 dark:bg-ink-900/50">
          <GitCompareArrows className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
          <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
            {visits.length === 0
              ? `No visits documented for ${patient?.full_name || patientId} yet`
              : `${patient?.full_name || patientId} has only one documented visit`}
          </p>
          <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
            At least two visits are needed to compare. Record another visit to see what changed.
          </p>
          <Link
            to={`/visits/new?patientId=${encodeURIComponent(patientId)}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-olive-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500"
          >
            <ClipboardPlus className="h-4 w-4" />
            Record Visit
          </Link>
        </div>
      )}

      {/* Comparison */}
      {result && !loadingVisits && (
        <div className="space-y-5">
          <div className="grid items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <VisitCard role="Earlier" visit={earlier} number={earlierIdx + 1} total={visits.length} />
            <div className="flex items-center justify-center md:flex-col md:px-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-olive-50 px-3 py-1 text-xs font-semibold text-olive-800 ring-1 ring-inset ring-olive-200 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30">
                {result.days === 0 ? 'Same day' : `${result.days} ${result.days === 1 ? 'day' : 'days'} later`}
                <ArrowRight className="h-3.5 w-3.5 rotate-90 md:rotate-0" />
              </span>
            </div>
            <VisitCard role="Later" visit={later} number={laterIdx + 1} total={visits.length} />
          </div>

          {/* At a glance */}
          <div className="rounded-xl border border-greige-200 bg-greige-50/60 p-4 dark:border-white/10 dark:bg-white/[0.02]">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-greige-800 dark:text-greige-200">
                {result.totalDifferences === 0
                  ? 'No documented differences between these visits'
                  : `${result.totalDifferences} documented ${result.totalDifferences === 1 ? 'difference' : 'differences'}`}
              </p>
              <Legend />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <GlanceTile
                icon={Gauge}
                label="Measurements"
                counts={result.counts.measurements}
                labels={SHORT_LABELS.measurements}
                documented={result.measurements.length > 0}
                onClick={() => scrollTo('cmp-measurements')}
              />
              <GlanceTile
                icon={Pill}
                label="Medications"
                counts={result.counts.medications}
                labels={SHORT_LABELS.medications}
                documented={result.medications.length > 0}
                onClick={() => scrollTo('cmp-medications')}
              />
              <GlanceTile
                icon={FlaskConical}
                label="Labs & tests"
                counts={result.counts.labs}
                labels={SHORT_LABELS.labs}
                documented={result.labs.length > 0}
                onClick={() => scrollTo('cmp-labs')}
              />
              <GlanceTile
                icon={ListChecks}
                label="Pending items"
                kind="pending"
                counts={result.counts.pending}
                labels={SHORT_LABELS.pending}
                documented={result.pending.length > 0}
                onClick={() => scrollTo('cmp-pending')}
              />
            </div>
          </div>

          {nothingVisible && (
            <div className="rounded-xl border border-dashed border-greige-300 p-8 text-center text-sm text-greige-500 dark:border-white/10 dark:text-greige-400">
              Nothing to show — turn off &ldquo;Show only differences&rdquo; to see the full documentation.
            </div>
          )}

          {isVisible('measurements') && (
            <Section
              id="cmp-measurements"
              icon={Gauge}
              title="Measurements"
              summary={<CountSummary counts={result.counts.measurements} labels={SHORT_LABELS.measurements} />}
              footer="Values are read directly from documented observations and lab entries. Arrows show direction only — ContinuityPlus does not judge whether a change is better or worse."
            >
              <MeasurementsTable
                rows={result.measurements}
                onlyDiffs={onlyDiffs}
                earlierLabel={earlierLabel}
                laterLabel={laterLabel}
              />
            </Section>
          )}

          {isVisible('medications') && (
            <Section
              id="cmp-medications"
              icon={Pill}
              title="Medications reviewed"
              summary={<CountSummary counts={result.counts.medications} labels={SHORT_LABELS.medications} />}
              footer="Medications are matched by drug name, so dose or formulation changes appear as a single change. “Not listed” means the medication wasn’t recorded at the later visit — it doesn’t confirm it was stopped."
            >
              <ListDiff
                rows={result.medications}
                kind="medications"
                onlyDiffs={onlyDiffs}
                earlierLabel={earlierLabel}
                laterLabel={laterLabel}
              />
            </Section>
          )}

          {isVisible('allergies') && (
            <Section
              id="cmp-allergies"
              icon={AlertTriangle}
              title="Allergies reviewed"
              summary={<CountSummary counts={result.counts.allergies} labels={SHORT_LABELS.allergies} />}
            >
              <ListDiff
                rows={result.allergies}
                kind="allergies"
                onlyDiffs={onlyDiffs}
                earlierLabel={earlierLabel}
                laterLabel={laterLabel}
              />
            </Section>
          )}

          {isVisible('labs') && (
            <Section
              id="cmp-labs"
              icon={FlaskConical}
              title="Labs & tests"
              summary={<CountSummary counts={result.counts.labs} labels={SHORT_LABELS.labs} />}
            >
              <ListDiff
                rows={result.labs}
                kind="labs"
                onlyDiffs={onlyDiffs}
                earlierLabel={earlierLabel}
                laterLabel={laterLabel}
              />
            </Section>
          )}

          {isVisible('pending') && (
            <Section
              id="cmp-pending"
              icon={ListChecks}
              title="Pending & missing items"
              summary={<CountSummary counts={summaryCounts(result.counts.pending, 'pending')} labels={SHORT_LABELS.pending} />}
              footer={
                <>
                  &ldquo;No longer listed&rdquo; means the item wasn&rsquo;t re-documented at the later visit. It may have been
                  completed — confirm on the{' '}
                  <Link to="/follow-ups" className="font-semibold text-olive-700 hover:underline dark:text-olive-400">
                    Follow-ups
                  </Link>{' '}
                  page.
                </>
              }
            >
              <ListDiff
                rows={result.pending}
                kind="pending"
                onlyDiffs={onlyDiffs}
                earlierLabel={earlierLabel}
                laterLabel={laterLabel}
              />
            </Section>
          )}

          {isVisible('notes') && (
            <Section
              id="cmp-notes"
              icon={NotebookPen}
              title="Clinical notes"
              summary={
                notesDiffs > 0 ? (
                  <span className="text-xs text-greige-500 dark:text-greige-400">
                    {notesDiffs} {notesDiffs === 1 ? 'section' : 'sections'} updated
                  </span>
                ) : null
              }
              footer="When a note was only edited, added words are highlighted in green and removed words in red. Notes that were fully rewritten are shown side by side without highlighting."
            >
              <div className="space-y-5">
                <TextBlock
                  title="Subjective (patient-reported)"
                  result={result.text.subjective_notes}
                  earlierLabel={earlierLabel}
                  laterLabel={laterLabel}
                  onlyDiffs={onlyDiffs}
                />
                <TextBlock
                  title="Objective (observations)"
                  result={result.text.objective_notes}
                  earlierLabel={earlierLabel}
                  laterLabel={laterLabel}
                  onlyDiffs={onlyDiffs}
                />
                <TextBlock
                  title="Documented plan"
                  result={result.text.documented_plan}
                  earlierLabel={earlierLabel}
                  laterLabel={laterLabel}
                  onlyDiffs={onlyDiffs}
                />
              </div>
            </Section>
          )}

          <SafetyNotice text="This comparison shows documentation differences only. It does not interpret clinical significance, diagnose, or recommend treatment." />
        </div>
      )}
    </div>
  )
}
