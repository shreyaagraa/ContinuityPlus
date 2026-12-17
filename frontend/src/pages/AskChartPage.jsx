import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Calendar, Database, FileText, MessageSquareText, Send } from 'lucide-react'
import { extractApiError } from '../services/api'
import { askChart } from '../services/chatService'
import { getPatients } from '../services/patientService'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientSelector from '../components/PatientSelector'
import SafetyNotice from '../components/SafetyNotice'

const SUGGESTED_QUESTIONS = [
  'What medication experience was documented?',
  'What follow-up is still pending?',
  'Are any family concerns or dietary discussions documented?',
  'What allergies are documented?',
]

export default function AskChartPage() {
  const [searchParams] = useSearchParams()
  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [patientId, setPatientId] = useState(searchParams.get('patientId') || '')

  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [historyByPatient, setHistoryByPatient] = useState({})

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

  const loadPatients = () => {
    setLoadingPatients(true)
    fetchPatients()
  }

  useEffect(() => {
    fetchPatients()
  }, [fetchPatients])

  const currentMessages = historyByPatient[patientId.trim()] || []

  const submitQuestion = async (promptText) => {
    const trimmedPatient = patientId.trim()
    const trimmedQuestion = (promptText ?? question).trim()
    if (!trimmedPatient) {
      setError('Please select or enter a synthetic patient ID before asking a question.')
      return
    }
    if (!trimmedQuestion) return

    setAsking(true)
    setError('')
    setQuestion('')

    const userEntry = {
      id: `q_${Date.now()}`,
      role: 'user',
      text: trimmedQuestion,
    }

    setHistoryByPatient((prev) => ({
      ...prev,
      [trimmedPatient]: [...(prev[trimmedPatient] || []), userEntry],
    }))

    try {
      const res = await askChart({
        patient_id: trimmedPatient,
        question: trimmedQuestion,
      })

      const assistantEntry = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        sourcesCount: res.sources_count,
        sourceVisits: res.source_visits || [],
        disclaimer: res.disclaimer,
      }

      setHistoryByPatient((prev) => ({
        ...prev,
        [trimmedPatient]: [...(prev[trimmedPatient] || []), assistantEntry],
      }))
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setAsking(false)
    }
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    submitQuestion()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Ask the Chart
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Query a single synthetic patient&rsquo;s documented history. Answers are strictly grounded in Hindsight memories.
          </p>
        </div>
        {patientId && (
          <Link
            to={`/briefs?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-teal-700" />
            Pre-Visit Brief ({patientId})
          </Link>
        )}
      </div>

      <BackendErrorBanner message={error} onRetry={loadPatients} retrying={loadingPatients} />

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <PatientSelector
          patients={patients}
          value={patientId}
          onChange={(id) => {
            setPatientId(id)
            setError('')
          }}
          loading={loadingPatients}
        />
      </div>

      {/* Suggested Questions */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Quick Questions:
        </span>
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={asking || !patientId.trim()}
            onClick={() => submitQuestion(q)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/60 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation Thread */}
      <div className="flex min-h-[360px] flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex-1 space-y-4 p-5">
          {!patientId.trim() ? (
            <div className="py-14 text-center">
              <MessageSquareText className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Select a patient to start querying their chart
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Each conversation is strictly isolated to one synthetic patient ID.
              </p>
            </div>
          ) : currentMessages.length === 0 ? (
            <div className="py-14 text-center">
              <MessageSquareText className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Chart Q&amp;A ready for Patient {patientId}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Ask a question below or use a quick question above. Unrecorded details will be reported as &ldquo;Not documented&rdquo;.
              </p>
            </div>
          ) : (
            currentMessages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-2xl rounded-xl bg-teal-700 px-4 py-2.5 text-sm text-white shadow-2xs">
                    {msg.text}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-3xl rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-800">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">
                        ContinuityPlus Chart Response ({patientId})
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
                        <Database className="h-3 w-3 text-teal-700" />
                        {msg.sourcesCount} {msg.sourcesCount === 1 ? 'memory' : 'memories'}
                      </span>
                    </div>
                    <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
                    {msg.sourceVisits?.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500">Sources:</span>
                        {msg.sourceVisits.map((sv) => (
                          <span
                            key={sv.visit_id}
                            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                          >
                            <Calendar className="h-3 w-3 text-teal-700" />
                            {sv.visit_date || sv.visit_id}
                          </span>
                        ))}
                      </div>
                    )}
                    {msg.disclaimer && (
                      <p className="mt-3 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
                        {msg.disclaimer}
                      </p>
                    )}
                  </div>
                </div>
              )
            )
          )}

          {asking && (
            <div className="flex justify-start">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600">
                Recalling patient-scoped memories from Hindsight...
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-2 border-t border-slate-200 bg-slate-50/60 p-4"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={asking || !patientId.trim()}
            placeholder={
              patientId.trim()
                ? `Ask about documented history for ${patientId}...`
                : 'Select a patient ID first...'
            }
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-100"
          />
          <button
            type="submit"
            disabled={asking || !patientId.trim() || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </div>

      <SafetyNotice />
    </div>
  )
}
