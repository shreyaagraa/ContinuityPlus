import { useMemo, useState } from 'react'
import { BrainCircuit, ChevronDown, FileText, Layers } from 'lucide-react'
import { formatDate } from '../utils/relativeTime'

// Hindsight appends "| When: … | Involving: …" to facts and quotes "(YYYY-MM-DD hh:mm: …)" sources inside
// observations; both are for the model, and the dates are shown separately here.
function displayText(text) {
  return String(text || '')
    .split(' | ')[0]
    .replace(/\s*\(\d{4}-\d{2}-\d{2} \d{2}:\d{2}: [^)]*\)/g, '')
    .trim()
}

function groupFacts(memories) {
  const groups = new Map()
  for (const m of memories) {
    if (m.kind !== 'fact') continue
    const key = m.source === 'profile' ? 'profile' : m.visit_id ? `visit:${m.visit_id}` : 'other'
    if (!groups.has(key)) groups.set(key, { key, source: m.source, visitId: m.visit_id, date: null, items: [] })
    const g = groups.get(key)
    if (!g.date && m.occurred_on) g.date = m.occurred_on
    g.items.push(m)
  }
  const order = (g) => (g.source === 'profile' ? '0' : g.source === 'visit' ? `1${g.date || '9'}` : '2')
  return [...groups.values()].sort((a, b) => order(a).localeCompare(order(b)))
}

function groupTitle(g) {
  if (g.source === 'profile') return 'Baseline profile'
  if (g.source === 'visit') return `Visit · ${g.date ? formatDate(g.date) : g.visitId}`
  return 'Other records'
}

export default function MemoryTrace({ memories = [], variant = 'card', defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const facts = useMemo(() => groupFacts(memories), [memories])
  const observations = memories.filter((m) => m.kind === 'observation')
  const factCount = memories.length - observations.length

  if (memories.length === 0) return null

  const summary = [
    factCount ? `${factCount} ${factCount === 1 ? 'fact' : 'facts'} from ${facts.length} ${facts.length === 1 ? 'document' : 'documents'}` : null,
    observations.length ? `${observations.length} ${observations.length === 1 ? 'observation' : 'observations'}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const isCard = variant === 'card'

  return (
    <section
      className={
        isCard
          ? 'rounded-xl border border-greige-200 bg-white shadow-2xs print:hidden dark:border-white/10 dark:bg-ink-900'
          : 'mt-3 border-t border-greige-200 pt-2.5 print:hidden dark:border-white/10'
      }
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`flex w-full items-center gap-3 text-left ${isCard ? 'px-5 py-4' : 'py-0.5'}`}
      >
        <span
          className={`flex shrink-0 items-center justify-center rounded-lg bg-olive-50 text-olive-700 ring-1 ring-olive-200 dark:bg-olive-400/10 dark:text-olive-300 dark:ring-olive-400/20 ${
            isCard ? 'h-9 w-9' : 'h-6 w-6'
          }`}
        >
          <BrainCircuit className={isCard ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold text-greige-900 dark:text-white ${isCard ? 'text-sm' : 'text-xs'}`}>
            {isCard ? 'Memory trace' : open ? 'Hide the memories behind this answer' : 'Show the memories behind this answer'}
            <span className="font-normal text-greige-500 dark:text-greige-400">
              {' '}
              · {memories.length} recalled from Hindsight
            </span>
          </span>
          {isCard && <span className="mt-0.5 block text-xs text-greige-500 dark:text-greige-400">{summary}</span>}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-greige-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className={isCard ? 'border-t border-greige-100 px-5 pb-5 pt-4 dark:border-white/10' : 'pt-3'}>
          <p className="text-xs leading-relaxed text-greige-600 dark:text-greige-400">
            These are the exact memories Hindsight returned for this patient. The model was given these and nothing
            else, so anything not listed here was treated as not documented.
            {!isCard && summary ? ` ${summary}.` : ''}
          </p>

          {facts.length > 0 && (
            <div className="mt-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-greige-700 dark:text-greige-300">
                <FileText className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
                Facts, by the document they came from
              </h4>
              <div className="mt-2 grid gap-3 lg:grid-cols-2">
                {facts.map((g) => (
                  <div key={g.key} className="rounded-lg border border-greige-200 dark:border-white/10">
                    <div className="flex items-center justify-between border-b border-greige-100 bg-greige-50 px-3 py-1.5 text-xs dark:border-white/10 dark:bg-white/5">
                      <span className="font-semibold text-greige-800 dark:text-greige-200">{groupTitle(g)}</span>
                      <span className="text-greige-500 dark:text-greige-400">
                        {g.items.length} {g.items.length === 1 ? 'fact' : 'facts'}
                      </span>
                    </div>
                    <ul className="divide-y divide-greige-100 dark:divide-white/5">
                      {g.items.map((m, i) => (
                        <li key={i} className="px-3 py-1.5 text-xs leading-relaxed text-greige-800 dark:text-greige-200">
                          {displayText(m.text)}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {observations.length > 0 && (
            <div className="mt-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-greige-700 dark:text-greige-300">
                <Layers className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
                Observations Hindsight built by connecting facts across visits
              </h4>
              <ul className="mt-2 space-y-1.5">
                {observations.map((m, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 rounded-lg bg-olive-50/60 px-3 py-2 text-xs leading-relaxed text-greige-800 dark:bg-olive-400/5 dark:text-greige-200"
                  >
                    <span className="flex-1">{displayText(m.text)}</span>
                    {m.supporting_facts > 1 && (
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-olive-800 ring-1 ring-olive-200 dark:bg-ink-900 dark:text-olive-300 dark:ring-olive-400/30">
                        from {m.supporting_facts} facts
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
