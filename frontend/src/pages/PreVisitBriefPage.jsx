import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  BrainCircuit,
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
import MemoryTrace from '../components/MemoryTrace'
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
        memoriesRecalled: data.sources_count,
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
          <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">
            Pre-Visit Brief
          </h1>
          <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
            Synthesize documented patient history and pending follow-ups in 30 seconds before the visit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!generating && brief && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3.5 py-2 text-sm font-semibold text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
            >
              <Download className="h-4 w-4 text-olive-700 dark:text-olive-400" />
              Print / Save as PDF
            </button>
          )}
          {patientId && (
            <Link
              to={`/chat?patientId=${encodeURIComponent(patientId)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3.5 py-2 text-sm font-semibold text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
            >
              <MessageSquareText className="h-4 w-4 text-olive-700 dark:text-olive-400" />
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
        className="space-y-4 rounded-xl border border-greige-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-ink-900"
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
            <label className="mb-1.5 block text-xs font-semibold text-greige-500 dark:text-greige-400">
              Briefing Focus (Optional)
            </label>
            <input
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="e.g. pre-visit summary, medication continuity, pending follow-ups"
              className="w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={generating || !patientId.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-olive-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 disabled:opacity-50 dark:bg-olive-600 dark:hover:bg-olive-500"
          >
            <Sparkles className={`h-4 w-4 ${generating ? 'animate-pulse' : ''}`} />
            {generating ? 'Generating brief...' : 'Generate Brief'}
          </button>
        </div>
      </form>

      {/* Brief Output */}
      {generating && (
        <div className="rounded-xl border border-greige-200 bg-white p-8 text-center shadow-2xs dark:border-white/10 dark:bg-ink-900">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-olive-700 border-t-transparent dark:border-olive-400" />
          <p className="mt-3 text-sm font-semibold text-greige-800 dark:text-greige-200">
            Generating brief for {labelFromList(patients, patientId.trim())}...
          </p>
          <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
            Separating documented facts from missing or pending information.
          </p>
        </div>
      )}

      {!generating && !brief && (
        <div className="rounded-xl border border-dashed border-greige-300 bg-white/70 p-10 text-center dark:border-white/10 dark:bg-ink-900/50">
          <FileText className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
          <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
            No brief generated yet
          </p>
          <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
            Select a synthetic patient (such as P001) and click &ldquo;Generate Brief&rdquo;.
          </p>
        </div>
      )}

      {!generating && brief && (
        <div id="printable-brief" className="space-y-5">
          {/* Print-only header */}
          <div className="print-header hidden print:block">
            <div className="print-brand">
              <span className="print-brand-name">ContinuityPlus</span>
              <span className="print-brand-doc">Pre-visit continuity brief</span>
            </div>
            <h1>{patients.find((p) => p.patient_id === brief.patient_id)?.full_name || brief.patient_id}</h1>
            <p className="print-meta">
              {brief.patient_id} &nbsp;·&nbsp; Generated {formatDateTime(brief.generated_at)} &nbsp;·&nbsp;{' '}
              {brief.sources_count} {brief.sources_count === 1 ? 'memory' : 'memories'} recalled from Hindsight
            </p>
          </div>
          {/* Brief Header & Summary */}
          <div className="brief-summary rounded-xl border border-greige-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-ink-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-greige-100 pb-4 print:hidden dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span className="rounded-md bg-olive-50 px-2.5 py-0.5 text-xs font-bold text-olive-800 ring-1 ring-olive-200 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30">
                  {labelFromList(patients, brief.patient_id)}
                </span>
                <h2 className="text-base font-bold text-greige-900 dark:text-white">
                  Clinical Continuity Briefing
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-greige-500 dark:text-greige-400">
                <span className="inline-flex items-center gap-1 rounded-full bg-greige-100 px-2.5 py-1 font-medium text-greige-700 dark:bg-white/5 dark:text-greige-300">
                  <BrainCircuit className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
                  {brief.sources_count} {brief.sources_count === 1 ? 'memory' : 'memories'} recalled
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDateTime(brief.generated_at)}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <h3 className="text-xs font-semibold text-greige-500">
                Summary
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-greige-800 dark:text-greige-200">{brief.summary}</p>
            </div>
          </div>

          {/* Documented vs Missing Comparison */}
          <div className="brief-columns grid gap-5 lg:grid-cols-2">
            <div className="brief-facts rounded-xl border border-emerald-200 bg-white p-5 shadow-2xs dark:border-emerald-500/30 dark:bg-ink-900">
              <div className="flex items-center gap-2 border-b border-emerald-100 pb-3 dark:border-emerald-500/20">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-greige-900 dark:text-white">
                  Documented Facts (Complaints, Medications &amp; Family Concerns)
                </h3>
              </div>
              {brief.documented_facts?.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {brief.documented_facts.map((fact, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg bg-emerald-50/50 px-3 py-2 text-sm text-greige-800 dark:bg-emerald-500/10 dark:text-greige-200"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-greige-500 dark:text-greige-400">
                  No documented facts were found in memory for this patient.
                </p>
              )}
            </div>

            <div className="brief-missing rounded-xl border border-amber-200 bg-white p-5 shadow-2xs dark:border-amber-500/30 dark:bg-ink-900">
              <div className="flex items-center gap-2 border-b border-amber-100 pb-3 dark:border-amber-500/20">
                <AlertCircle className="h-4.5 w-4.5 text-amber-700 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-greige-900 dark:text-white">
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
                <p className="mt-3 text-sm text-greige-500 dark:text-greige-400">
                  No missing or pending items flagged.
                </p>
              )}
            </div>
          </div>

          <MemoryTrace memories={brief.memories} />

          <div className="brief-disclaimer">
            <SafetyNotice text={brief.disclaimer} />
          </div>
        </div>
      )}
    </div>
  )
}
