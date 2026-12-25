import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  Check,
  ClipboardPlus,
  FileSignature,
  Pencil,
  Users,
  X,
} from 'lucide-react'
import { extractApiError } from '../services/api'
import { getDoctor, updateDoctor } from '../services/doctorService'
import { DATA_CHANGED_EVENT } from '../services/demoService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { patientLabel } from '../utils/patientLabel'
import { formatDate, isoDate, timeAgo } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientAvatar from '../components/PatientAvatar'
import SafetyNotice from '../components/SafetyNotice'
import { SPECIALTIES } from '../data/specialties'

const EDITABLE_FIELDS = [
  ['specialty', 'Specialty'],
  ['department', 'Department / Clinic'],
  ['qualifications', 'Qualifications'],
  ['registration_number', 'Registration Number'],
  ['phone', 'Phone'],
  ['email', 'Email'],
  ['notes', 'Notes'],
]

const inputClass =
  'w-full rounded-lg border border-greige-300 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white'

function RelativeDate({ value }) {
  if (!value) return null
  return (
    <time dateTime={isoDate(value)} title={formatDate(value)} className="cursor-help">
      {timeAgo(value)}
    </time>
  )
}

function OpenChip({ count, to }) {
  if (!count) return null
  return (
    <Link
      to={to}
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/70 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25 dark:hover:bg-amber-500/15"
    >
      <AlertCircle className="h-3 w-3" />
      {count} open
    </Link>
  )
}

