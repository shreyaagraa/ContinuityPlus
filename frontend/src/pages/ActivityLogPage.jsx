import { useState } from 'react'
import { ScrollText, Trash2, X } from 'lucide-react'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { formatDateTime } from '../utils/relativeTime'

const TYPE_LABELS = {
  demo_loaded: 'Demo',
  demo_reset: 'Reset',
  patient_created: 'Patient',
  patient_updated: 'Patient',
  visit_recorded: 'Visit',
  brief_generated: 'Brief',
  chat_asked: 'Chat',
  followup_updated: 'Follow-up',
  visits_compared: 'Compare',
  info: 'Info',
}

const TYPE_COLORS = {
  demo_loaded: 'bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300',
  demo_reset: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  patient_created: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  patient_updated: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  visit_recorded: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300',
  brief_generated: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  chat_asked: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  followup_updated: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  visits_compared: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300',
  info: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
}

function formatTimestamp(iso) {
  return formatDateTime(iso, { seconds: true })
}

function formatDetailKey(key) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .replace(/Id$/, 'ID')
}

export default function ActivityLogPage() {
  const { logs, clearLogs } = useActivityLog()
  const [confirmClear, setConfirmClear] = useState(false)
  const [selectedLog, setSelectedLog] = useState(null)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Activity Log
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Session activity history. Click any entry for details. Logs persist across page refreshes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
          </span>
          {logs.length > 0 && (
            !confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Logs
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { clearLogs(); setConfirmClear(false) }}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            )
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-white/10 dark:bg-gray-900">
        {logs.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <ScrollText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
              No activity recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Actions like loading demo data, creating patients, recording visits, and generating briefs will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/5">
            {logs.map((log) => {
              const typeLabel = TYPE_LABELS[log.type] || TYPE_LABELS.info
              const typeColor = TYPE_COLORS[log.type] || TYPE_COLORS.info
              const hasDetails = log.details && Object.keys(log.details).length > 0
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => hasDetails && setSelectedLog(log)}
                  className={`flex w-full items-start gap-3 px-5 py-3 text-left transition sm:items-center ${
                    hasDetails ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5' : 'cursor-default'
                  }`}
                >
                  <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:mt-0 ${typeColor}`}>
                    {typeLabel}
                  </span>
                  <span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
                    <span className="block text-sm text-slate-800 sm:flex-1 dark:text-slate-200">
                      {log.message}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-400 sm:mt-0 sm:shrink-0 dark:text-slate-500">
                      {formatTimestamp(log.timestamp)}
                    </span>
                  </span>
                  {hasDetails && (
                    <span className="shrink-0 text-[10px] text-slate-400 dark:text-slate-500">
                      details &rsaquo;
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Detail Popup */}
      {selectedLog && (
        <>
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setSelectedLog(null)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TYPE_COLORS[selectedLog.type] || TYPE_COLORS.info}`}>
                  {TYPE_LABELS[selectedLog.type] || TYPE_LABELS.info}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {formatTimestamp(selectedLog.timestamp)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/5 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
              {selectedLog.message}
            </p>
            {selectedLog.details && (
              <dl className="mt-3 space-y-2">
                {Object.entries(selectedLog.details).map(([key, val]) => (
                  <div key={key} className="flex flex-col gap-0.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {formatDetailKey(key)}
                    </dt>
                    <dd className="rounded-md bg-slate-50 px-3 py-1.5 text-sm text-slate-800 dark:bg-white/5 dark:text-slate-200">
                      {typeof val === 'number' ? val : String(val)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </>
      )}
    </div>
  )
}
