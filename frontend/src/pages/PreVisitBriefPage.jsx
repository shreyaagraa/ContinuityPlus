import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  MessageSquareText,
  Sparkles,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { generateBrief } from '../services/briefService'
import { getPatients } from '../services/patientService'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientSelector from '../components/PatientSelector'
import SafetyNotice from '../components/SafetyNotice'

export default function PreVisitBriefPage() {
  const [searchParams] = useSearchParams()
  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [patientId, setPatientId] = useState(searchParams.get('patientId') || '')
  const [focus, setFocus] = useState('pre-visit summary')

  const [brief, setBrief] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  const fetchPatients = useCallback(async () => {
    try {
      const data = await getPatients()
      setPatients(data?.patients || [])
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setLoadingPatients(false)
    }
  }, [])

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
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pre-Visit Continuity Brief
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Synthesize documented patient history and pending follow-ups in 30 seconds before the visit.
          </p>
        </div>
        {patientId && (
          <Link
            to={`/chat?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MessageSquareText className="h-4 w-4 text-teal-700" />
            Ask Chart ({patientId})
          </Link>
        )}
      </div>

      <BackendErrorBanner message={error} onRetry={handleGenerate} retrying={generating} />

      {/* Controls Card */}
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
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
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Briefing Focus (Optional)
            </label>
            <input
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="e.g. pre-visit summary, medication continuity, pending follow-ups"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <button
            type="submit"
            disabled={generating || !patientId.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
          >
            <Sparkles className={`h-4 w-4 ${generating ? 'animate-pulse' : ''}`} />
            {generating ? 'Generating Brief...' : 'Generate Pre-Visit Brief'}
          </button>
        </div>
      </form>

      {/* Brief Output */}
      {generating && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            Recalling documented memories for {patientId} from Hindsight Cloud...
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Separating documented facts from missing or pending information.
          </p>
        </div>
      )}

      {!generating && !brief && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            No brief generated yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Select a synthetic patient (such as P001) and click &ldquo;Generate Pre-Visit Brief&rdquo;.
          </p>
        </div>
      )}

      {!generating && brief && (
        <div className="space-y-5">
          {/* Brief Header & Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="rounded-md bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200">
                  Patient {brief.patient_id}
                </span>
                <h2 className="text-base font-bold text-slate-900">
                  Clinical Continuity Briefing
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  <Database className="h-3.5 w-3.5 text-teal-700" />
                  {brief.sources_count} Hindsight {brief.sources_count === 1 ? 'memory' : 'memories'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {new Date(brief.generated_at).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Summary
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-800">{brief.summary}</p>
            </div>
          </div>

          {/* Documented vs Missing Comparison */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-2 border-b border-emerald-100 pb-3">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Documented Facts (Complaints, Medications &amp; Family Concerns)
                </h3>
              </div>
              {brief.documented_facts?.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {brief.documented_facts.map((fact, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg bg-emerald-50/50 px-3 py-2 text-sm text-slate-800"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No documented facts were found in memory for this patient.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-amber-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-2 border-b border-amber-100 pb-3">
                <AlertCircle className="h-4.5 w-4.5 text-amber-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Missing Information &amp; Pending Follow-ups
                </h3>
              </div>
              {brief.missing_information?.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {brief.missing_information.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg bg-amber-50/60 px-3 py-2 text-sm text-amber-950"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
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
