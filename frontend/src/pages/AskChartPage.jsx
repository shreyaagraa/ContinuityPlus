import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BrainCircuit, Calendar, Check, Copy, FileText, MessageSquareText, RotateCcw, Send } from 'lucide-react'
import { extractApiError } from '../services/api'
import { askChart } from '../services/chatService'
import { getPatients } from '../services/patientService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { labelFromList } from '../utils/patientLabel'
import { formatDate } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import MarkdownText from '../components/MarkdownText'
import MemoryTrace from '../components/MemoryTrace'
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
  const [copiedId, setCopiedId] = useState(null)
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
      at: new Date().toISOString(),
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
        memories: res.memories || [],
        disclaimer: res.disclaimer,
        at: new Date().toISOString(),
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
        memoriesRecalled: res.sources_count,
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

  const copyAnswer = async (msg) => {
    // Copy as plain text: drop Markdown emphasis so it pastes cleanly into notes.
    const plain = msg.text.replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/^\s*[-*]\s+/gm, '• ')
    let copied = false
    try {
      await navigator.clipboard.writeText(plain)
      copied = true
    } catch {
      // The Clipboard API is refused on non-secure origins and unfocused pages; fall back to a hidden textarea.
      const area = document.createElement('textarea')
      area.value = plain
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      copied = document.execCommand('copy')
      area.remove()
    }
    if (!copied) return
    setCopiedId(msg.id)
    setTimeout(() => setCopiedId((id) => (id === msg.id ? null : id)), 1800)
  }

  const clearConversation = () => {
    const key = patientId.trim()
    setHistoryByPatient((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const messageTime = (iso) =>
    iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }) : ''

  const handleFormSubmit = (e) => {
    e.preventDefault()
    submitQuestion()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">
            Ask the Chart
          </h1>
          <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
            Query a single synthetic patient&rsquo;s documented history. Answers come only from what was documented.
          </p>
        </div>
        {patientId && (
          <Link
            to={`/briefs?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3.5 py-2 text-sm font-semibold text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
          >
            <FileText className="h-4 w-4 text-olive-700 dark:text-olive-400" />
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

      <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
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
        <span className="text-xs font-semibold text-greige-500">
          Quick Questions:
        </span>
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={asking || !patientId.trim()}
            onClick={() => submitQuestion(q)}
            className="rounded-full border border-greige-200 bg-white px-3 py-1 text-xs font-medium text-greige-700 transition hover:border-olive-300 hover:bg-olive-50/60 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:border-olive-500/30 dark:hover:bg-olive-500/10"
          >
            {q}
          </button>
        ))}
        {currentMessages.length > 0 && (
          <button
            type="button"
            disabled={asking}
            onClick={clearConversation}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-greige-600 hover:bg-greige-100 hover:text-greige-900 disabled:opacity-50 dark:text-greige-400 dark:hover:bg-white/5 dark:hover:text-greige-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear conversation
          </button>
        )}
      </div>

      {/* Conversation Thread */}
      <div className="flex min-h-[360px] flex-col justify-between rounded-xl border border-greige-200 bg-white shadow-2xs dark:border-white/10 dark:bg-ink-900">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {!patientId.trim() ? (
            <div className="py-14 text-center">
              <MessageSquareText className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
              <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
                Select a patient to start querying their chart
              </p>
              <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
                Each conversation is strictly isolated to one synthetic patient ID.
              </p>
            </div>
          ) : currentMessages.length === 0 ? (
            <div className="py-14 text-center">
              <MessageSquareText className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
              <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
                Ready to answer questions about {currentLabel}
              </p>
              <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
                Ask a question below or use a quick question above. Unrecorded details will be reported as &ldquo;Not documented&rdquo;.
              </p>
            </div>
          ) : (
            currentMessages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex flex-col items-end">
                  <div className="max-w-2xl rounded-xl bg-olive-700 px-4 py-2.5 text-sm text-white shadow-2xs dark:bg-olive-600">
                    {msg.text}
                  </div>
                  {msg.at && (
                    <time dateTime={msg.at} className="mt-1 text-[11px] text-greige-400 dark:text-greige-500">
                      {messageTime(msg.at)}
                    </time>
                  )}
                </div>
              ) : (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-3xl rounded-xl border border-greige-200 bg-greige-50/70 p-4 text-sm text-greige-800 dark:border-white/10 dark:bg-white/5 dark:text-greige-200">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-greige-200/70 pb-2 text-xs text-greige-500 dark:border-white/10 dark:text-greige-400">
                      <span className="font-semibold text-greige-700 dark:text-greige-300">
                        Chart answer · {currentLabel}
                        {msg.at && (
                          <time dateTime={msg.at} className="ml-1.5 font-normal text-greige-400 dark:text-greige-500">
                            {messageTime(msg.at)}
                          </time>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-medium text-greige-700 ring-1 ring-greige-200 dark:bg-ink-900 dark:text-greige-300 dark:ring-white/10">
                          <BrainCircuit className="h-3 w-3 text-olive-700 dark:text-olive-400" />
                          {msg.sourcesCount} {msg.sourcesCount === 1 ? 'memory' : 'memories'}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyAnswer(msg)}
                          aria-label="Copy answer"
                          title="Copy answer"
                          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-greige-500 hover:bg-white hover:text-greige-800 dark:hover:bg-white/10 dark:hover:text-greige-200"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </span>
                    </div>
                    <MarkdownText text={msg.text} />
                    {msg.sourcesCount === 0 && (
                      <p className="mt-2 text-xs text-greige-500 dark:text-greige-400">
                        Hindsight has nothing stored for this patient yet. Answers will appear once a profile or visit
                        is saved, or after Load Demo Data in Settings.
                      </p>
                    )}
                    {msg.sourceVisits?.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-greige-500 dark:text-greige-400">Sources:</span>
                        {msg.sourceVisits.map((sv) => (
                          <span
                            key={sv.visit_id}
                            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-greige-700 ring-1 ring-greige-200 dark:bg-ink-900 dark:text-greige-300 dark:ring-white/10"
                          >
                            <Calendar className="h-3 w-3 text-olive-700 dark:text-olive-400" />
                            {formatDate(sv.visit_date) || sv.visit_id}
                          </span>
                        ))}
                      </div>
                    )}
                    <MemoryTrace memories={msg.memories} variant="inline" />
                    {msg.disclaimer && (
                      <p className="mt-3 border-t border-greige-200/70 pt-2 text-[11px] text-greige-500 dark:border-white/10 dark:text-greige-400">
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
              <div className="rounded-xl border border-greige-200 bg-greige-50 px-4 py-3 text-xs font-medium text-greige-600 dark:border-white/10 dark:bg-white/5 dark:text-greige-400">
                Fetching patient history...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-2 border-t border-greige-200 bg-greige-50/60 p-4 dark:border-white/10 dark:bg-ink-900/60"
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
            className="flex-1 rounded-lg border border-greige-300 bg-white px-3.5 py-2.5 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 disabled:bg-greige-100 dark:border-white/10 dark:bg-white/5 dark:text-white dark:disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={asking || !patientId.trim() || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-olive-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-olive-800 disabled:opacity-50 dark:bg-olive-600 dark:hover:bg-olive-500"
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