export default function DoctorProfilePage() {
  const { doctorId } = useParams()
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const { addLog } = useActivityLog()

  const fetchDetail = useCallback(async () => {
    try {
      const data = await getDoctor(doctorId)
      setDetail(data)
      setNotFound(false)
      setError('')
    } catch (err) {
      const parsed = extractApiError(err)
      if (parsed.status === 404) {
        setNotFound(true)
        setDetail(null)
        setError('')
      } else {
        setError(parsed.message)
      }
    } finally {
      setLoading(false)
    }
  }, [doctorId])

  const loadDetail = () => {
    setLoading(true)
    setError('')
    fetchDetail()
  }

  useEffect(() => {
    fetchDetail()
    window.addEventListener(DATA_CHANGED_EVENT, fetchDetail)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, fetchDetail)
  }, [fetchDetail])

  const doctor = detail?.doctor
  const patients = detail?.patients || []
  const visits = detail?.visits || []

  const startEditing = () => {
    setEditForm(Object.fromEntries(EDITABLE_FIELDS.map(([key]) => [key, doctor?.[key] || ''])))
    setSaveError('')
    setEditing(true)
  }

  const handleSave = async () => {
    if (!editForm.specialty?.trim()) {
      setSaveError('Specialty is required.')
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      // Empty strings clear optional fields on the server.
      const payload = Object.fromEntries(EDITABLE_FIELDS.map(([key]) => [key, (editForm[key] || '').trim()]))
      const changed = EDITABLE_FIELDS.filter(([key]) => payload[key] !== (doctor[key] || '')).map(([, label]) => label)
      const res = await updateDoctor(doctorId, payload)
      setDetail((prev) => ({ ...prev, doctor: { ...prev.doctor, ...res.doctor } }))
      setEditing(false)
      addLog(`Profile updated for ${res.doctor.full_name} (${doctorId})`, 'doctor_updated', {
        action: 'Edit Doctor Profile',
        doctor: `${res.doctor.full_name} (${doctorId})`,
        fieldsChanged: changed.length > 0 ? changed.join(', ') : 'No changes',
      })
    } catch (err) {
      setSaveError(extractApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const followUpsLink = doctor ? `/follow-ups?q=${encodeURIComponent(doctor.full_name)}` : '/follow-ups'

  if (notFound && !loading) {
    return (
      <div className="space-y-6">
        <Link
          to="/doctors"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-greige-500 hover:text-greige-800 dark:text-greige-400 dark:hover:text-greige-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Doctors
        </Link>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <p className="font-semibold">Doctor {doctorId} is not registered in this session</p>
          <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
            Doctor profiles last for the backend session. If the backend restarted or the demo data was reset, the
            demo doctors come back with <strong>Settings → Load Demo Data</strong>; other doctors need registering again.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to="/doctors"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-greige-500 hover:text-greige-800 dark:text-greige-400 dark:hover:text-greige-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Doctors
          </Link>
          <div className="mt-2.5 flex items-center gap-3.5">
            {doctor && <PatientAvatar patientId={doctor.doctor_id} name={doctor.full_name} size="lg" />}
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">
                  {doctor ? doctor.full_name : `Doctor ${doctorId}`}
                </h1>
                <span className="rounded-md bg-olive-50 px-2.5 py-0.5 text-xs font-bold text-olive-800 ring-1 ring-olive-200 dark:bg-olive-500/15 dark:text-olive-300 dark:ring-olive-500/30">
                  {doctorId}
                </span>
              </div>
              {doctor && (
                <p className="mt-0.5 text-sm text-greige-600 dark:text-greige-400">
                  {doctor.specialty}
                  {doctor.department && <> &middot; {doctor.department}</>}
                </p>
              )}
            </div>
          </div>
        </div>
        <Link
          to={`/visits/new?doctorId=${encodeURIComponent(doctorId)}`}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-olive-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 sm:self-auto dark:bg-olive-600 dark:hover:bg-olive-500"
        >
          <ClipboardPlus className="h-4 w-4" />
          Record Visit
        </Link>
      </div>

      <BackendErrorBanner message={error} onRetry={loadDetail} retrying={loading} />

      {loading && !detail ? (
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-xl bg-greige-200/70 dark:bg-white/5" />
          <div className="h-64 animate-pulse rounded-xl bg-greige-200/70 dark:bg-white/5" />
        </div>
      ) : doctor ? (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            {[
              ['Patients', doctor.patient_count, Users],
              ['Visits attended', doctor.visit_count, CalendarClock],
              ['Open follow-ups', doctor.open_follow_ups, AlertCircle],
            ].map(([label, value, Icon]) => (
              <div
                key={label}
                className="rounded-xl border border-greige-200 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-ink-900"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-greige-500 dark:text-greige-400">{label}</span>
                  <Icon className="h-4 w-4 text-greige-400 dark:text-greige-500" />
                </div>
                {label === 'Open follow-ups' && value > 0 ? (
                  <Link to={followUpsLink} className="mt-1 block text-2xl font-bold text-amber-800 hover:underline dark:text-amber-300">
                    {value}
                  </Link>
                ) : (
                  <p className="mt-1 text-2xl font-bold text-greige-900 dark:text-white">{value}</p>
                )}
              </div>
            ))}
            <div className="rounded-xl border border-greige-200 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-ink-900">
              <span className="text-xs font-semibold text-greige-500 dark:text-greige-400">Last visit</span>
              <p className="mt-1 text-2xl font-bold text-greige-900 dark:text-white">
                {doctor.last_visit_date ? <RelativeDate value={doctor.last_visit_date} /> : '—'}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {/* Patients treated */}
              <section className="rounded-xl border border-greige-200 bg-white shadow-2xs dark:border-white/10 dark:bg-ink-900">
                <div className="border-b border-greige-100 px-5 py-4 dark:border-white/10">
                  <h2 className="text-base font-semibold text-greige-900 dark:text-white">Patients Treated</h2>
                  <p className="text-xs text-greige-500 dark:text-greige-400">
                    Patients they attend and everyone they have seen, most recent first.
                    {doctor.attending_count > 0 &&
                      ` Attending doctor for ${doctor.attending_count} ${doctor.attending_count === 1 ? 'patient' : 'patients'}.`}
                  </p>
                </div>
                {patients.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <Users className="mx-auto h-9 w-9 text-greige-300 dark:text-greige-600" />
                    <p className="mt-2 text-sm font-medium text-greige-700 dark:text-greige-300">No patients yet</p>
                    <p className="mt-1 text-xs text-greige-500 dark:text-greige-400">
                      Patients appear here when this doctor is assigned as their attending doctor or attends one of their visits.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-greige-100 dark:divide-white/5">
                    {patients.map((p) => (
                      <li key={p.patient_id} className="flex items-center gap-3 px-5 py-3.5">
                        <PatientAvatar patientId={p.patient_id} name={p.full_name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/patients/${encodeURIComponent(p.patient_id)}`}
                              className="text-sm font-semibold text-greige-900 hover:text-olive-800 hover:underline dark:text-white dark:hover:text-olive-300"
                            >
                              {patientLabel(p.patient_id, p.full_name)}
                            </Link>
                            {p.is_attending && (
                              <span className="rounded-full bg-olive-100 px-2 py-0.5 text-[10px] font-semibold text-olive-800 dark:bg-olive-500/20 dark:text-olive-300">
                                Attending
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-greige-500 dark:text-greige-400">
                            {p.visit_count === 0 ? (
                              'No visits together yet'
                            ) : (
                              <>
                                {p.visit_count} {p.visit_count === 1 ? 'visit' : 'visits'} together &middot;{' '}
                                {p.visit_count > 1 ? (
                                  <>
                                    {formatDate(p.first_visit_date)} to {formatDate(p.last_visit_date)}
                                  </>
                                ) : (
                                  formatDate(p.last_visit_date)
                                )}
                              </>
                            )}
                            {p.conditions?.length > 0 && <> &middot; {p.conditions.join(', ')}</>}
                          </p>
                        </div>
                        <OpenChip count={p.open_follow_ups} to={`/follow-ups?q=${encodeURIComponent(p.patient_id)}`} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Visits attended */}
              <section className="rounded-xl border border-greige-200 bg-white shadow-2xs dark:border-white/10 dark:bg-ink-900">
                <div className="border-b border-greige-100 px-5 py-4 dark:border-white/10">
                  <h2 className="text-base font-semibold text-greige-900 dark:text-white">Visits Attended</h2>
                  <p className="text-xs text-greige-500 dark:text-greige-400">Newest first.</p>
                </div>
                {visits.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-greige-500 dark:text-greige-400">No visits recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-greige-100 dark:divide-white/5">
                    {visits.map((v) => (
                      <li key={v.visit_id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-greige-900 dark:text-white">{v.chief_complaint}</span>
                            <span className="rounded-full bg-greige-100 px-2 py-0.5 text-[11px] font-medium text-greige-600 dark:bg-white/10 dark:text-greige-400">
                              {v.visit_type}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-greige-500 dark:text-greige-400">
                            <Link
                              to={`/patients/${encodeURIComponent(v.patient_id)}`}
                              className="font-medium text-greige-700 hover:text-olive-800 hover:underline dark:text-greige-300 dark:hover:text-olive-300"
                            >
                              {patientLabel(v.patient_id, v.patient_name)}
                            </Link>{' '}
                            &middot; {formatDate(v.visit_date)} (<RelativeDate value={v.visit_date} />)
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <OpenChip count={v.open_follow_ups} to={`/follow-ups?q=${encodeURIComponent(v.visit_id)}`} />
                          {v.medications_reviewed?.length > 0 && (
                            <Link
                              to={`/prescriptions/new?patientId=${encodeURIComponent(v.patient_id)}&visitId=${encodeURIComponent(v.visit_id)}`}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-greige-200 px-2.5 py-1 text-xs font-medium text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:text-greige-300 dark:hover:bg-white/5"
                            >
                              <FileSignature className="h-3.5 w-3.5 text-olive-700 dark:text-olive-400" />
                              Prescription
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Profile details */}
            <section className="self-start rounded-xl border border-greige-200 bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-ink-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-greige-900 dark:text-white">Profile</h2>
                {!editing ? (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-greige-300 bg-white px-3 py-1.5 text-xs font-semibold text-greige-600 transition hover:bg-greige-50 dark:border-white/10 dark:bg-white/5 dark:text-greige-300 dark:hover:bg-white/10"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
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
                      onClick={() => setEditing(false)}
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
                <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  {saveError}
                </p>
              )}

              {editing ? (
                <div className="mt-4 space-y-3">
                  <p className="text-[11px] text-greige-500 dark:text-greige-400">
                    The ID and name stay fixed, because saved visits record who attended.
                  </p>
                  {EDITABLE_FIELDS.map(([key, label]) => (
                    <div key={key}>
                      <label htmlFor={`edit-doctor-${key}`} className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">
                        {label}
                        {key === 'specialty' && ' *'}
                      </label>
                      {key === 'notes' ? (
                        <textarea
                          id={`edit-doctor-${key}`}
                          rows={3}
                          value={editForm[key]}
                          onChange={(e) => setEditForm((f) => ({ ...f, [key]: e.target.value }))}
                          className={inputClass}
                        />
                      ) : (
                        <input
                          id={`edit-doctor-${key}`}
                          type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'}
                          list={key === 'specialty' ? 'edit-doctor-specialties' : undefined}
                          value={editForm[key]}
                          onChange={(e) => setEditForm((f) => ({ ...f, [key]: e.target.value }))}
                          className={inputClass}
                        />
                      )}
                    </div>
                  ))}
                  <datalist id="edit-doctor-specialties">
                    {SPECIALTIES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              ) : (
                <dl className="mt-4 space-y-3 text-sm">
                  {EDITABLE_FIELDS.map(([key, label]) => (
                    <div key={key}>
                      <dt className="text-[11px] font-semibold text-greige-500 dark:text-greige-400">{label}</dt>
                      <dd className={`mt-0.5 ${doctor[key] ? 'text-greige-800 dark:text-greige-200' : 'text-greige-400 dark:text-greige-500'}`}>
                        {doctor[key] ? (
                          key === 'email' ? (
                            <a href={`mailto:${doctor.email}`} className="hover:underline">{doctor.email}</a>
                          ) : (
                            doctor[key]
                          )
                        ) : (
                          'Not documented'
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          </div>
        </>
      ) : null}

      <SafetyNotice />
    </div>
  )
}
