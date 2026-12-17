import { Link, useLocation, useParams } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'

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

  if (path === '/') return null

  const segments = []
  segments.push({ label: 'Dashboard', to: '/', icon: Home })

  const comparePatient = new URLSearchParams(location.search).get('patientId')

  if (path === '/visits/compare' && comparePatient) {
    segments.push({ label: 'Patient Directory', to: '/patients' })
    segments.push({ label: `Patient ${comparePatient}`, to: `/patients/${encodeURIComponent(comparePatient)}` })
    segments.push({ label: 'Compare Visits', to: path })
  } else if (path.startsWith('/patients') && params.patientId) {
    segments.push({ label: 'Patient Directory', to: '/patients' })
    segments.push({ label: `Patient ${params.patientId}`, to: path })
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
