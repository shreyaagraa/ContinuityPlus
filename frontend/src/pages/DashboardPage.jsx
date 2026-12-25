import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardPlus,
  UserPlus,
  Users,
  AlertCircle,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { getPatients } from '../services/patientService'
import { getPatientVisits } from '../services/visitService'
import { getFollowUps } from '../services/followupService'
import { buildStatusMap, openItems } from '../utils/followUpStatus'
import { DATA_CHANGED_EVENT } from '../services/demoService'
import { formatDate, isoDate, parseDate, timeAgo } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import MemoryBankCard from '../components/MemoryBankCard'
import PatientAvatar from '../components/PatientAvatar'
import SafetyNotice from '../components/SafetyNotice'

export default function DashboardPage() {
  const [patients, setPatients] = useState([])
  const [visits, setVisits] = useState([])
  const [statusMap, setStatusMap] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [today] = useState(() => new Date())

  const fetchDashboard = useCallback(async () => {
    try {
      const [patientData, followUpData] = await Promise.all([
        getPatients(),
        getFollowUps().catch(() => null),
      ])
      const patientList = patientData?.patients || []
      setPatients(patientList)
      setStatusMap(buildStatusMap(followUpData?.items))

      if (patientList.length > 0) {
        const visitResults = await Promise.allSettled(
          patientList.map((p) => getPatientVisits(p.patient_id))
        )
        const allVisits = visitResults
          .filter((res) => res.status === 'fulfilled')
          .flatMap((res) => res.value?.visits || [])
          .sort(
            (a, b) =>
              (parseDate(b.visit_date || b.recorded_at) || 0) - (parseDate(a.visit_date || a.recorded_at) || 0) ||
              (parseDate(b.recorded_at) || 0) - (parseDate(a.recorded_at) || 0)
          )
        setVisits(allVisits)
      } else {
        setVisits([])
      }
      setError('')
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadDashboard = () => {
    setLoading(true)
    setError('')
    fetchDashboard()
  }

  useEffect(() => {
    fetchDashboard()
    window.addEventListener(DATA_CHANGED_EVENT, fetchDashboard)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, fetchDashboard)
  }, [fetchDashboard])

  const namesById = useMemo(
    () => Object.fromEntries(patients.map((p) => [p.patient_id, p.full_name])),
    [patients]
  )

  const pendingFollowUpsCount = visits.reduce((sum, v) => sum + openItems(v, statusMap).length, 0)

  // Patients ranked by how many documented items are still open, oldest outstanding visit first on ties.
  const needsAttention = useMemo(() => {
    const byPatient = new Map()
    for (const visit of visits) {
      const open = openItems(visit, statusMap)
      if (open.length === 0) continue
      const entry = byPatient.get(visit.patient_id) || { patientId: visit.patient_id, count: 0, items: [], oldest: null }
      entry.count += open.length
      entry.items.push(...open)
      const when = parseDate(visit.visit_date || visit.recorded_at)
      if (when && (!entry.oldest || when < entry.oldest)) entry.oldest = when
      byPatient.set(visit.patient_id, entry)
    }
    return [...byPatient.values()].sort((a, b) => b.count - a.count || (a.oldest || 0) - (b.oldest || 0))
  }, [visits, statusMap])

  const recentVisits = visits.slice(0, 8)

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-greige-500 dark:text-greige-400">
            {today.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
            Review synthetic patient history, recent visits, and pending documentation before follow-ups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/patients?register=1"
            className="inline-flex items-center gap-2 rounded-lg border border-greige-300 bg-white px-4 py-2 text-sm font-semibold text-greige-700 shadow-2xs transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
          >
            <UserPlus className="h-4 w-4 text-olive-700 dark:text-olive-400" />
            Register Patient
          </Link>
          <Link
            to="/visits/new"
            className="inline-flex items-center gap-2 rounded-lg bg-olive-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500"
          >
            <ClipboardPlus className="h-4 w-4" />
            Record Visit
          </Link>
        </div>
      </div>

      <BackendErrorBanner message={error} onRetry={loadDashboard} retrying={loading} />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-greige-500 dark:text-greige-400">
              Registered Patients
            </span>
            <div className="rounded-lg bg-olive-50 p-2 text-olive-700 dark:bg-olive-500/10 dark:text-olive-400">
              <Users className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-greige-900 dark:text-white">
            {loading ? '—' : patients.length}
          </p>
          <p className="mt-1 text-xs text-greige-500 dark:text-greige-500">Synthetic profiles in active session</p>
        </div>

        <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-greige-500 dark:text-greige-400">
              Documented Visits
            </span>
            <div className="rounded-lg bg-sky-50 p-2 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400">
              <CalendarClock className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-greige-900 dark:text-white">
            {loading ? '—' : visits.length}
          </p>
          <p className="mt-1 text-xs text-greige-500 dark:text-greige-500">All visits recorded this session</p>
        </div>

        <Link
          to="/follow-ups"
          className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs transition hover:border-amber-300 hover:bg-amber-50/30 dark:border-white/10 dark:bg-ink-900 dark:hover:border-amber-500/30 dark:hover:bg-amber-500/5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-greige-500 dark:text-greige-400">
              Pending Follow-ups
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
              <AlertCircle className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-greige-900 dark:text-white">
            {loading ? '—' : pendingFollowUpsCount}
          </p>
          <p className="mt-1 text-xs text-greige-500 dark:text-greige-500">Items not yet completed or marked not applicable</p>
        </Link>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Patient Activity */}
        <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs lg:col-span-2 dark:border-white/10 dark:bg-ink-900">
          <div className="flex items-center justify-between border-b border-greige-100 pb-3.5 dark:border-white/10">
            <div>
              <h2 className="text-base font-semibold text-greige-900 dark:text-white">Recent Patient Activity</h2>
              <p className="text-xs text-greige-500 dark:text-greige-500">Latest documented clinical visits</p>
            </div>
            <Link
              to="/visits/new"
              className="text-xs font-semibold text-olive-700 hover:text-olive-800 dark:text-olive-400 dark:hover:text-olive-300"
            >
              + New Visit
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 py-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-lg bg-greige-100 dark:bg-white/5" />
              ))}
            </div>
          ) : recentVisits.length === 0 ? (
            <div className="py-10 text-center">
              <CalendarClock className="mx-auto h-9 w-9 text-greige-300 dark:text-greige-600" />
              <p className="mt-2 text-sm font-medium text-greige-700 dark:text-greige-300">
                No visits recorded in this session yet
              </p>
              <p className="mt-1 text-xs text-greige-500 dark:text-greige-500">
                Load demo data from Settings, or register a patient and record a visit.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Link
                  to="/patients?register=1"
                  className="rounded-lg border border-greige-300 bg-white px-3 py-1.5 text-xs font-semibold text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
                >
                  Register Patient
                </Link>
                <Link
                  to="/visits/new"
                  className="rounded-lg bg-olive-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500"
                >
                  Record Visit
                </Link>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-greige-100 dark:divide-white/5">
              {recentVisits.map((visit) => (
                <li key={visit.visit_id} className="py-3.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <PatientAvatar
                        patientId={visit.patient_id}
                        name={namesById[visit.patient_id]}
                        size="sm"
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/patients/${encodeURIComponent(visit.patient_id)}`}
                            className="rounded-md bg-greige-100 px-2 py-0.5 text-xs font-bold text-greige-800 hover:bg-olive-50 hover:text-olive-800 dark:bg-white/10 dark:text-greige-200 dark:hover:bg-olive-500/15 dark:hover:text-olive-300"
                          >
                            {visit.patient_id}
                          </Link>
                          <span className="text-sm font-semibold text-greige-900 dark:text-white">
                            {visit.chief_complaint}
                          </span>
                          <span className="rounded-full bg-greige-100 px-2 py-0.5 text-[11px] font-medium text-greige-600 dark:bg-white/10 dark:text-greige-400">
                            {visit.visit_type}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-greige-500 dark:text-greige-500">
                          {namesById[visit.patient_id] && (
                            <span className="text-greige-600 dark:text-greige-400">
                              {namesById[visit.patient_id]} &middot;{' '}
                            </span>
                          )}
                          <time
                            dateTime={isoDate(visit.visit_date || visit.recorded_at)}
                            title={formatDate(visit.visit_date || visit.recorded_at)}
                            className="cursor-help"
                          >
                            {timeAgo(visit.visit_date || visit.recorded_at)}
                          </time>
                          {visit.doctor_name && <> &middot; {visit.doctor_name}</>}
                        </p>
                        {openItems(visit, statusMap).length > 0 && (
                          <Link
                            to={`/follow-ups?q=${encodeURIComponent(visit.visit_id)}`}
                            title={openItems(visit, statusMap).join('\n')}
                            className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/70 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25 dark:hover:bg-amber-500/15"
                          >
                            <AlertCircle className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {openItems(visit, statusMap).length} pending: {openItems(visit, statusMap)[0]}
                              {openItems(visit, statusMap).length > 1 && ` +${openItems(visit, statusMap).length - 1} more`}
                            </span>
                          </Link>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-11 sm:pl-0">
                      <Link
                        to={`/briefs?patientId=${encodeURIComponent(visit.patient_id)}`}
                        className="whitespace-nowrap rounded-md border border-greige-200 px-2.5 py-1 text-xs font-medium text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:text-greige-300 dark:hover:bg-white/5"
                      >
                        Generate Brief
                      </Link>
                      <Link
                        to={`/chat?patientId=${encodeURIComponent(visit.patient_id)}`}
                        className="whitespace-nowrap rounded-md border border-greige-200 px-2.5 py-1 text-xs font-medium text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:text-greige-300 dark:hover:bg-white/5"
                      >
                        Ask the Chart
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Memory, Quick Actions & Patient Jump List */}
        <div className="space-y-5">
          <MemoryBankCard />
          <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-greige-900 dark:text-white">Needs Attention</h2>
                <p className="mt-0.5 text-xs text-greige-500 dark:text-greige-500">Patients with open documentation items</p>
              </div>
              {needsAttention.length > 0 && (
                <Link
                  to="/follow-ups"
                  className="shrink-0 text-xs font-semibold text-olive-700 hover:text-olive-800 dark:text-olive-400 dark:hover:text-olive-300"
                >
                  All follow-ups
                </Link>
              )}
            </div>
            {loading ? (
              <div className="mt-3 h-20 animate-pulse rounded-lg bg-greige-100 dark:bg-white/5" />
            ) : needsAttention.length === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-xs text-greige-600 dark:text-greige-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {visits.length === 0 ? 'No visits documented yet.' : 'Nothing outstanding. Every documented item is closed.'}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {needsAttention.slice(0, 5).map((entry) => (
                  <li key={entry.patientId}>
                    <Link
                      to={`/follow-ups?q=${encodeURIComponent(entry.patientId)}`}
                      title={entry.items.join('\n')}
                      className="flex items-center gap-2.5 rounded-lg border border-greige-100 px-3 py-2 text-sm transition hover:border-amber-200 hover:bg-amber-50/40 dark:border-white/5 dark:hover:border-amber-500/25 dark:hover:bg-amber-500/5"
                    >
                      <PatientAvatar patientId={entry.patientId} name={namesById[entry.patientId]} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-greige-900 dark:text-white">
                          {namesById[entry.patientId] || entry.patientId}
                        </p>
                        <p className="truncate text-xs text-greige-500 dark:text-greige-400">
                          {entry.oldest ? `Open since ${formatDate(entry.oldest)}` : entry.patientId}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25">
                        {entry.count} open
                      </span>
                    </Link>
                  </li>
                ))}
                {needsAttention.length > 5 && (
                  <li>
                    <Link
                      to="/follow-ups"
                      className="block px-1 pt-1 text-xs font-medium text-greige-500 hover:text-olive-700 dark:text-greige-400 dark:hover:text-olive-300"
                    >
                      +{needsAttention.length - 5} more {needsAttention.length - 5 === 1 ? 'patient' : 'patients'} with open items
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-semibold text-greige-900 dark:text-white">Session Patients</h2>
              {patients.length > 5 && (
                <Link
                  to="/patients"
                  className="shrink-0 text-xs font-semibold text-olive-700 hover:text-olive-800 dark:text-olive-400 dark:hover:text-olive-300"
                >
                  View all {patients.length}
                </Link>
              )}
            </div>
            {loading ? (
              <div className="mt-3 h-20 animate-pulse rounded-lg bg-greige-100 dark:bg-white/5" />
            ) : patients.length === 0 ? (
              <p className="mt-2 text-xs text-greige-500 dark:text-greige-500">
                No patients registered in this session yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {patients.slice(0, 5).map((patient) => (
                  <li key={patient.patient_id}>
                    <Link
                      to={`/patients/${encodeURIComponent(patient.patient_id)}`}
                      className="flex items-center justify-between rounded-lg border border-greige-100 bg-greige-50/70 px-3 py-2 text-sm transition hover:border-olive-200 hover:bg-olive-50/40 dark:border-white/5 dark:bg-white/5 dark:hover:border-olive-500/30 dark:hover:bg-olive-500/5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PatientAvatar patientId={patient.patient_id} name={patient.full_name} size="sm" />
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-greige-900 dark:text-white">{patient.patient_id}</span>
                          <span className="ml-2 text-greige-600 dark:text-greige-400">{patient.full_name}</span>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-greige-400 dark:text-greige-600" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <SafetyNotice />
    </div>
  )
}
