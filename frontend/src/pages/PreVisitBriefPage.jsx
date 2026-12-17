import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileText,
  MessageSquareText,
  Sparkles,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { generateBrief } from '../services/briefService'
import { getPatients } from '../services/patientService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { labelFromList } from '../utils/patientLabel'
import { formatDateTime } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientSelector from '../components/PatientSelector'
import SafetyNotice from '../components/SafetyNotice'

export default function PreVisitBriefPage() {
  const [searchParams] = useSearchParams()
  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [patientsError, setPatientsError] = useState('')
  const [patientId, setPatientId] = useState(searchParams.get('patientId') || '')
  const [focus, setFocus] = useState('pre-visit summary')

  const [brief, setBrief] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const { addLog } = useActivityLog()

  const fetchPatients = useCallback(async () => {
    try {
      const data = await getPatients()
      setPatients(data?.patients || [])
      setPatientsError('')
    } catch (err) {
      setPatientsError(extractApiError(err).message)
    } finally {
      setLoadingPatients(false)
    }
  }, [])

  const loadPatients = () => {
    setLoadingPatients(true)
    setPatientsError('')
    fetchPatients()
  }

  useEffect(() => {
    fetchPatients()
  }, [fetchPatients])

  const handleGenerate = async (e) => {
    if (e) e.preventDefault()
    if (!patientId.trim()) {
      setError('Please select or enter a synthetic patient ID.')
      return
    }

    setGenerating(true)
    setError('')
    try {
      const data = await generateBrief({
        patient_id: patientId.trim(),
        focus: focus.trim() || null,
      })
      setBrief(data)
      const label = labelFromList(patients, patientId.trim())
      addLog(`Brief generated for ${label}`, 'brief_generated', {
        action: 'Generate Brief',
        patient: label,
        recordsUsed: data.sources_count,
        factsFound: data.documented_facts?.length || 0,
        missingItems: data.missing_information?.length || 0,
      })
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Pre-Visit Brief
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Synthesize documented patient history and pending follow-ups in 30 seconds before the visit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!generating && brief && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <Download className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              Print / Save as PDF
            </button>
          )}
          {patientId && (
            <Link
              to={`/chat?patientId=${encodeURIComponent(patientId)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <MessageSquareText className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              Ask the Chart
            </Link>
          )}
        </div>
      </div>

      <BackendErrorBanner message={patientsError} onRetry={loadPatients} retrying={loadingPatients} />
      <BackendErrorBanner
        message={error}
        onRetry={patientId.trim() ? () => handleGenerate() : undefined}
        retrying={generating}
      />

      {/* Controls Card */}
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-gray-900"
      >
        <PatientSelector
          patients={patients}
          value={patientId}
          onChange={(id) => {
            setPatientId(id)
            setBrief(null)
            setError('')
          }}
          loading={loadingPatients}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Briefing Focus (Optional)
            </label>
            <input
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="e.g. pre-visit summary, medication continuity, pending follow-ups"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={generating || !patientId.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <Sparkles className={`h-4 w-4 ${generating ? 'animate-pulse' : ''}`} />
            {generating ? 'Generating brief...' : 'Generate Brief'}
          </button>
        </div>
      </form>

      {/* Brief Output */}
      {generating && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-2xs dark:border-white/10 dark:bg-gray-900">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-teal-700 border-t-transparent dark:border-teal-400" />
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
            Generating brief for {labelFromList(patients, patientId.trim())}...
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Separating documented facts from missing or pending information.
          </p>
        </div>
      )}

      {!generating && !brief && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-white/10 dark:bg-gray-900/50">
          <FileText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
            No brief generated yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Select a synthetic patient (such as P001) and click &ldquo;Generate Brief&rdquo;.
          </p>
        </div>
      )}

      {!generating && brief && (
        <div id="printable-brief" className="space-y-5">
          {/* Print-only header */}
          <div className="hidden print:block">
            <p className="text-xs uppercase tracking-widest text-slate-500">ContinuityPlus — Pre-Visit Continuity Brief</p>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              {patients.find((p) => p.patient_id === brief.patient_id)?.full_name || brief.patient_id}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {brief.patient_id} &nbsp;·&nbsp; {formatDateTime(brief.generated_at)} &nbsp;·&nbsp; {brief.sources_count} records used
            </p>
            <hr className="mt-3 border-slate-300" />
          </div>
          {/* Brief Header & Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span className="rounded-md bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30">
                  {labelFromList(patients, brief.patient_id)}
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Clinical Continuity Briefing
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-white/5 dark:text-slate-300">
                  <Database className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  {brief.sources_count} {brief.sources_count === 1 ? 'record' : 'records'} used
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDateTime(brief.generated_at)}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Summary
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">{brief.summary}</p>
            </div>
          </div>

          {/* Documented vs Missing Comparison */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-2xs dark:border-emerald-500/30 dark:bg-gray-900">
              <div className="flex items-center gap-2 border-b border-emerald-100 pb-3 dark:border-emerald-500/20">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Documented Facts (Complaints, Medications &amp; Family Concerns)
                </h3>
              </div>
              {brief.documented_facts?.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {brief.documented_facts.map((fact, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg bg-emerald-50/50 px-3 py-2 text-sm text-slate-800 dark:bg-emerald-500/10 dark:text-slate-200"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  No documented facts were found in memory for this patient.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-amber-200 bg-white p-5 shadow-2xs dark:border-amber-500/30 dark:bg-gray-900">
              <div className="flex items-center gap-2 border-b border-amber-100 pb-3 dark:border-amber-500/20">
                <AlertCircle className="h-4.5 w-4.5 text-amber-700 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Missing Information &amp; Pending Follow-ups
                </h3>
              </div>
              {brief.missing_information?.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {brief.missing_information.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg bg-amber-50/60 px-3 py-2 text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-200"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600 dark:bg-amber-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  No missing or pending items flagged.
                </p>
              )}
            </div>
          </div>

          <SafetyNotice text={brief.disclaimer} />
        </div>
      )}
    </div>
  )
}
