import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Search, Stethoscope, UserPlus, X } from 'lucide-react'
import { extractApiError } from '../services/api'
import { createDoctor, getDoctors } from '../services/doctorService'
import { DATA_CHANGED_EVENT } from '../services/demoService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { formatDate, isoDate, timeAgo } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientAvatar from '../components/PatientAvatar'
import SafetyNotice from '../components/SafetyNotice'
import { SPECIALTIES } from '../data/specialties'

const INITIAL_FORM = {
  doctor_id: '',
  full_name: '',
  specialty: '',
  department: '',
  qualifications: '',
  registration_number: '',
  phone: '',
  email: '',
  notes: '',
  is_synthetic: true,
}

const inputClass =
  'w-full rounded-lg border border-greige-300 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white'
const labelClass = 'mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300'

// Suggest the next free D### so new IDs follow the demo pattern.
function nextDoctorId(doctors) {
  const numbers = doctors
    .map((d) => /^D(\d+)$/i.exec(d.doctor_id)?.[1])
    .filter(Boolean)
    .map(Number)
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1
  return `D${String(next).padStart(3, '0')}`
}

export default function DoctorDirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const qParam = searchParams.get('q') || ''
  const [searchQuery, setSearchQuery] = useState(qParam)
  const [syncedQ, setSyncedQ] = useState(qParam)
  const [showForm, setShowForm] = useState(searchParams.get('register') === '1')
  const [form, setForm] = useState(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const searchInputRef = useRef(null)
  const navigate = useNavigate()
  const { addLog } = useActivityLog()

  // A new ?q= (e.g. from global search) replaces whatever was typed.
  if (qParam !== syncedQ) {
    setSyncedQ(qParam)
    setSearchQuery(qParam)
  }

  const fetchDoctors = useCallback(async () => {
    try {
      const data = await getDoctors()
      const list = data?.doctors || []
      setDoctors(list)
      // Pre-fill the next free ID, including when the form is opened from a ?register=1 link.
      setForm((f) => (f.doctor_id ? f : { ...f, doctor_id: nextDoctorId(list) }))
      setError('')
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadDoctors = () => {
    setLoading(true)
    setError('')
    fetchDoctors()
  }

  useEffect(() => {
    fetchDoctors()
    window.addEventListener(DATA_CHANGED_EVENT, fetchDoctors)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, fetchDoctors)
  }, [fetchDoctors])

  const filtered = useMemo(() => {
    const words = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return doctors
    return doctors.filter((d) => {
      const haystack = [d.doctor_id, d.full_name, d.specialty, d.department, d.qualifications, d.registration_number]
        .join(' ')
        .toLowerCase()
      return words.every((w) => haystack.includes(w))
    })
  }, [doctors, searchQuery])

  const toggleForm = () => {
    const next = !showForm
    setShowForm(next)
    setSubmitError('')
    if (next) setForm((f) => (f.doctor_id ? f : { ...f, doctor_id: nextDoctorId(doctors) }))
    if (!next && searchParams.get('register')) setSearchParams({})
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    setSubmitting(true)
    try {
      const payload = Object.fromEntries(
        Object.entries(form).map(([key, value]) => [key, typeof value === 'string' ? value.trim() || null : value])
      )
      const res = await createDoctor(payload)
      const doctor = res.doctor
      addLog(`Doctor ${doctor.full_name} (${doctor.doctor_id}) registered`, 'doctor_created', {
        action: 'Register Doctor',
        doctorId: doctor.doctor_id,
        name: doctor.full_name,
        specialty: doctor.specialty,
        department: doctor.department || 'Not documented',
      })
      setForm({ ...INITIAL_FORM, doctor_id: nextDoctorId([...doctors, doctor]) })
      setShowForm(false)
      navigate(`/doctors/${encodeURIComponent(doctor.doctor_id)}`)
    } catch (err) {
      setSubmitError(extractApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">Doctors</h1>
          <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
            Synthetic clinicians, the patients they have seen, and the visits they attended.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleForm}
          className="inline-flex items-center gap-2 rounded-lg bg-olive-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500"
        >
          {showForm ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          {showForm ? 'Close Registration' : 'Register Doctor'}
        </button>
      </div>

      <BackendErrorBanner message={error} onRetry={loadDoctors} retrying={loading} />

      {showForm && (
        <div className="rounded-xl border border-greige-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-ink-900">
          <div className="border-b border-greige-100 pb-4 dark:border-white/10">
            <h2 className="text-base font-semibold text-greige-900 dark:text-white">New Synthetic Doctor Profile</h2>
            <p className="mt-0.5 text-xs text-greige-500 dark:text-greige-400">
              The ID and name can&rsquo;t be changed later, because saved visits record who attended them.
            </p>
          </div>

          {submitError && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {submitError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="doctor-id" className={labelClass}>Doctor ID *</label>
              <input id="doctor-id" type="text" required placeholder="e.g. D006" className={inputClass} {...field('doctor_id')} />
            </div>
            <div>
              <label htmlFor="doctor-name" className={labelClass}>Full Name *</label>
              <input id="doctor-name" type="text" required placeholder="e.g. Dr. Kavya Rao" className={inputClass} {...field('full_name')} />
            </div>
            <div>
              <label htmlFor="doctor-specialty" className={labelClass}>Specialty *</label>
              <input
                id="doctor-specialty"
                type="text"
                required
                list="doctor-specialties"
                placeholder="Choose or type, e.g. Cardiology"
                className={inputClass}
                {...field('specialty')}
              />
              <datalist id="doctor-specialties">
                {SPECIALTIES.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="doctor-department" className={labelClass}>Department / Clinic</label>
              <input id="doctor-department" type="text" placeholder="e.g. Cardiology OPD" className={inputClass} {...field('department')} />
            </div>
            <div>
              <label htmlFor="doctor-qualifications" className={labelClass}>Qualifications</label>
              <input id="doctor-qualifications" type="text" placeholder="e.g. MBBS, MD" className={inputClass} {...field('qualifications')} />
            </div>
            <div>
              <label htmlFor="doctor-registration" className={labelClass}>Registration Number</label>
              <input id="doctor-registration" type="text" placeholder="e.g. SYN-REG-10001" className={inputClass} {...field('registration_number')} />
            </div>
            <div>
              <label htmlFor="doctor-phone" className={labelClass}>Phone</label>
              <input id="doctor-phone" type="tel" placeholder="e.g. +91 90000 01006" className={inputClass} {...field('phone')} />
            </div>
            <div>
              <label htmlFor="doctor-email" className={labelClass}>Email</label>
              <input id="doctor-email" type="email" placeholder="e.g. name@clinic.example" className={inputClass} {...field('email')} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="doctor-notes" className={labelClass}>Notes</label>
              <textarea id="doctor-notes" rows={2} placeholder="Clinic days, areas of interest..." className={inputClass} {...field('notes')} />
            </div>

            <div className="flex flex-col gap-3 border-t border-greige-100 pt-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-greige-700 dark:text-greige-300">
                <input
                  type="checkbox"
                  checked={form.is_synthetic}
                  onChange={(e) => setForm((f) => ({ ...f, is_synthetic: e.target.checked }))}
                  className="h-4 w-4 rounded border-greige-300 accent-olive-700"
                />
                I confirm this is a fictional doctor, not a real person.
              </label>
              <button
                type="submit"
                disabled={submitting || !form.is_synthetic}
                className="rounded-lg bg-olive-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-olive-800 disabled:opacity-50 dark:bg-olive-600 dark:hover:bg-olive-500"
              >
                {submitting ? 'Saving...' : 'Save Doctor Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="rounded-xl border border-greige-200 bg-white shadow-2xs dark:border-white/10 dark:bg-ink-900">
        <div className="flex flex-col gap-3 border-b border-greige-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-greige-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, specialty, department..."
              aria-label="Search doctors"
              className="w-full rounded-lg border border-greige-300 py-2 pr-9 pl-9 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  searchInputRef.current?.focus()
                }}
                className="absolute top-2 right-2 rounded p-0.5 text-greige-400 hover:text-greige-700 dark:hover:text-greige-200"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <span className="text-xs font-medium text-greige-500 dark:text-greige-400">
            Showing {filtered.length} of {doctors.length} doctors
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg bg-greige-100 dark:bg-white/5" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Stethoscope className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
            <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
              {doctors.length === 0 ? 'No doctors registered in this session' : 'No doctors match your search'}
            </p>
            <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
              {doctors.length === 0
                ? 'Click "Register Doctor", or load the demo data from Settings.'
                : 'Try a different name or specialty.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-greige-100 dark:divide-white/5">
            {filtered.map((doctor) => (
              <Link
                key={doctor.doctor_id}
                to={`/doctors/${encodeURIComponent(doctor.doctor_id)}`}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-greige-50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-white/5"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <PatientAvatar patientId={doctor.doctor_id} name={doctor.full_name} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md bg-olive-50 px-2.5 py-0.5 text-xs font-bold text-olive-800 ring-1 ring-olive-200/70 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30">
                        {doctor.doctor_id}
                      </span>
                      <span className="text-sm font-semibold text-greige-900 dark:text-white">{doctor.full_name}</span>
                    </div>
                    <p className="mt-1 text-xs text-greige-600 dark:text-greige-400">
                      {doctor.specialty}
                      {doctor.department && <span className="text-greige-500"> &middot; {doctor.department}</span>}
                      {doctor.qualifications && <span className="text-greige-500"> &middot; {doctor.qualifications}</span>}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-greige-500 dark:text-greige-400">
                      <span>
                        <strong className="font-semibold text-greige-800 dark:text-greige-200">{doctor.patient_count}</strong>{' '}
                        {doctor.patient_count === 1 ? 'patient' : 'patients'}
                        {doctor.attending_count > 0 && ` (attending for ${doctor.attending_count})`}
                      </span>
                      <span>
                        <strong className="font-semibold text-greige-800 dark:text-greige-200">{doctor.visit_count}</strong>{' '}
                        {doctor.visit_count === 1 ? 'visit' : 'visits'}
                      </span>
                      {doctor.open_follow_ups > 0 && (
                        <span className="font-medium text-amber-700 dark:text-amber-300">
                          {doctor.open_follow_ups} open {doctor.open_follow_ups === 1 ? 'item' : 'items'}
                        </span>
                      )}
                      <span>
                        {doctor.last_visit_date ? (
                          <>
                            Last visit{' '}
                            <time
                              dateTime={isoDate(doctor.last_visit_date)}
                              title={formatDate(doctor.last_visit_date)}
                              className="cursor-help"
                            >
                              {timeAgo(doctor.last_visit_date).toLowerCase()}
                            </time>
                          </>
                        ) : (
                          'No visits yet'
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-olive-700 dark:text-olive-400">
                  Open Profile
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <SafetyNotice />
    </div>
  )
}
