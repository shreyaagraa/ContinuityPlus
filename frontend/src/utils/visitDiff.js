// Visit comparison logic. Reports only documented differences — never clinical interpretation.

const STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'in', 'on', 'for', 'to', 'and', 'or', 'with', 'at', 'by', 'from',
  'this', 'that', 'is', 'are', 'was', 'be', 'not', 'yet', 'still', 'no', 'any', 'per',
  'pending', 'result', 'results', 'ordered', 'scheduled', 'received', 'submitted', 'issued',
  'confirmed', 'due', 'recheck', 'follow', 'up', 'followup', 'review', 'done', 'test', 'tests',
  'level', 'levels', 'panel', 'previously', 'target', 'predicted', 'visit', 'documented',
  'day', 'days', 'week', 'weeks', 'month', 'months',
])

const normalize = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()

// Numbers and doses ("500mg", "7.8") are dropped so "HbA1c ordered" pairs with "HbA1c 7.8%".
function keyTokens(s) {
  return new Set(
    normalize(s)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 1 && !/^\d/.test(t) && !STOPWORDS.has(t))
  )
}

function overlapScore(a, b) {
  const A = keyTokens(a)
  const B = keyTokens(b)
  if (!A.size || !B.size) return 0
  let common = 0
  A.forEach((t) => {
    if (B.has(t)) common += 1
  })
  return common / Math.min(A.size, B.size)
}

// The drug name is the first word, so "amlodipine 5mg" vs "amlodipine 10mg" is one changed
// medication, while "salbutamol inhaler" vs "budesonide inhaler" stay separate.
function drugName(s) {
  return normalize(s).match(/[a-z][a-z0-9-]*/)?.[0] || ''
}

function medicationScore(a, b) {
  const nameA = drugName(a)
  return nameA && nameA === drugName(b) ? 1 : 0
}

const STATUS_ORDER = { changed: 0, added: 1, removed: 2, unchanged: 3 }

function diffList(earlier = [], later = [], score) {
  const usedA = new Set()
  const usedB = new Set()
  const rows = []

  later.forEach((item, j) => {
    const i = earlier.findIndex((e, k) => !usedA.has(k) && normalize(e) === normalize(item))
    if (i !== -1) {
      usedA.add(i)
      usedB.add(j)
      rows.push({ status: 'unchanged', before: earlier[i], after: item, order: j })
    }
  })

  const candidates = []
  earlier.forEach((e, i) => {
    if (usedA.has(i)) return
    later.forEach((item, j) => {
      if (usedB.has(j)) return
      const s = score(e, item)
      if (s >= 0.5) candidates.push({ i, j, s })
    })
  })
  candidates.sort((x, y) => y.s - x.s)
  candidates.forEach(({ i, j }) => {
    if (usedA.has(i) || usedB.has(j)) return
    usedA.add(i)
    usedB.add(j)
    rows.push({ status: 'changed', before: earlier[i], after: later[j], order: j })
  })

  later.forEach((item, j) => {
    if (!usedB.has(j)) rows.push({ status: 'added', before: null, after: item, order: j })
  })
  earlier.forEach((e, i) => {
    if (!usedA.has(i)) rows.push({ status: 'removed', before: e, after: null, order: later.length + i })
  })

  rows.sort((x, y) => STATUS_ORDER[x.status] - STATUS_ORDER[y.status] || x.order - y.order)
  return rows
}

function countStatuses(rows) {
  return rows.reduce(
    (acc, r) => ({ ...acc, [r.status]: acc[r.status] + 1 }),
    { changed: 0, added: 0, removed: 0, unchanged: 0 }
  )
}

// ── Word-level text diff ──

