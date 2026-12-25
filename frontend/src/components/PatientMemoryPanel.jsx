import { useEffect, useState } from 'react'
import { AlertTriangle, BrainCircuit } from 'lucide-react'
import { getPatientMemory } from '../services/memoryService'
import { formatDate, formatDateTime, timeAgo } from '../utils/relativeTime'

function count(n, word) {
  return `${n} ${n === 1 ? word : `${word === 'memory' ? 'memories' : `${word}s`}`}`
}

// Rows in timeline order: profile, then each session visit (flagged if missing), then documents from earlier sessions.
function buildRows(documents, visits) {
  const byVisit = new Map(documents.filter((d) => d.source === 'visit').map((d) => [d.visit_id, d]))
  const profile = documents.find((d) => d.source === 'profile')
  const rows = [{ key: 'profile', label: 'Baseline profile', doc: profile }]
  visits.forEach((v, i) => {
    rows.push({
      key: v.visit_id,
      label: `Visit ${i + 1} · ${formatDate(v.visit_date || v.recorded_at)}`,
      doc: byVisit.get(v.visit_id),
    })
    byVisit.delete(v.visit_id)
  })
  for (const doc of byVisit.values()) {
    rows.push({ key: doc.document_id, label: `Earlier visit (${doc.visit_id})`, doc, earlier: true })
  }
  return rows
}

export default function PatientMemoryPanel({ patientId, visits }) {
  const [memory, setMemory] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    getPatientMemory(patientId)
      .then((data) => {
        if (cancelled) return
        setMemory(data)
        setFailed(false)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [patientId])

  if (failed) return null

  const rows = memory ? buildRows(memory.documents, visits) : []
  const missing = rows.filter((r) => !r.doc).length

  return (
    <div className="rounded-xl border border-greige-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-ink-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-olive-50 text-olive-700 ring-1 ring-olive-200 dark:bg-olive-400/10 dark:text-olive-300 dark:ring-olive-400/20">
            <BrainCircuit className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-greige-900 dark:text-white">Patient Memory</h2>
            <p className="mt-0.5 text-xs text-greige-500 dark:text-greige-400">
              {memory
                ? `${count(memory.memory_count, 'memory')} from ${count(memory.documents.length, 'document')} in Hindsight. Briefs and chart answers for this patient draw only on these.`
                : 'Reading memory...'}
            </p>
          </div>
        </div>
        {missing > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/30">
            <AlertTriangle className="h-3 w-3" />
            {count(missing, 'record')} not in memory
          </span>
        )}
      </div>

      {memory && (
        <ul className="mt-4 divide-y divide-greige-100 rounded-lg border border-greige-200 text-sm dark:divide-white/5 dark:border-white/10">
          {rows.map((r) => (
            <li key={r.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
              <span className={`font-medium ${r.earlier ? 'text-greige-500 dark:text-greige-400' : 'text-greige-800 dark:text-greige-200'}`}>
                {r.label}
              </span>
              {r.doc ? (
                <span className="flex items-center gap-3 text-xs text-greige-500 dark:text-greige-400">
                  {r.doc.memory_count > 0 ? (
                    <span className="rounded-md bg-olive-50 px-2 py-0.5 font-medium text-olive-800 ring-1 ring-olive-200 dark:bg-olive-400/10 dark:text-olive-300 dark:ring-olive-400/20">
                      {count(r.doc.memory_count, 'memory')}
                    </span>
                  ) : (
                    <span>Processing</span>
                  )}
                  {r.doc.updated_at && (
                    <span title={formatDateTime(r.doc.updated_at)}>Saved {timeAgo(r.doc.updated_at).toLowerCase()}</span>
                  )}
                </span>
              ) : (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Not in memory, so briefs won&rsquo;t include it
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
