import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Calendar, Database, FileText, MessageSquareText, Send } from 'lucide-react'
import { extractApiError } from '../services/api'
import { askChart } from '../services/chatService'
import { getPatients } from '../services/patientService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { labelFromList } from '../utils/patientLabel'
import { formatDate } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import MarkdownText from '../components/MarkdownText'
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
  const [patientsError, setPatientsError] = useState('')
  const [patientId, setPatientId] = useState(searchParams.get('patientId') || '')

  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [failedQuestion, setFailedQuestion] = useState('')
  const [historyByPatient, setHistoryByPatient] = useState({})
  const messagesEndRef = useRef(null)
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

  const currentMessages = historyByPatient[patientId.trim()] || []
  const currentLabel = labelFromList(patients, patientId.trim())

  // Only follow the conversation once it has messages; scrolling on page load would jump past the controls.
  useEffect(() => {
    if (currentMessages.length === 0 && !asking) return
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [currentMessages.length, asking])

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
    setFailedQuestion('')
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
      const label = labelFromList(patients, trimmedPatient)
      addLog(`Chart question asked for ${label}`, 'chat_asked', {
        action: 'Ask the Chart',
        patient: label,
        question: trimmedQuestion,
        recordsUsed: res.sources_count,
        answer: res.answer?.slice(0, 200) + (res.answer?.length > 200 ? '...' : ''),
      })
    } catch (err) {
      setHistoryByPatient((prev) => ({
        ...prev,
        [trimmedPatient]: (prev[trimmedPatient] || []).filter((m) => m.id !== userEntry.id),
      }))
      setFailedQuestion(trimmedQuestion)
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ask the Chart
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Query a single synthetic patient&rsquo;s documented history. Answers come only from what was documented.
          </p>
        </div>
        {patientId && (
          <Link
            to={`/briefs?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <FileText className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            Generate Brief
          </Link>
        )}
      </div>

      <BackendErrorBanner message={patientsError} onRetry={loadPatients} retrying={loadingPatients} />
      <BackendErrorBanner
        message={error}
        onRetry={failedQuestion ? () => submitQuestion(failedQuestion) : undefined}
        retrying={asking}
      />

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-gray-900">
        <PatientSelector
          patients={patients}
          value={patientId}
          onChange={(id) => {
            setPatientId(id)
            setError('')
            setFailedQuestion('')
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
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/60 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-teal-500/30 dark:hover:bg-teal-500/10"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation Thread */}
      <div className="flex min-h-[360px] flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-white/10 dark:bg-gray-900">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {!patientId.trim() ? (
            <div className="py-14 text-center">
              <MessageSquareText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Select a patient to start querying their chart
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Each conversation is strictly isolated to one synthetic patient ID.
              </p>
            </div>
          ) : currentMessages.length === 0 ? (
            <div className="py-14 text-center">
              <MessageSquareText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                Ready to answer questions about {currentLabel}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Ask a question below or use a quick question above. Unrecorded details will be reported as &ldquo;Not documented&rdquo;.
              </p>
            </div>
          ) : (
            currentMessages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-2xl rounded-xl bg-teal-700 px-4 py-2.5 text-sm text-white shadow-2xs dark:bg-teal-600">
                    {msg.text}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-3xl rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Chart answer · {currentLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-gray-900 dark:text-slate-300 dark:ring-white/10">
                        <Database className="h-3 w-3 text-teal-700 dark:text-teal-400" />
                        {msg.sourcesCount} {msg.sourcesCount === 1 ? 'record' : 'records'} used
                      </span>
                    </div>
                    <MarkdownText text={msg.text} />
                    {msg.sourceVisits?.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Sources:</span>
                        {msg.sourceVisits.map((sv) => (
                          <span
                            key={sv.visit_id}
                            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-gray-900 dark:text-slate-300 dark:ring-white/10"
                          >
                            <Calendar className="h-3 w-3 text-teal-700 dark:text-teal-400" />
                            {formatDate(sv.visit_date) || sv.visit_id}
                          </span>
                        ))}
                      </div>
                    )}
                    {msg.disclaimer && (
                      <p className="mt-3 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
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
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                Fetching patient history...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-2 border-t border-slate-200 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-gray-900/60"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={asking || !patientId.trim()}
            placeholder={
              patientId.trim()
                ? `Ask about ${currentLabel}'s documented history...`
                : 'Select a patient first...'
            }
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-white dark:disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={asking || !patientId.trim() || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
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
