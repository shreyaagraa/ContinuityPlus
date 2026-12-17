import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'
import { getPatient } from '../services/patientService'
import { patientLabel } from '../utils/patientLabel'

// Names never change (full_name is immutable), so one lookup per patient is enough.
const nameCache = new Map()

function usePatientName(patientId) {
  const [name, setName] = useState(() => nameCache.get(patientId) || '')

  useEffect(() => {
    if (!patientId) return undefined
    if (nameCache.has(patientId)) {
      setName(nameCache.get(patientId))
      return undefined
    }
    let cancelled = false
    setName('')
    getPatient(patientId)
      .then((p) => {
        if (!p?.full_name) return
        nameCache.set(patientId, p.full_name)
        if (!cancelled) setName(p.full_name)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [patientId])

  return name
}

const ROUTE_LABELS = {
  '/': 'Dashboard',
  '/patients': 'Patient Directory',
  '/visits/new': 'Record Visit',
  '/briefs': 'Pre-Visit Brief',
  '/chat': 'Ask the Chart',
  '/follow-ups': 'Follow-ups',
  '/activity-log': 'Activity Log',
  '/visits/compare': 'Compare Visits',
}

export default function Breadcrumbs() {
  const location = useLocation()
  const params = useParams()
  const path = location.pathname

  const comparePatient = new URLSearchParams(location.search).get('patientId')
  const crumbPatientId =
    path === '/visits/compare' ? comparePatient : path.startsWith('/patients') ? params.patientId : null
  const crumbName = usePatientName(crumbPatientId)

  if (path === '/') return null

  const segments = []
  segments.push({ label: 'Dashboard', to: '/', icon: Home })

  if (path === '/visits/compare' && comparePatient) {
    segments.push({ label: 'Patient Directory', to: '/patients' })
    segments.push({ label: patientLabel(comparePatient, crumbName), to: `/patients/${encodeURIComponent(comparePatient)}` })
    segments.push({ label: 'Compare Visits', to: path })
  } else if (path.startsWith('/patients') && params.patientId) {
    segments.push({ label: 'Patient Directory', to: '/patients' })
    segments.push({ label: patientLabel(params.patientId, crumbName), to: path })
  } else if (ROUTE_LABELS[path]) {
    segments.push({ label: ROUTE_LABELS[path], to: path })
  }

  return (
    <nav className="mb-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400" aria-label="Breadcrumb">
      {segments.map((seg, i) => {
        const isLast = i === segments.length - 1
        const Icon = seg.icon
        return (
          <span key={seg.to} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3 w-3 text-slate-400 dark:text-slate-600" />}
            {isLast ? (
              <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                {Icon && <Icon className="h-3 w-3" />}
                {seg.label}
              </span>
            ) : (
              <Link
                to={seg.to}
                className="flex items-center gap-1 transition hover:text-teal-700 dark:hover:text-teal-400"
              >
                {Icon && <Icon className="h-3 w-3" />}
                {seg.label}
              </Link>
            )}
          </span>
        )
      })}
    </nav>
  )
}
