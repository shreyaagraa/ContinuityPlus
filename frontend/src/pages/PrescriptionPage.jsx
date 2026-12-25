import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, FileSignature, Plus, Printer, Trash2 } from 'lucide-react'
import { extractApiError } from '../services/api'
import { getPatient, getPatients } from '../services/patientService'
import { getPatientVisits } from '../services/visitService'
import { getDoctors } from '../services/doctorService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { MEDICINE_OPTIONS } from '../data/medicines'
import { patientLabel, shortName } from '../utils/patientLabel'
import { ageFrom, formatDate, parseDate } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientSelector from '../components/PatientSelector'
import SafetyNotice from '../components/SafetyNotice'

const FREQUENCIES = [
  'Once daily (OD)',
  'Twice daily (BD)',
  'Three times daily (TDS)',
  'Four times daily (QID)',
  'At bedtime (HS)',
  'Once weekly',
  'When required (SOS)',
]

const PRESCRIBER_KEY = 'continuityplus-prescriber'

const EMPTY_PRESCRIBER = { doctorId: '', name: '', registration: '', clinic: '', credentials: '' }

function loadPrescriber() {
  try {
    return { ...EMPTY_PRESCRIBER, ...JSON.parse(localStorage.getItem(PRESCRIBER_KEY) || '{}') }
  } catch {
    return { ...EMPTY_PRESCRIBER }
  }
}

function savePrescriber(prescriber) {
  try {
    localStorage.setItem(PRESCRIBER_KEY, JSON.stringify(prescriber))
  } catch {
    // Storage unavailable: details just aren't remembered.
  }
}

// Prescriber details as printed, taken from a registered doctor's profile.
function prescriberFromDoctor(doctor) {
  return {
    doctorId: doctor.doctor_id,
    name: doctor.full_name,
    registration: doctor.registration_number || '',
    clinic: doctor.department || '',
    credentials: [doctor.qualifications, doctor.specialty].filter(Boolean).join(' · '),
  }
}

let rowSeq = 0
function newRow(medicine = '') {
  rowSeq += 1
  return { id: rowSeq, medicine, dose: '', frequency: '', duration: '', instructions: '' }
}

function visitTime(v) {
  return parseDate(v.visit_date || v.recorded_at)?.getTime() || 0
}

const inputClass =
  'w-full rounded-lg border border-greige-300 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white'
const labelClass = 'mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300'

