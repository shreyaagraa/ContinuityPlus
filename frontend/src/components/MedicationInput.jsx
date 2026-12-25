import { useId, useMemo, useRef, useState } from 'react'
import { Pill, Plus, X } from 'lucide-react'
import { MEDICINE_OPTIONS } from '../data/medicines'

const MAX_RESULTS = 8

function splitList(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function search(query, exclude) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const tokens = q.split(/\s+/)
  const taken = new Set(exclude.map((s) => s.toLowerCase()))
  const scored = []
  for (const opt of MEDICINE_OPTIONS) {
    if (taken.has(opt.label.toLowerCase())) continue
    const label = opt.label.toLowerCase()
    const haystack = `${label} ${opt.group.toLowerCase()}`
    if (!tokens.every((t) => haystack.includes(t))) continue
    const score = label.startsWith(q) ? 0 : opt.name.toLowerCase().startsWith(tokens[0]) ? 1 : 2
    scored.push({ opt, score })
  }
  scored.sort((a, b) => a.score - b.score)
  return scored.slice(0, MAX_RESULTS).map((s) => s.opt)
}

// Value and onChange use the same comma-separated string the forms already send, so the API is unchanged.
export default function MedicationInput({ id, value, onChange, placeholder = 'Search medicines…' }) {
  const listId = useId()
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const items = useMemo(() => splitList(value), [value])
  const results = useMemo(() => search(query, items), [query, items])

  const typed = query.trim()
  const exactMatch = results.some((r) => r.label.toLowerCase() === typed.toLowerCase())
  const options = [
    ...results.map((r) => ({ kind: 'medicine', label: r.label, detail: `${r.form[0].toUpperCase()}${r.form.slice(1)} · ${r.group}` })),
    ...(typed && !exactMatch && !items.some((i) => i.toLowerCase() === typed.toLowerCase())
      ? [{ kind: 'custom', label: typed }]
      : []),
  ]
  const showList = open && options.length > 0

  const commit = (next) => onChange(next.join(', '))

  const add = (label) => {
    const clean = label.replace(/,/g, ' ').replace(/\s+/g, ' ').trim()
    if (!clean || items.some((i) => i.toLowerCase() === clean.toLowerCase())) {
      setQuery('')
      return
    }
    commit([...items, clean])
    setQuery('')
    setActive(0)
  }

  const remove = (index) => {
    commit(items.filter((_, i) => i !== index))
    inputRef.current?.focus()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault()
      setOpen(true)
      setActive((a) => (a + 1) % options.length)
    } else if (e.key === 'ArrowUp' && options.length) {
      e.preventDefault()
      setActive((a) => (a - 1 + options.length) % options.length)
    } else if (e.key === 'Enter') {
      if (!typed) return
      e.preventDefault()
      add(showList ? options[Math.min(active, options.length - 1)].label : typed)
    } else if (e.key === ',') {
      e.preventDefault()
      if (typed) add(typed)
    } else if (e.key === 'Backspace' && !query && items.length) {
      remove(items.length - 1)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex min-h-[38px] w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-2 py-1.5 transition focus-within:border-olive-600 focus-within:ring-2 focus-within:ring-olive-600/20 dark:border-white/10 dark:bg-white/5"
      >
        {items.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className="inline-flex items-center gap-1 rounded-md bg-olive-50 py-0.5 pl-2 pr-1 text-xs font-medium text-olive-900 ring-1 ring-olive-200 dark:bg-olive-400/15 dark:text-olive-100 dark:ring-olive-400/30"
          >
            {item}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                remove(i)
              }}
              aria-label={`Remove ${item}`}
              className="rounded p-0.5 text-olive-700 hover:bg-olive-100 hover:text-olive-900 dark:text-olive-300 dark:hover:bg-white/10"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${listId}-${active}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
            setActive(0)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            if (typed) add(typed)
            setOpen(false)
          }}
          onKeyDown={handleKeyDown}
          placeholder={items.length ? '' : placeholder}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-0.5 text-sm text-greige-900 placeholder:text-greige-400 focus:outline-none dark:text-white dark:placeholder:text-greige-500"
        />
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full min-w-[18rem] overflow-y-auto rounded-lg border border-greige-200 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-ink-900"
        >
          {options.map((opt, i) => (
            <li
              key={`${opt.kind}-${opt.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault()
                add(opt.label)
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm ${
                i === active ? 'bg-olive-50 dark:bg-olive-400/10' : ''
              }`}
            >
              {opt.kind === 'medicine' ? (
                <>
                  <Pill className="h-3.5 w-3.5 shrink-0 text-olive-700 dark:text-olive-400" />
                  <span className="font-medium text-greige-900 dark:text-greige-100">{opt.label}</span>
                  <span className="ml-auto truncate pl-3 text-xs text-greige-500 dark:text-greige-400">
                    {opt.detail}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5 shrink-0 text-greige-500" />
                  <span className="text-greige-700 dark:text-greige-300">
                    Add &ldquo;<span className="font-medium">{opt.label}</span>&rdquo; as typed
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