function wordDiff(a, b) {
  const A = a.split(/\s+/).filter(Boolean)
  const B = b.split(/\s+/).filter(Boolean)
  const key = (w) => w.toLowerCase().replace(/[.,;:!?()]+$/g, '').replace(/^[(]+/, '')
  const n = A.length
  const m = B.length
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = key(A[i]) === key(B[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const before = []
  const after = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (key(A[i]) === key(B[j])) {
      before.push({ text: A[i], changed: false })
      after.push({ text: B[j], changed: false })
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      before.push({ text: A[i], changed: true })
      i += 1
    } else {
      after.push({ text: B[j], changed: true })
      j += 1
    }
  }
  while (i < n) before.push({ text: A[i++], changed: true })
  while (j < m) after.push({ text: B[j++], changed: true })
  return { before, after, similarity: dp[0][0] / Math.max(n, m, 1) }
}

export function compareText(a, b) {
  const A = String(a || '').trim()
  const B = String(b || '').trim()
  if (!A && !B) return { status: 'empty', before: '', after: '' }
  if (!A) return { status: 'added', before: '', after: B }
  if (!B) return { status: 'removed', before: A, after: '' }
  if (normalize(A) === normalize(B)) return { status: 'unchanged', before: A, after: B }
  const diff = wordDiff(A, B)
  // Below this, the note was rewritten rather than edited; word highlights would just be noise.
  const highlight = diff.similarity >= 0.4
  return {
    status: 'changed',
    before: A,
    after: B,
    beforeTokens: highlight ? diff.before : null,
    afterTokens: highlight ? diff.after : null,
  }
}

// ── Measurements extracted from documented observations and labs ──

const NUM = '(\\d+(?:\\.\\d+)?)'

const MEASURES = [
  { key: 'bp', label: 'Blood pressure', re: /\bBP\s*:?\s*(\d{2,3})\s*\/\s*(\d{2,3})\s*(mmHg)?/i, dual: true },
  { key: 'hr', label: 'Heart rate', re: new RegExp(`\\b(?:HR|heart rate|pulse)\\s*:?\\s*${NUM}\\s*(bpm)?`, 'i') },
  { key: 'rr', label: 'Respiratory rate', re: new RegExp(`\\b(?:RR|respiratory rate)\\s*:?\\s*${NUM}\\s*(\\/min)?`, 'i') },
  { key: 'temp', label: 'Temperature', re: new RegExp(`\\b(?:temp|temperature)\\s*:?\\s*${NUM}\\s*(°?\\s*[CF])?\\b`, 'i') },
  { key: 'spo2', label: 'SpO₂', re: new RegExp(`\\bSpO2\\s*:?\\s*${NUM}\\s*(%)?`, 'i') },
  { key: 'weight', label: 'Weight', re: new RegExp(`\\bweight\\s*:?\\s*${NUM}\\s*(kg|lbs?)?`, 'i') },
  { key: 'glucose', label: 'Fasting glucose', re: new RegExp(`\\bfasting glucose\\s*:?\\s*${NUM}\\s*(mg\\/dL|mmol\\/L)?`, 'i') },
  { key: 'hba1c', label: 'HbA1c', re: new RegExp(`\\bHbA1c\\s*:?\\s*${NUM}\\s*(%)?`, 'i') },
  { key: 'tsh', label: 'TSH', re: new RegExp(`\\bTSH\\s*:?\\s*${NUM}\\s*(mIU\\/L)?`, 'i') },
  { key: 'ldl', label: 'LDL', re: new RegExp(`\\bLDL\\s*:?\\s*${NUM}\\s*(mg\\/dL|mmol\\/L)?`, 'i') },
  { key: 'hdl', label: 'HDL', re: new RegExp(`\\bHDL\\s*:?\\s*${NUM}\\s*(mg\\/dL|mmol\\/L)?`, 'i') },
  { key: 'tg', label: 'Triglycerides', re: new RegExp(`\\b(?:TG|triglycerides)\\s*:?\\s*${NUM}\\s*(mg\\/dL|mmol\\/L)?`, 'i') },
  { key: 'creatinine', label: 'Serum creatinine', re: new RegExp(`\\bcreatinine\\s*:?\\s*${NUM}\\s*(mg\\/dL|µmol\\/L|umol\\/L)?`, 'i') },
  { key: 'peakflow', label: 'Peak flow', re: new RegExp(`\\bpeak flow\\s*:?\\s*${NUM}\\s*(L\\/min)?`, 'i') },
]

function extractMeasurements(visit) {
  const source = [visit.objective_notes, ...(visit.labs_or_tests || [])].filter(Boolean).join(' ; ')
  const found = {}
  MEASURES.forEach(({ key, re, dual }) => {
    const m = source.match(re)
    if (!m) return
    found[key] = dual
      ? { values: [Number(m[1]), Number(m[2])], display: `${m[1]}/${m[2]}`, unit: m[3] || '' }
      : { values: [Number(m[1])], display: m[1], unit: (m[2] || '').replace(/\s+/g, '') }
  })
  return found
}

const fmtDelta = (d) => {
  const rounded = Math.round(d * 10) / 10
  if (rounded === 0) return '0'
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)}`
}

function compareMeasurements(earlier, later) {
  const A = extractMeasurements(earlier)
  const B = extractMeasurements(later)
  return MEASURES.filter(({ key }) => A[key] || B[key]).map(({ key, label, dual }) => {
    const a = A[key]
    const b = B[key]
    const unit = b?.unit || a?.unit || ''
    const base = { key, label, unit, before: a?.display ?? null, after: b?.display ?? null }
    if (!a) return { ...base, status: 'added' }
    if (!b) return { ...base, status: 'removed' }
    if (a.unit && b.unit && a.unit.toLowerCase() !== b.unit.toLowerCase()) {
      return { ...base, status: 'changed', direction: null, delta: 'Units differ' }
    }
    const deltas = a.values.map((v, i) => b.values[i] - v)
    if (deltas.every((d) => d === 0)) return { ...base, status: 'unchanged', direction: 0, delta: 'No change' }
    const primary = deltas[0] !== 0 ? deltas[0] : deltas[1]
    return {
      ...base,
      status: 'changed',
      direction: Math.sign(primary),
      delta: dual ? deltas.map(fmtDelta).join(' / ') : fmtDelta(deltas[0]),
    }
  })
}

// ── Dates ──

export function visitDate(visit) {
  const raw = visit.visit_date
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(raw || visit.recorded_at)
}

export function formatVisitDate(visit) {
  return visitDate(visit).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function sortVisits(visits) {
  return [...visits]
    .map((v, i) => ({ v, i }))
    .sort((x, y) => visitDate(x.v) - visitDate(y.v) || x.i - y.i)
    .map(({ v }) => v)
}

// ── Full comparison ──

export function compareVisits(earlier, later) {
  const medications = diffList(earlier.medications_reviewed, later.medications_reviewed, medicationScore)
  const allergies = diffList(earlier.allergies_reviewed, later.allergies_reviewed, () => 0)
  const labs = diffList(earlier.labs_or_tests, later.labs_or_tests, overlapScore)
  const pending = diffList(earlier.missing_information, later.missing_information, overlapScore)
  const measurements = compareMeasurements(earlier, later)

  const text = {
    chief_complaint: compareText(earlier.chief_complaint, later.chief_complaint),
    visit_type: compareText(earlier.visit_type, later.visit_type),
    subjective_notes: compareText(earlier.subjective_notes, later.subjective_notes),
    objective_notes: compareText(earlier.objective_notes, later.objective_notes),
    documented_plan: compareText(earlier.documented_plan, later.documented_plan),
  }

  const counts = {
    medications: countStatuses(medications),
    allergies: countStatuses(allergies),
    labs: countStatuses(labs),
    pending: countStatuses(pending),
    measurements: countStatuses(measurements),
  }

  // A reworded pending item is the same outstanding item carried over, not a new difference.
  const listDiffs =
    ['medications', 'allergies', 'labs', 'measurements'].reduce(
      (sum, k) => sum + counts[k].changed + counts[k].added + counts[k].removed,
      0
    ) +
    counts.pending.added +
    counts.pending.removed
  const textDiffs = ['subjective_notes', 'objective_notes', 'documented_plan'].filter(
    (k) => text[k].status !== 'unchanged' && text[k].status !== 'empty'
  ).length

  const days = Math.round((visitDate(later) - visitDate(earlier)) / 86400000)

  return {
    medications,
    allergies,
    labs,
    pending,
    measurements,
    text,
    counts,
    totalDifferences: listDiffs + textDiffs,
    days,
  }
}