export default function PrescriptionPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const patientId = searchParams.get('patientId') || ''
  const requestedVisitId = searchParams.get('visitId') || ''
  const { addLog } = useActivityLog()

  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [patientsError, setPatientsError] = useState('')

  const [visits, setVisits] = useState([])
  const [visitsError, setVisitsError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [visitId, setVisitId] = useState('')
  const [rows, setRows] = useState([])

  const [prescriber, setPrescriber] = useState(loadPrescriber)
  const [doctors, setDoctors] = useState([])
  const [prescriberSource, setPrescriberSource] = useState('')
  const [advice, setAdvice] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [today] = useState(() => new Date())

  const fetchPatients = useCallback(async () => {
    try {
      const data = await getPatients()
      setPatients(data?.patients || [])
      setPatientsError('')
    } catch (err) {
      setPatientsError(extractApiError(err).message)
    } finally {
      setLoadingPatients(false)
    }
  }, [])

  useEffect(() => {
    fetchPatients()
  }, [fetchPatients])

  useEffect(() => {
    getDoctors()
      .then((data) => setDoctors(data?.doctors || []))
      .catch(() => setDoctors([]))
  }, [])

  useEffect(() => {
    if (!patientId) return undefined
    let cancelled = false
    Promise.all([
      getPatientVisits(patientId),
      getDoctors().catch(() => null),
      getPatient(patientId).catch(() => null),
    ])
      .then(([data, doctorData, patientRecord]) => {
        if (cancelled) return
        const sorted = [...(data?.visits || [])].sort((a, b) => visitTime(a) - visitTime(b))
        const chosen = sorted.find((v) => v.visit_id === requestedVisitId) || sorted[sorted.length - 1]
        setVisits(sorted)
        setVisitsError('')
        setVisitId(chosen?.visit_id || '')
        setRows((chosen?.medications_reviewed || []).map((m) => newRow(m)))
        // Default the prescriber to the doctor who attended the visit; if none was recorded,
        // to the patient's attending doctor. Either must still be registered.
        const registered = doctorData?.doctors || []
        const visitDoctor = registered.find((d) => d.doctor_id === chosen?.doctor_id)
        const patientDoctor = registered.find((d) => d.doctor_id === patientRecord?.attending_doctor_id)
        const source = visitDoctor ? 'visit' : patientDoctor ? 'patient' : ''
        if (source) {
          const next = prescriberFromDoctor(visitDoctor || patientDoctor)
          setPrescriber(next)
          savePrescriber(next)
          setPrescriberSource(source)
        } else {
          setPrescriberSource('')
        }
      })
      .catch((err) => {
        if (!cancelled) setVisitsError(extractApiError(err).message)
      })
    return () => {
      cancelled = true
    }
  }, [patientId, requestedVisitId, reloadKey])

  const patient = patients.find((p) => p.patient_id === patientId)
  const visit = visits.find((v) => v.visit_id === visitId)
  const visitNumber = visits.findIndex((v) => v.visit_id === visitId) + 1
  const label = patientLabel(patientId, patient?.full_name)

  const allergies = [...new Set([...(patient?.allergies || []), ...(visit?.allergies_reviewed || [])])]
  const age = ageFrom(patient?.date_of_birth)
  const filledRows = rows.filter((r) => r.medicine.trim())
  const canPrint = prescriber.name.trim() && filledRows.length > 0

  const choosePatient = (id) => {
    setVisits([])
    setVisitId('')
    setRows([])
    setSearchParams(id ? { patientId: id } : {})
  }

  const chooseVisit = (id) => setSearchParams({ patientId, visitId: id })

  const updatePrescriber = (field, value) => {
    setPrescriberSource('')
    setPrescriber((p) => {
      // Changing the name or registration means these are no longer a registered doctor's details.
      const unlinked = field === 'name' || field === 'registration' ? { doctorId: '', credentials: '' } : {}
      const next = { ...p, ...unlinked, [field]: value }
      savePrescriber(next)
      return next
    })
  }

  const choosePrescriberDoctor = (id) => {
    const doctor = doctors.find((d) => d.doctor_id === id)
    const next = doctor ? prescriberFromDoctor(doctor) : { ...EMPTY_PRESCRIBER }
    setPrescriber(next)
    savePrescriber(next)
    setPrescriberSource(doctor ? 'chosen' : '')
  }

  const linkedDoctor = doctors.find((d) => d.doctor_id === prescriber.doctorId)

  const updateRow = (id, field, value) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [field]: value } : r)))

  const handlePrint = () => {
    addLog(`Prescription prepared for ${label}`, 'prescription_prepared', {
      action: 'Prescription',
      patient: label,
      visit: visit ? `Visit ${visitNumber} · ${formatDate(visit.visit_date || visit.recorded_at)}` : 'None',
      medicines: filledRows.map((r) => r.medicine.trim()).join(', '),
      prescriber: prescriber.name.trim(),
    })
    window.print()
  }

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        {patientId && (
          <Link
            to={`/patients/${encodeURIComponent(patientId)}`}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-greige-500 hover:text-olive-700 dark:text-greige-400 dark:hover:text-olive-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {patient ? shortName(patient.full_name) : patientId}
          </Link>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">Write Prescription</h1>
        <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
          Start from the medicines documented at a visit, then add dosing as the prescriber.
        </p>
      </div>

      <div className="print:hidden">
        <BackendErrorBanner
          message={patientsError || visitsError}
          onRetry={() => {
            setLoadingPatients(true)
            fetchPatients()
            setReloadKey((k) => k + 1)
          }}
          retrying={loadingPatients}
        />
      </div>

      <div className="space-y-5 rounded-xl border border-greige-200 bg-white p-6 shadow-2xs print:hidden dark:border-white/10 dark:bg-ink-900">
        <div className="grid gap-4 md:grid-cols-2">
          <PatientSelector patients={patients} value={patientId} onChange={choosePatient} loading={loadingPatients} />
          <div>
            <label htmlFor="rx-visit" className={labelClass}>
              From visit
            </label>
            <select
              id="rx-visit"
              value={visitId}
              onChange={(e) => chooseVisit(e.target.value)}
              disabled={!visits.length}
              className={inputClass}
            >
              {!visits.length && <option value="">{patientId ? 'No visits documented' : 'Select a patient first'}</option>}
              {visits.map((v, i) => (
                <option key={v.visit_id} value={v.visit_id}>
                  Visit {i + 1} · {formatDate(v.visit_date || v.recorded_at)} · {v.chief_complaint}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="border-t border-greige-100 pt-5 dark:border-white/10">
          <label htmlFor="rx-doctor" className={labelClass}>
            Prescribing doctor
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              id="rx-doctor"
              value={linkedDoctor ? prescriber.doctorId : ''}
              onChange={(e) => choosePrescriberDoctor(e.target.value)}
              className={`${inputClass} sm:max-w-sm`}
            >
              <option value="">{doctors.length ? 'Enter details by hand' : 'No doctors registered'}</option>
              {doctors.map((d) => (
                <option key={d.doctor_id} value={d.doctor_id}>
                  {d.full_name} · {d.specialty}
                </option>
              ))}
            </select>
            {(prescriberSource === 'visit' || prescriberSource === 'patient') && linkedDoctor && (
              <p className="text-[11px] text-greige-500 dark:text-greige-400">
                {prescriberSource === 'visit'
                  ? 'Filled in from the doctor who attended this visit.'
                  : 'Filled in from the patient’s attending doctor (no doctor was recorded for this visit).'}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="rx-name" className={labelClass}>
              Prescriber name *
            </label>
            <input
              id="rx-name"
              value={prescriber.name}
              onChange={(e) => updatePrescriber('name', e.target.value)}
              placeholder="e.g. Dr. A. Rao"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="rx-reg" className={labelClass}>
              Registration no.
            </label>
            <input
              id="rx-reg"
              value={prescriber.registration}
              onChange={(e) => updatePrescriber('registration', e.target.value)}
              placeholder="e.g. TSMC 12345"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="rx-clinic" className={labelClass}>
              Clinic or hospital
            </label>
            <input
              id="rx-clinic"
              value={prescriber.clinic}
              onChange={(e) => updatePrescriber('clinic', e.target.value)}
              placeholder="e.g. Banjara Hills Clinic"
              className={inputClass}
            />
          </div>
        </div>
        <p className="-mt-2 text-[11px] text-greige-500 dark:text-greige-400">Prescriber details are remembered in this browser.</p>

        <div className="border-t border-greige-100 pt-5 dark:border-white/10">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-greige-900 dark:text-white">Medicines</h2>
            <button
              type="button"
              onClick={() => setRows((rs) => [...rs, newRow()])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-greige-200 px-3 py-1.5 text-xs font-semibold text-greige-700 hover:bg-greige-50 dark:border-white/10 dark:text-greige-200 dark:hover:bg-white/5"
            >
              <Plus className="h-3.5 w-3.5" />
              Add medicine
            </button>
          </div>
          <p className="mb-3 text-xs text-greige-500 dark:text-greige-400">
            Medicines are copied from the visit&rsquo;s documentation. Dose, frequency and duration are left blank for
            the prescriber to fill in.
          </p>

          <datalist id="rx-medicines">
            {MEDICINE_OPTIONS.map((o) => (
              <option key={o.label} value={o.label} />
            ))}
          </datalist>

          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-greige-300 px-4 py-6 text-center text-sm text-greige-500 dark:border-white/10 dark:text-greige-400">
              {visit ? 'No medicines were documented at this visit. Add one above.' : 'Choose a patient and visit to start.'}
            </p>
          ) : (
            <div className="space-y-3">
              {rows.map((row, i) => (
                <div
                  key={row.id}
                  className="grid gap-2 rounded-lg border border-greige-200 p-3 sm:grid-cols-12 dark:border-white/10"
                >
                  <div className="sm:col-span-4">
                    <label htmlFor={`rx-med-${row.id}`} className="mb-0.5 block text-[11px] font-medium text-greige-500">
                      {i + 1}. Medicine
                    </label>
                    <input
                      id={`rx-med-${row.id}`}
                      list="rx-medicines"
                      value={row.medicine}
                      onChange={(e) => updateRow(row.id, 'medicine', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor={`rx-dose-${row.id}`} className="mb-0.5 block text-[11px] font-medium text-greige-500">
                      Dose
                    </label>
                    <input
                      id={`rx-dose-${row.id}`}
                      value={row.dose}
                      onChange={(e) => updateRow(row.id, 'dose', e.target.value)}
                      placeholder="1 tablet"
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor={`rx-freq-${row.id}`} className="mb-0.5 block text-[11px] font-medium text-greige-500">
                      Frequency
                    </label>
                    <select
                      id={`rx-freq-${row.id}`}
                      value={row.frequency}
                      onChange={(e) => updateRow(row.id, 'frequency', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Choose…</option>
                      {FREQUENCIES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor={`rx-dur-${row.id}`} className="mb-0.5 block text-[11px] font-medium text-greige-500">
                      Duration
                    </label>
                    <input
                      id={`rx-dur-${row.id}`}
                      value={row.duration}
                      onChange={(e) => updateRow(row.id, 'duration', e.target.value)}
                      placeholder="30 days"
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => setRows((rs) => rs.filter((r) => r.id !== row.id))}
                      aria-label={`Remove medicine ${i + 1}`}
                      className="rounded-lg p-2 text-greige-400 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="sm:col-span-12">
                    <input
                      aria-label={`Instructions for medicine ${i + 1}`}
                      value={row.instructions}
                      onChange={(e) => updateRow(row.id, 'instructions', e.target.value)}
                      placeholder="Instructions, e.g. after food"
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 border-t border-greige-100 pt-5 sm:grid-cols-3 dark:border-white/10">
          <div className="sm:col-span-2">
            <label htmlFor="rx-advice" className={labelClass}>
              Advice
            </label>
            <textarea
              id="rx-advice"
              rows={2}
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              placeholder="e.g. Continue home BP log"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="rx-follow" className={labelClass}>
              Review on
            </label>
            <input id="rx-follow" type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-greige-100 pt-4 dark:border-white/10">
          {!canPrint && (
            <p className="text-xs text-greige-500 dark:text-greige-400">
              {prescriber.name.trim() ? 'Add at least one medicine to print.' : 'Enter the prescriber name to print.'}
            </p>
          )}
          <button
            type="button"
            onClick={handlePrint}
            disabled={!canPrint}
            className="inline-flex items-center gap-2 rounded-lg bg-olive-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-olive-600 dark:hover:bg-olive-500"
          >
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      {patient && (
        <div className="print:hidden">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-greige-700 dark:text-greige-300">
            <FileSignature className="h-4 w-4 text-olive-700 dark:text-olive-400" />
            Preview
          </h2>
        </div>
      )}

      {patient && (
        <article
          id="printable-rx"
          className="mx-auto max-w-3xl rounded-lg border border-greige-200 bg-white px-10 py-9 text-greige-900 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none dark:border-white/10"
        >
          <div className="rx-letterhead flex items-end justify-between gap-6 border-b-2 border-olive-700 pb-3">
            <div>
              <p className="font-display text-xl font-bold text-olive-800">{prescriber.clinic || 'Clinic name'}</p>
              <p className="mt-0.5 text-sm font-medium">{prescriber.name || 'Prescriber name'}</p>
              {prescriber.credentials && <p className="text-xs text-greige-600">{prescriber.credentials}</p>}
              {prescriber.registration && <p className="text-xs text-greige-600">Reg. no. {prescriber.registration}</p>}
            </div>
            <div className="text-right">
              <p className="text-xs text-greige-500">Prescription</p>
              <p className="text-sm font-medium">{formatDate(today)}</p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
            <div className="col-span-2">
              <dt className="text-[11px] text-greige-500">Patient</dt>
              <dd className="font-semibold">{shortName(patient.full_name)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-greige-500">Patient ID</dt>
              <dd className="font-medium">{patient.patient_id}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-greige-500">Age / Sex</dt>
              <dd className="font-medium">
                {age !== null ? `${age} y` : '—'}
                {patient.sex ? ` / ${patient.sex}` : ''}
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-4">
              <dt className="text-[11px] text-greige-500">Allergies</dt>
              <dd className={`font-semibold ${allergies.length ? 'text-rose-700' : 'text-greige-700'}`}>
                {allergies.length ? allergies.join(', ') : 'None documented'}
              </dd>
            </div>
          </dl>

          <p className="mt-6 font-display text-3xl font-bold leading-none text-olive-800" aria-hidden="true">
            &#8478;
          </p>

          <table className="mt-3 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-greige-300 text-left text-[11px] text-greige-500">
                <th className="w-6 py-1.5 pr-2 font-medium">#</th>
                <th className="py-1.5 pr-3 font-medium">Medicine</th>
                <th className="py-1.5 pr-3 font-medium">Dose</th>
                <th className="py-1.5 pr-3 font-medium">Frequency</th>
                <th className="py-1.5 font-medium">Duration</th>
              </tr>
            </thead>
            <tbody>
              {filledRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-greige-400">
                    No medicines added
                  </td>
                </tr>
              )}
              {filledRows.map((r, i) => (
                <tr key={r.id} className="rx-row border-b border-greige-200 align-top">
                  <td className="py-2 pr-2 text-greige-500">{i + 1}</td>
                  <td className="py-2 pr-3">
                    <span className="font-semibold">{r.medicine.trim()}</span>
                    {r.instructions.trim() && <span className="block text-xs text-greige-600">{r.instructions.trim()}</span>}
                  </td>
                  <td className="py-2 pr-3">{r.dose.trim() || '—'}</td>
                  <td className="py-2 pr-3">{r.frequency || '—'}</td>
                  <td className="py-2">{r.duration.trim() || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {(advice.trim() || followUp) && (
            <div className="mt-5 space-y-1.5 text-sm">
              {advice.trim() && (
                <p>
                  <span className="text-greige-500">Advice: </span>
                  {advice.trim()}
                </p>
              )}
              {followUp && (
                <p>
                  <span className="text-greige-500">Review on: </span>
                  <span className="font-medium">{formatDate(followUp)}</span>
                </p>
              )}
            </div>
          )}

          <div className="rx-sign mt-14 flex justify-end">
            <div className="w-56 border-t border-greige-400 pt-1.5 text-center">
              <p className="text-sm font-medium">{prescriber.name || 'Prescriber name'}</p>
              <p className="text-[11px] text-greige-500">Signature and stamp</p>
            </div>
          </div>

          <p className="mt-8 border-t border-greige-200 pt-2 text-[10px] leading-relaxed text-greige-500">
            Prepared in ContinuityPlus
            {visit ? ` from the ${formatDate(visit.visit_date || visit.recorded_at)} visit (${visit.visit_id})` : ''}.
            Synthetic patient record: specimen only, not valid for dispensing.
          </p>
        </article>
      )}

      <div className="print:hidden">
        <SafetyNotice />
      </div>
    </div>
  )
}
