import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { createPatient, getPatients } from '../services/patientService'
import BackendErrorBanner from '../components/BackendErrorBanner'
import SafetyNotice from '../components/SafetyNotice'

function parseCsvList(raw) {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

const INITIAL_FORM = {
  patient_id: '',
  full_name: '',
  date_of_birth: '',
  sex: '',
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
  const [searchQuery, setSearchQuery] = useState('')
  const [showForm, setShowForm] = useState(searchParams.get('register') === '1')

  const [form, setForm] = useState(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')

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
  }, [fetchPatients])

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return patients
    return patients.filter((p) => {
      const haystack = [
        p.patient_id,
        p.full_name,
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
    if (!next && searchParams.get('register')) {
      setSearchParams({})
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    setSubmitSuccess('')
    setSubmitting(true)

    try {
      const payload = {
        patient_id: form.patient_id.trim(),
        full_name: form.full_name.trim(),
        date_of_birth: form.date_of_birth.trim() || null,
        sex: form.sex.trim() || null,
        allergies: parseCsvList(form.allergies),
        medications: parseCsvList(form.medications),
        conditions: parseCsvList(form.conditions),
        notes: form.notes.trim() || null,
        is_synthetic: form.is_synthetic,
      }

      const res = await createPatient(payload)
      setSubmitSuccess(
        res?.message || `Synthetic patient ${payload.patient_id} registered successfully.`
      )
      setForm(INITIAL_FORM)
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Patient Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search synthetic patients or register a new synthetic patient baseline profile.
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleForm}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800"
        >
          {showForm ? <X className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          {showForm ? 'Close Registration' : 'Register Synthetic Patient'}
        </button>
      </div>

      <BackendErrorBanner message={error} onRetry={loadPatients} retrying={loading} />

      {/* Registration Form */}
      {showForm && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              New Synthetic Patient Profile
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Retained in Hindsight Cloud under strict per-patient isolation.
            </p>
          </div>

          {submitError && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {submitError}
            </div>
          )}

          {submitSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{submitSuccess}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Patient ID *
              </label>
              <input
                type="text"
                required
                value={form.patient_id}
                onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
                placeholder="e.g. P001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name (Synthetic) *
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g. Ramesh Kumar (Synthetic)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Date of Birth
              </label>
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Documented Sex
              </label>
              <select
                value={form.sex}
                onChange={(e) => setForm({ ...form, sex: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                <option value="">Not documented</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Documented Medications (comma-separated)
              </label>
              <input
                type="text"
                value={form.medications}
                onChange={(e) => setForm({ ...form, medications: e.target.value })}
                placeholder="e.g. metformin"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Documented Allergies (comma-separated)
              </label>
              <input
                type="text"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="e.g. penicillin"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Documented Conditions (comma-separated)
              </label>
              <input
                type="text"
                value={form.conditions}
                onChange={(e) => setForm({ ...form, conditions: e.target.value })}
                placeholder="e.g. Type 2 diabetes"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Baseline Documentation Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Any baseline context documented at intake..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="sm:col-span-2 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_synthetic}
                  onChange={(e) => setForm({ ...form, is_synthetic: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                I confirm this record contains synthetic patient data only.
              </label>

              <button
                type="submit"
                disabled={submitting || !form.is_synthetic}
                className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting ? 'Retaining in Hindsight...' : 'Save Patient Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Directory List */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ID, name, medication, condition..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <span className="text-xs font-medium text-slate-500">
            Showing {filteredPatients.length} of {patients.length} synthetic patients
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              {patients.length === 0
                ? 'No synthetic patients registered in this session'
                : 'No patients match your search'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {patients.length === 0
                ? 'Click "Register Synthetic Patient" above to create your first patient (e.g., P001).'
                : 'Try clearing your search filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredPatients.map((patient) => (
              <Link
                key={patient.patient_id}
                to={`/patients/${encodeURIComponent(patient.patient_id)}`}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200/70">
                      {patient.patient_id}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {patient.full_name}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      Medications:{' '}
                      <strong className="font-medium text-slate-700">
                        {patient.medications?.length ? patient.medications.join(', ') : 'None documented'}
                      </strong>
                    </span>
                    <span>
                      Allergies:{' '}
                      <strong className="font-medium text-slate-700">
                        {patient.allergies?.length ? patient.allergies.join(', ') : 'None documented'}
                      </strong>
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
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
