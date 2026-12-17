import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  ClipboardPlus,
  Database,
  FileText,
  MessageSquareText,
  Trash2,
  UserPlus,
  Users,
  AlertCircle,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { loadDemoData, resetDemoData } from '../services/demoService'
import { getPatients } from '../services/patientService'
import { getPatientVisits } from '../services/visitService'
import BackendErrorBanner from '../components/BackendErrorBanner'
import SafetyNotice from '../components/SafetyNotice'

export default function DashboardPage() {
  const [patients, setPatients] = useState([])
  const [visits, setVisits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [demoLoading, setDemoLoading] = useState(false)
  const [demoBanner, setDemoBanner] = useState('')

  const fetchDashboard = useCallback(async () => {
    try {
      const patientData = await getPatients()
      const patientList = patientData?.patients || []
      setPatients(patientList)

      if (patientList.length > 0) {
        const visitResults = await Promise.allSettled(
          patientList.map((p) => getPatientVisits(p.patient_id))
        )
        const allVisits = visitResults
          .filter((res) => res.status === 'fulfilled')
          .flatMap((res) => res.value?.visits || [])
          .sort(
            (a, b) =>
              new Date(b.recorded_at || b.visit_date || 0) -
              new Date(a.recorded_at || a.visit_date || 0)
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
  }, [fetchDashboard])

  const handleLoadDemo = async () => {
    setDemoLoading(true)
    setDemoBanner('')
    try {
      const res = await loadDemoData()
      setDemoBanner(res.message)
      await fetchDashboard()
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setDemoLoading(false)
    }
  }

  const handleResetDemo = async () => {
    setDemoLoading(true)
    setDemoBanner('')
    try {
      const res = await resetDemoData()
      setDemoBanner(res.message)
      await fetchDashboard()
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setDemoLoading(false)
    }
  }

  const hasDemoData = patients.some((p) =>
    ['P001', 'P002', 'P003', 'P004', 'P005', 'P006'].includes(p.patient_id)
  )

  const pendingFollowUpsCount = visits.reduce(
    (sum, v) => sum + (Array.isArray(v.missing_information) ? v.missing_information.length : 0),
    0
  )

  const recentVisits = visits.slice(0, 6)

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Clinical Continuity Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review synthetic patient history, recent visits, and pending documentation before follow-ups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!hasDemoData ? (
            <button
              type="button"
              onClick={handleLoadDemo}
              disabled={demoLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-teal-300 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800 shadow-2xs transition hover:bg-teal-100 disabled:opacity-50"
            >
              <Database className="h-4 w-4 text-teal-700" />
              {demoLoading ? 'Loading...' : 'Load Demo Data'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={demoLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4 text-slate-500" />
              {demoLoading ? 'Resetting...' : 'Reset Demo Data'}
            </button>
          )}
          <Link
            to="/patients?register=1"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <UserPlus className="h-4 w-4 text-teal-700" />
            Register Patient
          </Link>
          <Link
            to="/visits/new"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            <ClipboardPlus className="h-4 w-4" />
            Record Visit
          </Link>
        </div>
      </div>

      <BackendErrorBanner message={error} onRetry={loadDashboard} retrying={loading} />

      {demoBanner && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {demoBanner}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Registered Patients
            </span>
            <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
              <Users className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : patients.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Synthetic profiles in active session</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Recent Visits
            </span>
            <div className="rounded-lg bg-sky-50 p-2 text-sky-700">
              <CalendarClock className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : visits.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Retained in Hindsight memory</p>
        </div>

        <Link
          to="/follow-ups"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-amber-300 hover:bg-amber-50/30"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending Follow-ups
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <AlertCircle className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : pendingFollowUpsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Explicitly flagged missing/pending items</p>
        </Link>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Patient Activity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Patient Activity</h2>
              <p className="text-xs text-slate-500">Latest documented clinical visits</p>
            </div>
            <Link
              to="/visits/new"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              + New Visit
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 py-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : recentVisits.length === 0 ? (
            <div className="py-10 text-center">
              <CalendarClock className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No visits recorded in this session yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Register a synthetic patient and record a visit to start building continuity memory.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Link
                  to="/patients?register=1"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Register Patient
                </Link>
                <Link
                  to="/visits/new"
                  className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Record Visit
                </Link>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentVisits.map((visit) => (
                <li key={visit.visit_id} className="py-3.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/patients/${encodeURIComponent(visit.patient_id)}`}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800 hover:bg-teal-50 hover:text-teal-800"
                        >
                          {visit.patient_id}
                        </Link>
                        <span className="text-sm font-semibold text-slate-900">
                          {visit.chief_complaint}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {visit.visit_type}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Date: {visit.visit_date || new Date(visit.recorded_at).toLocaleDateString()}
                        {visit.missing_information?.length > 0 && (
                          <span className="ml-2 font-medium text-amber-700">
                            • Pending: {visit.missing_information.join(', ')}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/briefs?patientId=${encodeURIComponent(visit.patient_id)}`}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Brief
                      </Link>
                      <Link
                        to={`/chat?patientId=${encodeURIComponent(visit.patient_id)}`}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Ask Chart
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Quick Actions & Patient Jump List */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-base font-semibold text-slate-900">Quick Workflows</h2>
            <p className="mt-0.5 text-xs text-slate-500">Jump directly into clinical documentation</p>
            <div className="mt-4 space-y-2.5">
              <Link
                to="/briefs"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition hover:border-teal-300 hover:bg-teal-50/50"
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-teal-700" />
                  Generate 30s Pre-Visit Brief
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
              <Link
                to="/chat"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition hover:border-teal-300 hover:bg-teal-50/50"
              >
                <span className="flex items-center gap-2.5">
                  <MessageSquareText className="h-4 w-4 text-teal-700" />
                  Ask the Patient Chart
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
              <Link
                to="/patients"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition hover:border-teal-300 hover:bg-teal-50/50"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-teal-700" />
                  Browse Patient Directory
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-base font-semibold text-slate-900">Session Patients</h2>
            {loading ? (
              <div className="mt-3 h-20 animate-pulse rounded-lg bg-slate-100" />
            ) : patients.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No patients registered in this session yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {patients.slice(0, 5).map((patient) => (
                  <li key={patient.patient_id}>
                    <Link
                      to={`/patients/${encodeURIComponent(patient.patient_id)}`}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm transition hover:border-teal-200 hover:bg-teal-50/40"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{patient.patient_id}</span>
                        <span className="ml-2 text-slate-600">{patient.full_name}</span>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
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
