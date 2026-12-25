import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { createPatient, getNextPatientId, getPatients } from '../services/patientService'
import { getDoctors } from '../services/doctorService'
import { DATA_CHANGED_EVENT } from '../services/demoService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { patientLabel } from '../utils/patientLabel'
import { ageFrom } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientAvatar from '../components/PatientAvatar'
import MedicationInput from '../components/MedicationInput'
import SafetyNotice from '../components/SafetyNotice'

function parseCsvList(raw) {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

const INITIAL_FORM = {
  full_name: '',
  attending_doctor_id: '',
  date_of_birth: '',
  sex: '',
  phone: '',
  allergies: '',
  medications: '',
  conditions: '',
  notes: '',
  is_synthetic: true,
}

export default function PatientDirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const qParam = searchParams.get('q') || ''
  const [searchQuery, setSearchQuery] = useState(qParam)
  const [syncedQ, setSyncedQ] = useState(qParam)
  const [showForm, setShowForm] = useState(searchParams.get('register') === '1')

  const [form, setForm] = useState(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')
  const [registeredId, setRegisteredId] = useState('')
  // undefined while loading, null if it could not be fetched.
  const [nextId, setNextId] = useState(undefined)
  const [doctors, setDoctors] = useState([])
  const { addLog } = useActivityLog()
  const location = useLocation()
  const searchInputRef = useRef(null)
  const focusSearch = location.state?.focusSearch

  if (qParam !== syncedQ) {
    setSyncedQ(qParam)
    setSearchQuery(qParam)
  }

  useEffect(() => {
    if (focusSearch) searchInputRef.current?.focus()
  }, [focusSearch])

  const fetchPatients = useCallback(async () => {
    try {
      const data = await getPatients()
      setPatients(data?.patients || [])
      setError('')
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadPatients = () => {
    setLoading(true)
    setError('')
    fetchPatients()
  }

  useEffect(() => {
    fetchPatients()
    window.addEventListener(DATA_CHANGED_EVENT, fetchPatients)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, fetchPatients)
  }, [fetchPatients])

  // Callers reset nextId to undefined (loading) from their own event handlers first.
  const fetchNextId = useCallback(() => {
    getNextPatientId()
      .then((id) => setNextId(id || null))
      .catch(() => setNextId(null))
  }, [])

  // The ID preview and the doctor list are only needed while the form is open.
  useEffect(() => {
    if (!showForm) return
    fetchNextId()
    getDoctors()
      .then((data) => setDoctors(data?.doctors || []))
      .catch(() => setDoctors([]))
  }, [showForm, fetchNextId])

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return patients
    return patients.filter((p) => {
      const haystack = [
        p.patient_id,
        p.full_name,
        p.attending_doctor_name,
        ...(p.medications || []),
        ...(p.conditions || []),
        ...(p.allergies || []),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [patients, searchQuery])

  const handleToggleForm = () => {
    const next = !showForm
    setShowForm(next)
    setSubmitError('')
    setSubmitSuccess('')
    setRegisteredId('')
    if (next) setNextId(undefined)
    if (!next && searchParams.get('register')) {
      setSearchParams({})
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    setSubmitSuccess('')
    setRegisteredId('')
    setSubmitting(true)

    try {
      const doctor = doctors.find((d) => d.doctor_id === form.attending_doctor_id) || null
      const payload = {
        full_name: form.full_name.trim(),
        attending_doctor_id: doctor?.doctor_id || null,
        date_of_birth: form.date_of_birth.trim() || null,
        sex: form.sex.trim() || null,
        phone: form.phone.trim() || null,
        allergies: parseCsvList(form.allergies),
        medications: parseCsvList(form.medications),
        conditions: parseCsvList(form.conditions),
        notes: form.notes.trim() || null,
        is_synthetic: form.is_synthetic,
      }

      const res = await createPatient(payload)
      // The server assigns the ID; always use the one it returns.
      const patientId = res?.patient?.patient_id
      setRegisteredId(patientId || '')
      setSubmitSuccess(res?.message || 'Synthetic patient registered.')
      addLog(`Patient ${patientLabel(patientId, payload.full_name)} created`, 'patient_created', {
        action: 'Register Patient',
        patientId,
        name: payload.full_name,
        attendingDoctor: doctor ? `${doctor.full_name} (${doctor.doctor_id})` : 'Not assigned',
        phone: payload.phone || 'Not documented',
        conditions: payload.conditions.length > 0 ? payload.conditions.join(', ') : 'None',
        medications: payload.medications.length > 0 ? payload.medications.join(', ') : 'None',
        allergies: payload.allergies.length > 0 ? payload.allergies.join(', ') : 'None',
      })
      setForm(INITIAL_FORM)
      setNextId(undefined)
      fetchNextId()
      await loadPatients()
    } catch (err) {
      setSubmitError(extractApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">
            Patient Directory
          </h1>
          <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
            Search synthetic patients or register a new synthetic patient baseline profile.
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleForm}
          className="inline-flex items-center gap-2 rounded-lg bg-olive-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500"
        >
          {showForm ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          {showForm ? 'Close Registration' : 'Register Patient'}
        </button>
      </div>

      <BackendErrorBanner message={error} onRetry={loadPatients} retrying={loading} />

      {/* Registration Form */}
      {showForm && (
        <div className="rounded-xl border border-greige-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-ink-900">
          <div className="flex flex-col gap-3 border-b border-greige-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-white/10">
            <div>
              <h2 className="text-base font-semibold text-greige-900 dark:text-white">
                New Synthetic Patient Profile
              </h2>
              <p className="mt-0.5 text-xs text-greige-500 dark:text-greige-400">
                Each patient&rsquo;s history is stored separately and never mixed with another&rsquo;s.
              </p>
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="text-xs font-semibold text-greige-700 dark:text-greige-300">Patient ID</p>
              <p className="mt-0.5 flex items-center gap-2 sm:justify-end">
                <span className="rounded-md bg-olive-50 px-2.5 py-0.5 text-xs font-bold text-olive-800 ring-1 ring-olive-200/70 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30">
                  {nextId === undefined ? '…' : nextId || 'Next free ID'}
                </span>
                <span className="text-[11px] text-greige-500 dark:text-greige-400">Assigned automatically</span>
              </p>
            </div>
          </div>

          {submitError && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {submitError}
            </div>
          )}

          {submitSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>{submitSuccess}</span>
              {registeredId && (
                <Link
                  to={`/patients/${encodeURIComponent(registeredId)}`}
                  className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
                >
                  Open profile
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Full Name (Synthetic) *
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g. Ramesh Kumar (Synthetic)"
                className="w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>

            <div>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <label htmlFor="register-doctor" className="block text-xs font-semibold text-greige-700 dark:text-greige-300">
                  Attending Doctor
                </label>
                <Link
                  to="/doctors?register=1"
                  className="text-[11px] font-medium text-olive-700 hover:underline dark:text-olive-400"
                >
                  Register a doctor
                </Link>
              </div>
              <select
                id="register-doctor"
                value={form.attending_doctor_id}
                onChange={(e) => setForm({ ...form, attending_doctor_id: e.target.value })}
                className="w-full rounded-lg border border-greige-300 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              >
                <option value="">Not assigned</option>
                {doctors.map((d) => (
                  <option key={d.doctor_id} value={d.doctor_id}>
                    {d.full_name} · {d.specialty}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Date of Birth
              </label>
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                className="w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Documented Sex
              </label>
              <select
                value={form.sex}
                onChange={(e) => setForm({ ...form, sex: e.target.value })}
                className="w-full rounded-lg border border-greige-300 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              >
                <option value="">Not documented</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Phone
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="e.g. +91 98765 43210"
                className="w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>

                        <div>
              <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Documented Conditions (comma-separated)
              </label>
              <input
                type="text"
                value={form.conditions}
                onChange={(e) => setForm({ ...form, conditions: e.target.value })}
                placeholder="e.g. Type 2 diabetes"
                className="w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="register-medications" className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Documented Medications
              </label>
              <MedicationInput
                id="register-medications"
                value={form.medications}
                onChange={(medications) => setForm((f) => ({ ...f, medications }))}
                placeholder="Search medicines, e.g. metformin"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Documented Allergies (comma-separated)
              </label>
              <input
                type="text"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="e.g. penicillin"
                className="w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>


            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                Baseline Documentation Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Any baseline context documented at intake..."
                className="w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2 flex flex-col gap-3 border-t border-greige-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-greige-700 dark:text-greige-300">
                <input
                  type="checkbox"
                  checked={form.is_synthetic}
                  onChange={(e) => setForm({ ...form, is_synthetic: e.target.checked })}
                  className="h-4 w-4 rounded border-greige-300 text-olive-700 focus:ring-olive-600"
                />
                I confirm this record contains synthetic patient data only.
              </label>

              <button
                type="submit"
                disabled={submitting || !form.is_synthetic}
                className="rounded-lg bg-olive-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-olive-800 disabled:opacity-50 dark:bg-olive-600 dark:hover:bg-olive-500"
              >
                {submitting ? 'Saving...' : 'Save Patient Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Directory List */}
      <div className="rounded-xl border border-greige-200 bg-white shadow-2xs dark:border-white/10 dark:bg-ink-900">
        <div className="flex flex-col gap-3 border-b border-greige-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-greige-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, name, medication, condition..."
              aria-label="Search patients"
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
            Showing {filteredPatients.length} of {patients.length} synthetic patients
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-greige-100 dark:bg-white/5" />
            ))}
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto h-10 w-10 text-greige-300 dark:text-greige-600" />
            <p className="mt-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
              {patients.length === 0
                ? 'No synthetic patients registered in this session'
                : 'No patients match your search'}
            </p>
            <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
              {patients.length === 0
                ? 'Click "Register Patient" above to create your first patient.'
                : 'Try clearing your search filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-greige-100 dark:divide-white/5">
            {filteredPatients.map((patient) => (
              <Link
                key={patient.patient_id}
                to={`/patients/${encodeURIComponent(patient.patient_id)}`}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-greige-50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-white/5"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                <PatientAvatar patientId={patient.patient_id} name={patient.full_name} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md bg-olive-50 px-2.5 py-0.5 text-xs font-bold text-olive-800 ring-1 ring-olive-200/70 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30">
                        {patient.patient_id}
                      </span>
                      <span className="text-sm font-semibold text-greige-900 dark:text-white">
                        {patient.full_name}
                      </span>
                      {(ageFrom(patient.date_of_birth) !== null || patient.sex) && (
                        <span className="text-xs text-greige-500 dark:text-greige-400">
                          {[ageFrom(patient.date_of_birth) !== null && `${ageFrom(patient.date_of_birth)} y`, patient.sex]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </div>
                    {patient.conditions?.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {patient.conditions.map((condition) => (
                          <span
                            key={condition}
                            className="rounded-full bg-greige-100 px-2 py-0.5 text-[11px] font-medium text-greige-700 dark:bg-white/10 dark:text-greige-300"
                          >
                            {condition}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-greige-500 dark:text-greige-400">
                      <span>
                        Medications:{' '}
                        <strong className="font-medium text-greige-700 dark:text-greige-300">
                          {patient.medications?.length ? patient.medications.join(', ') : 'None documented'}
                        </strong>
                      </span>
                      <span>
                        Allergies:{' '}
                        <strong
                          className={`font-medium ${
                            patient.allergies?.length
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-greige-700 dark:text-greige-300'
                          }`}
                        >
                          {patient.allergies?.length ? patient.allergies.join(', ') : 'None documented'}
                        </strong>
                      </span>
                      {patient.attending_doctor_name && (
                        <span>
                          Attending:{' '}
                          <strong className="font-medium text-greige-700 dark:text-greige-300">
                            {patient.attending_doctor_name}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-olive-700 dark:text-olive-400">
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
