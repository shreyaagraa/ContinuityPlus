import { useCallback, useEffect, useState } from 'react'
import { BrainCircuit, Loader2 } from 'lucide-react'
import { getMemoryStats } from '../services/memoryService'
import { DATA_CHANGED_EVENT } from '../services/demoService'
import { formatDateTime, timeAgo } from '../utils/relativeTime'

function Stat({ value, label }) {
  return (
    <div className="rounded-lg bg-greige-50 px-3 py-2.5 dark:bg-white/5">
      <p className="text-xl font-bold text-greige-900 dark:text-white">{value ?? '—'}</p>
      <p className="text-[11px] text-greige-500 dark:text-greige-400">{label}</p>
    </div>
  )
}

export default function MemoryBankCard() {
  const [stats, setStats] = useState(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    try {
      setStats(await getMemoryStats())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    load()
    window.addEventListener(DATA_CHANGED_EVENT, load)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, load)
  }, [load])

  return (
    <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-olive-50 text-olive-700 ring-1 ring-olive-200 dark:bg-olive-400/10 dark:text-olive-300 dark:ring-olive-400/20">
          <BrainCircuit className="h-4.5 w-4.5" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-greige-900 dark:text-white">Patient Memory</h2>
          <p className="mt-0.5 text-xs text-greige-500">What the assistant can recall, stored in Hindsight</p>
        </div>
      </div>

      {failed ? (
        <p className="mt-4 text-xs text-greige-500 dark:text-greige-400">
          Memory details are unavailable right now. Briefs and chart answers may also be affected.
        </p>
      ) : !stats ? (
        <p className="mt-4 flex items-center gap-2 text-xs text-greige-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Reading memory bank...
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat value={stats.documents} label="Documents" />
            <Stat value={stats.facts} label="Facts" />
            <Stat value={stats.observations} label="Observations" />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-greige-600 dark:text-greige-400">
            Every saved profile and visit becomes a document. Hindsight pulls facts out of it and connects them across
            visits into observations, which is what briefs and chart answers draw on.
          </p>
          <p className="mt-2 text-[11px] text-greige-500">
            {stats.last_write_at && (
              <span title={formatDateTime(stats.last_write_at)}>Last updated {timeAgo(stats.last_write_at).toLowerCase()}</span>
            )}
            {stats.pending_operations > 0 && (
              <span className="ml-1 text-amber-700 dark:text-amber-400">
                · still processing {stats.pending_operations} new {stats.pending_operations === 1 ? 'record' : 'records'}
              </span>
            )}
          </p>
        </>
      )}
    </div>
  )
}
