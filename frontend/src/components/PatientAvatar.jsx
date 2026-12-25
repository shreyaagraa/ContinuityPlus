const PALETTE = [
  'bg-olive-100 text-olive-800 ring-olive-200 dark:bg-olive-400/15 dark:text-olive-200 dark:ring-olive-400/30',
  'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-400/30',
  'bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-400/15 dark:text-sky-200 dark:ring-sky-400/30',
  'bg-violet-100 text-violet-800 ring-violet-200 dark:bg-violet-400/15 dark:text-violet-200 dark:ring-violet-400/30',
  'bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400/30',
  'bg-indigo-100 text-indigo-800 ring-indigo-200 dark:bg-indigo-400/15 dark:text-indigo-200 dark:ring-indigo-400/30',
  'bg-rose-100 text-rose-800 ring-rose-200 dark:bg-rose-400/15 dark:text-rose-200 dark:ring-rose-400/30',
  'bg-greige-100 text-greige-800 ring-greige-200 dark:bg-greige-400/15 dark:text-greige-200 dark:ring-greige-400/30',
]

const SIZES = {
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
}

function initialsOf(name) {
  const words = String(name || '')
    .replace(/\(.*?\)/g, '')
    .replace(/^\s*dr\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return '?'
  const first = words[0][0]
  const last = words.length > 1 ? words[words.length - 1][0] : ''
  return (first + last).toUpperCase()
}

// Sequential IDs (P001, P002…) land on neighbouring palette slots, so they never share a colour.
function colorFor(key) {
  let hash = 0
  for (const ch of String(key || '')) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

export default function PatientAvatar({ patientId, name, size = 'md', className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold tracking-wide ring-1 print:hidden ${SIZES[size] || SIZES.md} ${colorFor(patientId || name)} ${className}`}
    >
      {initialsOf(name || patientId)}
    </span>
  )
}
