import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ClipboardPlus,
  FileText,
  MessageSquareText,
  Pill,
  AlertTriangle,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { getPatient } from '../services/patientService'
import { getPatientVisits } from '../services/visitService'
import BackendErrorBanner from '../components/BackendErrorBanner'
import SafetyNotice from '../components/SafetyNotice'

export default function PatientProfilePage() {
  const { patientId } = useParams()
  const [patient, setPatient] = useState(null)
  const [visits, setVisits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFoundInSession, setNotFoundInSession] = useState(false)
  const [expandedVisits, setExpandedVisits] = useState(new Set())

  const fetchProfile = useCallback(async () => {
    try {
      const [patientRes, visitsRes] = await Promise.allSettled([
        getPatient(patientId),
        getPatientVisits(patientId),
      ])

      if (patientRes.status === 'fulfilled') {
        setPatient(patientRes.value)
        setNotFoundInSession(false)
        setError('')
      } else {
        const parsed = extractApiError(patientRes.reason)
        if (parsed.status === 404) {
          setNotFoundInSession(true)
          setPatient(null)
          setError('')
        } else {
          setError(parsed.message)
        }
      }

      if (visitsRes.status === 'fulfilled') {
        const list = visitsRes.value?.visits || []
        const sorted = [...list].sort(
          (a, b) =>
            new Date(a.visit_date || a.recorded_at) -
            new Date(b.visit_date || b.recorded_at)
        )
        setVisits(sorted)
        if (sorted.length > 0) {
          setExpandedVisits(new Set([sorted[sorted.length - 1].visit_id]))
        }
      } else if (patientRes.status === 'fulfilled') {
        setError(extractApiError(visitsRes.reason).message)
      }
    } finally {
      setLoading(false)
    }
  }, [patientId])

  const loadProfile = () => {
    setLoading(true)
    setError('')
    setNotFoundInSession(false)
    fetchProfile()
  }

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/patients"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Patient Directory
          </Link>
          <div className="mt-1.5 flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {patient ? patient.full_name : `Patient ${patientId}`}
            </h1>
            <span className="rounded-md bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200">
              {patientId}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={`/visits/new?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            <ClipboardPlus className="h-4 w-4" />
            Record Visit
          </Link>
          <Link
            to={`/briefs?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-teal-700" />
            Generate Brief
          </Link>
          <Link
            to={`/chat?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <MessageSquareText className="h-4 w-4 text-teal-700" />
            Ask the Chart
          </Link>
        </div>
      </div>

      <BackendErrorBanner message={error} onRetry={loadProfile} retrying={loading} />

      {notFoundInSession && !loading && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
          <p className="font-semibold">Patient profile not found in current backend session</p>
          <p className="mt-0.5 text-xs text-amber-800">
            If the backend was restarted, structured session records reset, but Hindsight Cloud memories for{' '}
            <strong>{patientId}</strong> can still be queried via{' '}
            <Link to={`/briefs?patientId=${encodeURIComponent(patientId)}`} className="underline">
              Pre-Visit Brief
            </Link>{' '}
            or{' '}
            <Link to={`/chat?patientId=${encodeURIComponent(patientId)}`} className="underline">
              Ask the Chart
            </Link>.
          </p>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl bg-slate-200/70" />
          <div className="h-56 animate-pulse rounded-xl bg-slate-200/70" />
        </div>
      ) : (
        <>
          {/* Baseline Patient Card */}
          {patient && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
              <h2 className="text-base font-semibold text-slate-900">
                Documented Baseline Profile
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Date of Birth
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {patient.date_of_birth || 'Not documented'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Sex
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {patient.sex || 'Not documented'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Documented Medications
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {patient.medications?.length
                      ? patient.medications.join(', ')
                      : 'None documented'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Documented Allergies
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {patient.allergies?.length
                      ? patient.allergies.join(', ')
                      : 'None documented'}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Documented Conditions
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {patient.conditions?.length
                      ? patient.conditions.join(', ')
                      : 'None documented'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Baseline Notes
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {patient.notes || 'Not documented'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Chronological Visit Timeline */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Chronological Visit Timeline
                </h2>
                <p className="text-xs text-slate-500">
                  {visits.length} documented {visits.length === 1 ? 'visit' : 'visits'} recorded for {patientId}
                </p>
              </div>
              <Link
                to={`/visits/new?patientId=${encodeURIComponent(patientId)}`}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                + Record Visit
              </Link>
            </div>

            {visits.length === 0 ? (
              <div className="py-10 text-center">
                <Calendar className="mx-auto h-9 w-9 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No visits recorded yet for {patientId}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Record a visit to capture clinical observations and retain them in Hindsight.
                </p>
              </div>
            ) : (
              <ol className="relative mt-6 space-y-6 border-l-2 border-slate-200 pl-6">
                {visits.map((visit, idx) => {
                  const isExpanded = expandedVisits.has(visit.visit_id)
                  const toggleExpand = () =>
                    setExpandedVisits((prev) => {
                      const next = new Set(prev)
                      if (next.has(visit.visit_id)) next.delete(visit.visit_id)
                      else next.add(visit.visit_id)
                      return next
                    })
                  return (
                    <li key={visit.visit_id} className="relative">
                      <span className="absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-teal-600 bg-white" />
                      <div className="rounded-xl border border-slate-200 bg-slate-50/50">
                        <button
                          type="button"
                          onClick={toggleExpand}
                          className="flex w-full items-center justify-between gap-2 p-4 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wide text-teal-700">
                              Visit {idx + 1}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {visit.chief_complaint}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                              {visit.visit_type}
                            </span>
                            {!isExpanded && visit.missing_information?.length > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                {visit.missing_information.length} pending
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-xs font-medium text-slate-500">
                              {visit.visit_date || new Date(visit.recorded_at).toLocaleDateString()}
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                            />
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-slate-200 px-4 pb-4 pt-3">
                            {visit.subjective_notes && (
                              <p className="text-sm leading-relaxed text-slate-700">
                                <strong className="font-semibold text-slate-800">Subjective: </strong>
                                {visit.subjective_notes}
                              </p>
                            )}

                            {visit.objective_notes && (
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                                <strong className="font-semibold text-slate-800">Observations: </strong>
                                {visit.objective_notes}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                              {visit.medications_reviewed?.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 ring-1 ring-slate-200">
                                  <Pill className="h-3.5 w-3.5 text-teal-700" />
                                  Meds: {visit.medications_reviewed.join(', ')}
                                </span>
                              )}
                              {visit.allergies_reviewed?.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 ring-1 ring-slate-200">
                                  Allergies: {visit.allergies_reviewed.join(', ')}
                                </span>
                              )}
                              {visit.labs_or_tests?.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 ring-1 ring-slate-200">
                                  Labs/Tests: {visit.labs_or_tests.join(', ')}
                                </span>
                              )}
                            </div>

                            {visit.documented_plan && (
                              <p className="mt-2.5 text-xs text-slate-700">
                                <strong className="font-semibold text-slate-800">Documented Plan: </strong>
                                {visit.documented_plan}
                              </p>
                            )}

                            {visit.missing_information?.length > 0 && (
                              <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                                <span>
                                  <strong>Pending / Missing: </strong>
                                  {visit.missing_information.join('; ')}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        </>
      )}

      <SafetyNotice />
    </div>
  )
}
