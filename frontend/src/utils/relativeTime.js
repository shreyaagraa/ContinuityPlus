const DAY_MS = 86400000

// 'auto' only for days so we get "Yesterday"/"Today"; other units stay numeric ("1 month ago", not "last month").
const dayFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const unitFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'always' })

// Date-only strings ("2026-12-10") are parsed as local dates; new Date() would read them as UTC midnight.
export function parseDate(value) {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

export function timeAgo(value, now = new Date()) {
  const date = parseDate(value)
  if (!date) return ''

  const days = Math.round((startOfDay(date) - startOfDay(now)) / DAY_MS)
  const abs = Math.abs(days)
  const sign = days < 0 ? -1 : 1
  const count = (size) => sign * Math.max(1, Math.trunc(abs / size))

  let text
  if (abs < 7) text = dayFormatter.format(days, 'day')
  else if (abs < 31) text = unitFormatter.format(count(7), 'week')
  else if (abs < 365) text = unitFormatter.format(count(30.44), 'month')
  else text = unitFormatter.format(count(365.25), 'year')

  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatDate(value) {
  const date = parseDate(value)
  if (!date) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// "17 Dec 2026, 3:04 pm" — the one date-time format used across the app.
export function formatDateTime(value, { seconds = false } = {}) {
  const date = parseDate(value)
  if (!date) return ''
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...(seconds ? { second: '2-digit' } : {}),
    hour12: true,
  })
}

export function isoDate(value) {
  const date = parseDate(value)
  if (!date) return undefined
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Whole years between a date of birth and today; null when the date is missing or unreadable.
export function ageFrom(dob, now = new Date()) {
  const d = parseDate(dob)
  if (!d) return null
  let age = now.getFullYear() - d.getFullYear()
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age -= 1
  return age
}
