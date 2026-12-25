import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'
import { getPatient } from '../services/patientService'
import { getDoctor } from '../services/doctorService'
import { patientLabel } from '../utils/patientLabel'

// Names never change (patient and doctor names are immutable), so one lookup per record is enough.
const nameCache = new Map()

const fetchName = {
  patient: (id) => getPatient(id).then((p) => p?.full_name),
  doctor: (id) => getDoctor(id).then((d) => d?.doctor?.full_name),
}

function useRecordName(kind, id) {
  const key = id ? `${kind}:${id}` : ''
  const [name, setName] = useState(() => nameCache.get(key) || '')

  useEffect(() => {
    if (!id) return undefined
    if (nameCache.has(key)) {
      setName(nameCache.get(key))
      return undefined
    }
    let cancelled = false
    setName('')
    fetchName[kind](id)
      .then((fullName) => {
        if (!fullName) return
        nameCache.set(key, fullName)
        if (!cancelled) setName(fullName)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [kind, id, key])

  return name
}

const ROUTE_LABELS = {
  '/dashboard': 'Dashboard',
  '/patients': 'Patient Directory',
  '/doctors': 'Doctors',
  '/visits/new': 'Record Visit',
  '/briefs': 'Pre-Visit Brief',
  '/chat': 'Ask the Chart',
  '/follow-ups': 'Follow-ups',
  '/activity-log': 'Activity Log',
  '/visits/compare': 'Compare Visits',
  '/prescriptions/new': 'Write Prescription',
}

const PATIENT_SCOPED_ROUTES = ['/visits/compare', '/prescriptions/new']

export default function Breadcrumbs() {
  const location = useLocation()
  const params = useParams()
  const path = location.pathname

  const queryPatient = new URLSearchParams(location.search).get('patientId')
  const isPatientScoped = PATIENT_SCOPED_ROUTES.includes(path)
  const crumbPatientId = isPatientScoped ? queryPatient : path.startsWith('/patients') ? params.patientId : null
  const crumbName = useRecordName('patient', crumbPatientId)
  const crumbDoctorId = path.startsWith('/doctors/') ? params.doctorId : null
  const doctorName = useRecordName('doctor', crumbDoctorId)

  if (path === '/dashboard') return null

  const segments = []
  segments.push({ label: 'Dashboard', to: '/dashboard', icon: Home })

  if (isPatientScoped && queryPatient) {
    segments.push({ label: 'Patient Directory', to: '/patients' })
    segments.push({ label: patientLabel(queryPatient, crumbName), to: `/patients/${encodeURIComponent(queryPatient)}` })
    segments.push({ label: ROUTE_LABELS[path], to: path })
  } else if (path.startsWith('/patients') && params.patientId) {
    segments.push({ label: 'Patient Directory', to: '/patients' })
    segments.push({ label: patientLabel(params.patientId, crumbName), to: path })
  } else if (crumbDoctorId) {
    segments.push({ label: 'Doctors', to: '/doctors' })
    segments.push({ label: doctorName || crumbDoctorId, to: path })
  } else if (ROUTE_LABELS[path]) {
    segments.push({ label: ROUTE_LABELS[path], to: path })
  }

  return (
    <nav className="mb-4 flex items-center gap-1.5 text-xs text-greige-500 dark:text-greige-400" aria-label="Breadcrumb">
      {segments.map((seg, i) => {
        const isLast = i === segments.length - 1
        const Icon = seg.icon
        return (
          <span key={seg.to} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3 w-3 text-greige-400 dark:text-greige-600" />}
            {isLast ? (
              <span className="flex items-center gap-1 font-medium text-greige-700 dark:text-greige-200">
                {Icon && <Icon className="h-3 w-3" />}
                {seg.label}
              </span>
            ) : (
              <Link
                to={seg.to}
                className="flex items-center gap-1 transition hover:text-olive-700 dark:hover:text-olive-400"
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
