import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPlus,
  FileSignature,
  FileText,
  GitCompareArrows,
  MessageSquareText,
  Pencil,
  Pill,
  Stethoscope,
  AlertTriangle,
  X,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { getPatient, updatePatient } from '../services/patientService'
import { getPatientVisits } from '../services/visitService'
import { getDoctors } from '../services/doctorService'
import { getFollowUps } from '../services/followupService'
import { buildStatusMap, openItems, statusOf, STATUS_LABELS } from '../utils/followUpStatus'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { patientLabel } from '../utils/patientLabel'
import { formatDate, isoDate, parseDate, timeAgo } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientAvatar from '../components/PatientAvatar'
import PatientMemoryPanel from '../components/PatientMemoryPanel'
import MedicationInput from '../components/MedicationInput'
import SafetyNotice from '../components/SafetyNotice'

function PendingItems({ visit, statusMap }) {
  const allResolved = openItems(visit, statusMap).length === 0
  return (
    <div
      className={`mt-2.5 flex items-start gap-1.5 rounded-lg border px-3 py-2 text-xs ${
        allResolved
          ? 'border-greige-200 bg-white text-greige-700 dark:border-white/10 dark:bg-white/5 dark:text-greige-300'
          : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
      }`}
    >
      {allResolved ? (
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>{allResolved ? 'Pending / Missing — all resolved' : 'Pending / Missing'}</strong>
          <Link
            to={`/follow-ups?q=${encodeURIComponent(visit.patient_id)}`}
            className="font-semibold underline-offset-2 opacity-80 hover:underline hover:opacity-100"
          >
            Manage in Follow-ups
          </Link>
        </div>
        <ul className="mt-1 space-y-0.5">
          {visit.missing_information.map((description) => {
            const status = statusOf(statusMap, visit.visit_id, description)
            return (
              <li key={description} className="flex flex-wrap items-baseline gap-x-2">
                <span className={status === 'pending' ? '' : 'text-greige-500 line-through dark:text-greige-400'}>
                  {description}
                </span>
                {status !== 'pending' && (
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {STATUS_LABELS[status]}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export default function PatientProfilePage() {
  const { patientId } = useParams()
  const [searchParams] = useSearchParams()
  const requestedVisitId = searchParams.get('visit')
  const [doctors, setDoctors] = useState([])
  const [patient, setPatient] = useState(null)
  const [visits, setVisits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFoundInSession, setNotFoundInSession] = useState(false)
  const [expandedVisits, setExpandedVisits] = useState(new Set())
  const [statusMap, setStatusMap] = useState(null)

  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [memoryVersion, setMemoryVersion] = useState(0)
  const { addLog } = useActivityLog()

  const fetchProfile = useCallback(async () => {
    try {
      const [patientRes, visitsRes, followUpsRes, doctorsRes] = await Promise.allSettled([
        getPatient(patientId),
        getPatientVisits(patientId),
        getFollowUps(),
        getDoctors(),
      ])
      setDoctors(doctorsRes.status === 'fulfilled' ? doctorsRes.value?.doctors || [] : [])
      setStatusMap(followUpsRes.status === 'fulfilled' ? buildStatusMap(followUpsRes.value?.items) : null)

      if (patientRes.status === 'fulfilled') {
        setPatient(patientRes.value)
        setNotFoundInSession(false)
        setError('')
      } else {
        const parsed = extractApiError(patientRes.reason)
        if (parsed.status === 404) {
          setNotFoundInSession(true)
          setPatient(null)
          setError('')
        } else {
          setError(parsed.message)
        }
      }

      if (visitsRes.status === 'fulfilled') {
        const list = visitsRes.value?.visits || []
        const sorted = [...list].sort(
          (a, b) =>
            (parseDate(a.visit_date || a.recorded_at) || 0) -
            (parseDate(b.visit_date || b.recorded_at) || 0)
        )
        setVisits(sorted)
        if (sorted.length > 0) {
          // A ?visit= link (e.g. from search) opens that visit; otherwise the latest one.
          const requested = sorted.find((v) => v.visit_id === requestedVisitId)
          setExpandedVisits(new Set([(requested || sorted[sorted.length - 1]).visit_id]))
        }
      } else if (patientRes.status === 'fulfilled') {
        setError(extractApiError(visitsRes.reason).message)
      }
    } finally {
      setLoading(false)
    }
  }, [patientId, requestedVisitId])

  const loadProfile = () => {
    setLoading(true)
    setError('')
    setNotFoundInSession(false)
    fetchProfile()
  }

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  const startEditing = () => {
    if (!patient) return
    setEditForm({
      date_of_birth: patient.date_of_birth || '',
      sex: patient.sex || '',
      phone: patient.phone || '',
      medications: (patient.medications || []).join(', '),
      allergies: (patient.allergies || []).join(', '),
      conditions: (patient.conditions || []).join(', '),
      notes: patient.notes || '',
      // A doctor no longer registered (e.g. after Reset Demo Data) shows as "Not assigned".
      attending_doctor_id: doctors.some((d) => d.doctor_id === patient.attending_doctor_id)
        ? patient.attending_doctor_id
        : '',
    })
    setSaveError('')
    setEditing(true)
  }

  const cancelEditing = () => {
    setEditing(false)
    setSaveError('')
  }

  const handleSave = async () => {
    setSaving(true)
    setSaveError('')
    try {
      const payload = {
        date_of_birth: editForm.date_of_birth.trim() || null,
        sex: editForm.sex.trim() || null,
        phone: editForm.phone.trim() || null,
        medications: editForm.medications.split(',').map((s) => s.trim()).filter(Boolean),
        allergies: editForm.allergies.split(',').map((s) => s.trim()).filter(Boolean),
        conditions: editForm.conditions.split(',').map((s) => s.trim()).filter(Boolean),
        notes: editForm.notes.trim() || null,
      }
      // Only send the doctor when it changed; an empty string removes it.
      const doctorChanged = editForm.attending_doctor_id !== (patient.attending_doctor_id || '')
      if (doctorChanged) payload.attending_doctor_id = editForm.attending_doctor_id
      const res = await updatePatient(patientId, payload)
      setMemoryVersion((v) => v + 1)
      const changed = []
      const original = patient
      if (payload.date_of_birth !== (original.date_of_birth || null)) changed.push('Date of Birth')
      if (payload.sex !== (original.sex || null)) changed.push('Sex')
      if (payload.phone !== (original.phone || null)) changed.push('Phone')
      if (payload.medications.join(', ') !== (original.medications || []).join(', ')) changed.push('Medications')
      if (payload.allergies.join(', ') !== (original.allergies || []).join(', ')) changed.push('Allergies')
      if (payload.conditions.join(', ') !== (original.conditions || []).join(', ')) changed.push('Conditions')
      if (payload.notes !== (original.notes || null)) changed.push('Notes')
      if (doctorChanged) changed.push('Attending Doctor')
      setPatient(res.patient)
      setEditing(false)
      const label = patientLabel(patientId, res.patient.full_name)
      addLog(`Profile updated for ${label}`, 'patient_updated', {
        action: 'Edit Patient Profile',
        patient: label,
        fieldsChanged: changed.length > 0 ? changed.join(', ') : 'No changes',
      })
    } catch (err) {
      setSaveError(extractApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  // The attending doctor first, then everyone who attended this patient's visits, most recent first.
  const careTeam = useMemo(() => {
    const byDoctor = new Map()
    if (patient?.attending_doctor_id) {
      byDoctor.set(patient.attending_doctor_id, {
        doctorId: patient.attending_doctor_id,
        name: patient.attending_doctor_name,
        count: 0,
        last: null,
        attending: true,
      })
    }
    for (const visit of visits) {
      if (!visit.doctor_id) continue
      const when = visit.visit_date || visit.recorded_at
      const entry = byDoctor.get(visit.doctor_id) || { doctorId: visit.doctor_id, name: visit.doctor_name, count: 0, last: null }
      entry.count += 1
      if (!entry.last || (parseDate(when) || 0) > (parseDate(entry.last) || 0)) entry.last = when
      byDoctor.set(visit.doctor_id, entry)
    }
    const specialties = Object.fromEntries(doctors.map((d) => [d.doctor_id, d.specialty]))
    return [...byDoctor.values()]
      .map((entry) => ({ ...entry, specialty: specialties[entry.doctorId] }))
      .sort((a, b) => Number(Boolean(b.attending)) - Number(Boolean(a.attending)) || (parseDate(b.last) || 0) - (parseDate(a.last) || 0))
  }, [patient, visits, doctors])

  const attendingDoctor = patient?.attending_doctor_id
    ? doctors.find((d) => d.doctor_id === patient.attending_doctor_id) || null
    : null

  // Scroll a visit opened from a link into view once it has rendered.
  useEffect(() => {
    if (loading || !requestedVisitId) return
    document.getElementById(`visit-${requestedVisitId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [loading, requestedVisitId])

  const inputClass =
    'w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/patients"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-greige-500 hover:text-greige-800 dark:text-greige-400 dark:hover:text-greige-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Patient Directory
          </Link>
          <div className="mt-2.5 flex items-center gap-3.5">
            {patient && <PatientAvatar patientId={patientId} name={patient.full_name} size="lg" />}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">
                {patient ? patient.full_name : `Patient ${patientId}`}
              </h1>
              <span className="rounded-md bg-olive-50 px-2.5 py-0.5 text-xs font-bold text-olive-800 ring-1 ring-olive-200 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30">
                {patientId}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={`/visits/new?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-olive-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500"
          >
            <ClipboardPlus className="h-4 w-4" />
            Record Visit
          </Link>
          <Link
            to={`/briefs?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3.5 py-2 text-sm font-semibold text-greige-700 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
          >
            <FileText className="h-4 w-4 text-olive-700 dark:text-olive-400" />
            Generate Brief
          </Link>
          <Link
            to={`/chat?patientId=${encodeURIComponent(patientId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3.5 py-2 text-sm font-semibold text-greige-700 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
          >
            <MessageSquareText className="h-4 w-4 text-olive-700 dark:text-olive-400" />
            Ask the Chart
          </Link>
          {visits.length >= 2 && (
            <Link
              to={`/visits/compare?patientId=${encodeURIComponent(patientId)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3.5 py-2 text-sm font-semibold text-greige-700 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
            >
              <GitCompareArrows className="h-4 w-4 text-olive-700 dark:text-olive-400" />
              Compare Visits
            </Link>
          )}
        </div>
      </div>

      <BackendErrorBanner message={error} onRetry={loadProfile} retrying={loading} />

      {notFoundInSession && !loading && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <p className="font-semibold">Patient profile not found in current backend session</p>
          <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
            If the backend was restarted, structured session records reset, but records for{' '}
            <strong>{patientId}</strong> can still be queried via{' '}
            <Link to={`/briefs?patientId=${encodeURIComponent(patientId)}`} className="underline">
              Pre-Visit Brief
            </Link>{' '}
            or{' '}
            <Link to={`/chat?patientId=${encodeURIComponent(patientId)}`} className="underline">
              Ask the Chart
            </Link>.
          </p>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl bg-greige-200/70 dark:bg-white/5" />
          <div className="h-56 animate-pulse rounded-xl bg-greige-200/70 dark:bg-white/5" />
        </div>
      ) : (
        <>
          {/* Baseline Patient Card */}
          {patient && (
            <div className="rounded-xl border border-greige-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-ink-900">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-greige-900 dark:text-white">
                  Documented Baseline Profile
                </h2>
                {!editing ? (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3 py-1.5 text-xs font-semibold text-greige-600 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Profile
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-olive-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-olive-800 disabled:opacity-50 dark:bg-olive-600 dark:hover:bg-olive-500"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {saving ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditing}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3 py-1.5 text-xs font-semibold text-greige-600 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {saveError && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  {saveError}
                </div>
              )}

              {editing ? (
                <>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-greige-500">
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        value={editForm.date_of_birth}
                        onChange={(e) => setEditForm({ ...editForm, date_of_birth: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-greige-500">
                        Sex
                      </label>
                      <select
                        value={editForm.sex}
                        onChange={(e) => setEditForm({ ...editForm, sex: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">Not documented</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-greige-500">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        placeholder="e.g. +91 98765 43210"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 border-t border-greige-100 pt-4 sm:grid-cols-3 dark:border-white/10">
                    <div>
                      <label htmlFor="edit-medications" className="mb-1 block text-xs font-semibold text-greige-500">
                        Medications
                      </label>
                      <MedicationInput
                        id="edit-medications"
                        value={editForm.medications}
                        onChange={(medications) => setEditForm((f) => ({ ...f, medications }))}
                        placeholder="Search medicines"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-greige-500">
                        Allergies (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={editForm.allergies}
                        onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })}
                        placeholder="e.g. penicillin"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-greige-500">
                        Conditions (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={editForm.conditions}
                        onChange={(e) => setEditForm({ ...editForm, conditions: e.target.value })}
                        placeholder="e.g. Type 2 diabetes"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 border-t border-greige-100 pt-4 sm:grid-cols-3 dark:border-white/10">
                    <div>
                      <label htmlFor="edit-attending-doctor" className="mb-1 block text-xs font-semibold text-greige-500">
                        Attending Doctor
                      </label>
                      <select
                        id="edit-attending-doctor"
                        value={editForm.attending_doctor_id}
                        onChange={(e) => setEditForm({ ...editForm, attending_doctor_id: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">Not assigned</option>
                        {doctors.map((d) => (
                          <option key={d.doctor_id} value={d.doctor_id}>
                            {d.full_name} · {d.specialty}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-greige-500">
                        Baseline Notes
                      </label>
                      <textarea
                        rows={2}
                        value={editForm.notes}
                        onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                        placeholder="Any baseline context..."
                        className={inputClass}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs font-semibold text-greige-500">
                        Date of Birth
                      </p>
                      <p className="mt-1 text-sm font-medium text-greige-800 dark:text-greige-200">
                        {formatDate(patient.date_of_birth) || 'Not documented'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-greige-500">
                        Sex
                      </p>
                      <p className="mt-1 text-sm font-medium text-greige-800 dark:text-greige-200">
                        {patient.sex || 'Not documented'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-greige-500">
                        Phone
                      </p>
                      <p className="mt-1 text-sm font-medium text-greige-800 dark:text-greige-200">
                        {patient.phone || 'Not documented'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 border-t border-greige-100 pt-4 sm:grid-cols-3 dark:border-white/10">
                    <div>
                      <p className="text-xs font-semibold text-greige-500">
                        Documented Medications
                      </p>
                      <p className="mt-1 text-sm font-medium text-greige-800 dark:text-greige-200">
                        {patient.medications?.length
                          ? patient.medications.join(', ')
                          : 'None documented'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-greige-500">
                        Documented Allergies
                      </p>
                      <p className="mt-1 text-sm font-medium text-greige-800 dark:text-greige-200">
                        {patient.allergies?.length
                          ? patient.allergies.join(', ')
                          : 'None documented'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-greige-500">
                        Documented Conditions
                      </p>
                      <p className="mt-1 text-sm font-medium text-greige-800 dark:text-greige-200">
                        {patient.conditions?.length
                          ? patient.conditions.join(', ')
                          : 'None documented'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 border-t border-greige-100 pt-4 sm:grid-cols-3 dark:border-white/10">
                    <div>
                      <p className="text-xs font-semibold text-greige-500">
                        Attending Doctor
                      </p>
                      <p className="mt-1 text-sm font-medium text-greige-800 dark:text-greige-200">
                        {attendingDoctor ? (
                          <Link
                            to={`/doctors/${encodeURIComponent(attendingDoctor.doctor_id)}`}
                            className="text-olive-700 hover:underline dark:text-olive-400"
                          >
                            {attendingDoctor.full_name}
                          </Link>
                        ) : (
                          patient.attending_doctor_name || 'Not assigned'
                        )}
                        {attendingDoctor?.specialty && (
                          <span className="block text-xs font-normal text-greige-500 dark:text-greige-400">
                            {attendingDoctor.specialty}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-xs font-semibold text-greige-500">
                        Baseline Notes
                      </p>
                      <p className="mt-1 text-sm text-greige-700 dark:text-greige-300">
                        {patient.notes || 'Not documented'}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {careTeam.length > 0 && (
            <div className="rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
              <h2 className="text-base font-semibold text-greige-900 dark:text-white">Care Team</h2>
              <p className="text-xs text-greige-500 dark:text-greige-400">The attending doctor and everyone who attended this patient&rsquo;s visits</p>
              <ul className="mt-3 flex flex-wrap gap-2.5">
                {careTeam.map((member) => (
                  <li key={member.doctorId}>
                    <Link
                      to={`/doctors/${encodeURIComponent(member.doctorId)}`}
                      className="flex items-center gap-2.5 rounded-lg border border-greige-200 px-3 py-2 transition hover:border-olive-300 hover:bg-olive-50/50 dark:border-white/10 dark:hover:border-olive-500/30 dark:hover:bg-olive-500/5"
                    >
                      <PatientAvatar patientId={member.doctorId} name={member.name} size="sm" />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-greige-900 dark:text-white">{member.name}</span>
                          {member.attending && (
                            <span className="rounded-full bg-olive-100 px-2 py-0.5 text-[10px] font-semibold text-olive-800 dark:bg-olive-500/20 dark:text-olive-300">
                              Attending
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-greige-500 dark:text-greige-400">
                          {member.specialty ? `${member.specialty} · ` : ''}
                          {member.count > 0
                            ? `${member.count} ${member.count === 1 ? 'visit' : 'visits'} · last ${formatDate(member.last)}`
                            : 'No visits recorded yet'}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <PatientMemoryPanel key={memoryVersion} patientId={patientId} visits={visits} />

          {/* Chronological Visit Timeline */}
          <div className="rounded-xl border border-greige-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-ink-900">
            <div className="flex items-center justify-between border-b border-greige-100 pb-4 dark:border-white/10">
              <div>
                <h2 className="text-base font-semibold text-greige-900 dark:text-white">
                  Chronological Visit Timeline
                </h2>
                <p className="text-xs text-greige-500 dark:text-greige-400">
                  {visits.length} documented {visits.length === 1 ? 'visit' : 'visits'} recorded for {patientLabel(patientId, patient?.full_name)}
                </p>
              </div>
              <Link
                to={`/visits/new?patientId=${encodeURIComponent(patientId)}`}
                className="text-xs font-semibold text-olive-700 hover:text-olive-800 dark:text-olive-400 dark:hover:text-olive-300"
              >
                + Record Visit
              </Link>
            </div>

            {visits.length === 0 ? (
              <div className="py-10 text-center">
                <Calendar className="mx-auto h-9 w-9 text-greige-300 dark:text-greige-600" />
                <p className="mt-2 text-sm font-medium text-greige-700 dark:text-greige-300">
                  No visits recorded yet for {patientLabel(patientId, patient?.full_name)}
                </p>
                <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
                  Record a visit to capture clinical observations.
                </p>
              </div>
            ) : (
              <ol className="relative mt-6 space-y-6 border-l-2 border-greige-200 pl-6 dark:border-white/10">
                {visits.map((visit, idx) => {
                  const isExpanded = expandedVisits.has(visit.visit_id)
                  const toggleExpand = () =>
                    setExpandedVisits((prev) => {
                      const next = new Set(prev)
                      if (next.has(visit.visit_id)) next.delete(visit.visit_id)
                      else next.add(visit.visit_id)
                      return next
                    })
                  return (
                    <li key={visit.visit_id} id={`visit-${visit.visit_id}`} className="relative scroll-mt-24">
                      <span className="absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-olive-600 bg-white dark:bg-ink-900" />
                      <div className="rounded-xl border border-greige-200 bg-greige-50/50 dark:border-white/10 dark:bg-white/5">
                        <button
                          type="button"
                          onClick={toggleExpand}
                          className="flex w-full items-center justify-between gap-2 p-4 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-olive-700 dark:text-olive-400">
                              Visit {idx + 1}
                            </span>
                            <span className="text-sm font-semibold text-greige-900 dark:text-white">
                              {visit.chief_complaint}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-greige-600 ring-1 ring-greige-200 dark:bg-ink-900 dark:text-greige-400 dark:ring-white/10">
                              {visit.visit_type}
                            </span>
                            {visit.doctor_name && (
                              <span className="text-xs text-greige-500 dark:text-greige-400">{visit.doctor_name}</span>
                            )}
                            {!isExpanded && openItems(visit, statusMap).length > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                                {openItems(visit, statusMap).length} pending
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <time
                              dateTime={isoDate(visit.visit_date || visit.recorded_at)}
                              className="text-right text-xs leading-tight"
                            >
                              <span className="block font-medium text-greige-700 dark:text-greige-300">
                                {formatDate(visit.visit_date || visit.recorded_at)}
                              </span>
                              <span className="block text-[11px] text-greige-500 dark:text-greige-500">
                                {timeAgo(visit.visit_date || visit.recorded_at)}
                              </span>
                            </time>
                            <ChevronDown
                              className={`h-4 w-4 text-greige-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                            />
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-greige-200 px-4 pb-4 pt-3 dark:border-white/10">
                            <p className="mb-2 flex items-center gap-1.5 text-xs text-greige-600 dark:text-greige-400">
                              <Stethoscope className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
                              {visit.doctor_id ? (
                                <>
                                  Attended by{' '}
                                  <Link
                                    to={`/doctors/${encodeURIComponent(visit.doctor_id)}`}
                                    className="font-semibold text-greige-800 hover:text-olive-800 hover:underline dark:text-greige-200 dark:hover:text-olive-300"
                                  >
                                    {visit.doctor_name || visit.doctor_id}
                                  </Link>
                                </>
                              ) : (
                                'Attending doctor not recorded'
                              )}
                            </p>
                            {visit.subjective_notes && (
                              <p className="text-sm leading-relaxed text-greige-700 dark:text-greige-300">
                                <strong className="font-semibold text-greige-800 dark:text-greige-200">Subjective: </strong>
                                {visit.subjective_notes}
                              </p>
                            )}

                            {visit.objective_notes && (
                              <p className="mt-1.5 text-sm leading-relaxed text-greige-700 dark:text-greige-300">
                                <strong className="font-semibold text-greige-800 dark:text-greige-200">Observations: </strong>
                                {visit.objective_notes}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap gap-3 text-xs text-greige-600 dark:text-greige-400">
                              {visit.medications_reviewed?.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 ring-1 ring-greige-200 dark:bg-ink-900 dark:ring-white/10">
                                  <Pill className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
                                  Meds: {visit.medications_reviewed.join(', ')}
                                </span>
                              )}
                              {visit.allergies_reviewed?.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 ring-1 ring-greige-200 dark:bg-ink-900 dark:ring-white/10">
                                  Allergies: {visit.allergies_reviewed.join(', ')}
                                </span>
                              )}
                              {visit.labs_or_tests?.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 ring-1 ring-greige-200 dark:bg-ink-900 dark:ring-white/10">
                                  Labs/Tests: {visit.labs_or_tests.join(', ')}
                                </span>
                              )}
                            </div>

                            {visit.documented_plan && (
                              <p className="mt-2.5 text-xs text-greige-700 dark:text-greige-300">
                                <strong className="font-semibold text-greige-800 dark:text-greige-200">Documented Plan: </strong>
                                {visit.documented_plan}
                              </p>
                            )}

                            {visit.missing_information?.length > 0 && (
                              <PendingItems visit={visit} statusMap={statusMap} />
                            )}

                            {(idx > 0 || visit.medications_reviewed?.length > 0) && (
                              <div className="mt-3 flex flex-wrap justify-end gap-x-5 gap-y-2 border-t border-greige-200 pt-3 dark:border-white/10">
                                {visit.medications_reviewed?.length > 0 && (
                                  <Link
                                    to={`/prescriptions/new?patientId=${encodeURIComponent(patientId)}&visitId=${encodeURIComponent(visit.visit_id)}`}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-olive-700 hover:text-olive-800 dark:text-olive-400 dark:hover:text-olive-300"
                                  >
                                    <FileSignature className="h-3.5 w-3.5" />
                                    Write prescription
                                  </Link>
                                )}
                                {idx > 0 && (
                                  <Link
                                    to={`/visits/compare?patientId=${encodeURIComponent(patientId)}&a=${encodeURIComponent(visits[idx - 1].visit_id)}&b=${encodeURIComponent(visit.visit_id)}`}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-olive-700 hover:text-olive-800 dark:text-olive-400 dark:hover:text-olive-300"
                                  >
                                    <GitCompareArrows className="h-3.5 w-3.5" />
                                    Compare with Visit {idx}
                                  </Link>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        </>
      )}

      <SafetyNotice />
    </div>
  )
}
