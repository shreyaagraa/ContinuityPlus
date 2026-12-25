import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BrainCircuit, CheckCircle2, ClipboardPlus } from 'lucide-react'
import { extractApiError } from '../services/api'
import { getPatients } from '../services/patientService'
import { getDoctors } from '../services/doctorService'
import { createVisit } from '../services/visitService'
import { useActivityLog } from '../contexts/ActivityLogContext'
import { labelFromList } from '../utils/patientLabel'
import { isoDate } from '../utils/relativeTime'
import BackendErrorBanner from '../components/BackendErrorBanner'
import MedicationInput from '../components/MedicationInput'
import PatientSelector from '../components/PatientSelector'
import SafetyNotice from '../components/SafetyNotice'

const LAST_DOCTOR_KEY = 'continuityplus-last-doctor'

function readLastDoctor() {
  try {
    return localStorage.getItem(LAST_DOCTOR_KEY) || ''
  } catch {
    return ''
  }
}

function parseCsvList(raw) {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function RecordVisitPage() {
  const [searchParams] = useSearchParams()
  const initialPatientId = searchParams.get('patientId') || ''

  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [patientsError, setPatientsError] = useState('')

  const [patientId, setPatientId] = useState(initialPatientId)
  const [doctors, setDoctors] = useState([])
  const [doctorsLoaded, setDoctorsLoaded] = useState(false)
  // The doctor is, in order: the one picked here (or passed in ?doctorId= from a doctor's profile),
  // else the selected patient's attending doctor, else the last doctor used on this device.
  // null means nothing has been picked yet; '' means "Not recorded" was picked on purpose.
  const [doctorChoice, setDoctorChoice] = useState(() => searchParams.get('doctorId'))
  const [lastDoctorId] = useState(readLastDoctor)
  const [visitDate, setVisitDate] = useState(() => isoDate(new Date()))
  const [visitType, setVisitType] = useState('follow-up')
  const [chiefComplaint, setChiefComplaint] = useState('')
  const [subjectiveNotes, setSubjectiveNotes] = useState('')
  const [familyConcerns, setFamilyConcerns] = useState('')
  const [objectiveNotes, setObjectiveNotes] = useState('')
  const [medicationsReviewed, setMedicationsReviewed] = useState('')
  const [allergiesReviewed, setAllergiesReviewed] = useState('')
  const [labsOrTests, setLabsOrTests] = useState('')
  const [documentedPlan, setDocumentedPlan] = useState('')
  const [missingInformation, setMissingInformation] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [savedResponse, setSavedResponse] = useState(null)
  const { addLog } = useActivityLog()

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

  const loadPatients = () => {
    setLoadingPatients(true)
    setPatientsError('')
    fetchPatients()
  }

  useEffect(() => {
    fetchPatients()
  }, [fetchPatients])

  useEffect(() => {
    getDoctors()
      .then((data) => setDoctors(data?.doctors || []))
      .catch(() => setDoctors([]))
      .finally(() => setDoctorsLoaded(true))
  }, [])

  const selectedPatient = patients.find((p) => p.patient_id === patientId) || null
  const attendingId = selectedPatient?.attending_doctor_id || ''
  const doctorId = doctorChoice ?? (attendingId || lastDoctorId)
  // A remembered doctor may no longer exist (e.g. after Reset Demo Data); treat that as "not recorded".
  const selectedDoctor = doctors.find((d) => d.doctor_id === doctorId) || null
  const usingAttending = doctorChoice === null && Boolean(attendingId) && selectedDoctor?.doctor_id === attendingId

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    setSavedResponse(null)

    if (!patientId.trim()) {
      setSubmitError('Please select or enter a synthetic patient ID before recording a visit.')
      return
    }

    setSubmitting(true)
    try {
      const combinedSubjectiveParts = []
      if (subjectiveNotes.trim()) combinedSubjectiveParts.push(subjectiveNotes.trim())
      if (familyConcerns.trim()) {
        combinedSubjectiveParts.push(`Family concerns: ${familyConcerns.trim()}`)
      }

      const payload = {
        patient_id: patientId.trim(),
        doctor_id: selectedDoctor?.doctor_id || null,
        visit_date: visitDate || null,
        visit_type: visitType,
        chief_complaint: chiefComplaint.trim(),
        subjective_notes:
          combinedSubjectiveParts.length > 0 ? combinedSubjectiveParts.join(' ') : null,
        objective_notes: objectiveNotes.trim() || null,
        medications_reviewed: parseCsvList(medicationsReviewed),
        allergies_reviewed: parseCsvList(allergiesReviewed),
        labs_or_tests: parseCsvList(labsOrTests),
        documented_plan: documentedPlan.trim() || null,
        missing_information: parseCsvList(missingInformation),
      }

      const res = await createVisit(payload)
      setSavedResponse(res)
      try {
        if (selectedDoctor) localStorage.setItem(LAST_DOCTOR_KEY, selectedDoctor.doctor_id)
        else localStorage.removeItem(LAST_DOCTOR_KEY)
      } catch {
        // Storage can be unavailable (private mode); the choice just isn't remembered.
      }
      const label = labelFromList(patients, patientId.trim())
      addLog(`Visit recorded for ${label} — ${chiefComplaint.trim()}`, 'visit_recorded', {
        action: 'Record Visit',
        patient: label,
        complaint: chiefComplaint.trim(),
        doctor: selectedDoctor ? `${selectedDoctor.full_name} (${selectedDoctor.doctor_id})` : 'Not recorded',
        type: visitType,
        plan: documentedPlan.trim() || 'None documented',
        pending: missingInformation.trim() || 'None',
      })

      setChiefComplaint('')
      setSubjectiveNotes('')
      setFamilyConcerns('')
      setObjectiveNotes('')
      setMedicationsReviewed('')
      setAllergiesReviewed('')
      setLabsOrTests('')
      setDocumentedPlan('')
      setMissingInformation('')
    } catch (err) {
      setSubmitError(extractApiError(err).message)
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass = 'w-full rounded-lg border border-greige-300 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none focus:ring-2 focus:ring-olive-600/20 dark:border-white/10 dark:bg-white/5 dark:text-white'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-greige-900 dark:text-white">Record Visit</h1>
        <p className="mt-1 text-sm text-greige-600 dark:text-greige-400">
          Document a synthetic visit and add it to the patient&rsquo;s history.
        </p>
      </div>

      <BackendErrorBanner
        message={patientsError}
        onRetry={loadPatients}
        retrying={loadingPatients}
      />

      <div className="rounded-xl border border-greige-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-ink-900">
        <PatientSelector
          patients={patients}
          value={patientId}
          onChange={(id) => {
            setPatientId(id)
            setSavedResponse(null)
            setSubmitError('')
          }}
          loading={loadingPatients}
          label="Patient Selection *"
        />
        {patientId && (
          <p className="mt-2.5 text-xs text-greige-600 dark:text-greige-400">
            Recording visit for{' '}
            <strong className="font-semibold text-olive-800 dark:text-olive-400">{labelFromList(patients, patientId)}</strong>
          </p>
        )}
      </div>

      {submitError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {submitError}
        </div>
      )}

      {savedResponse && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div className="flex-1">
              <p className="font-semibold">
                {savedResponse.message}
                {savedResponse.visit?.doctor_name && (
                  <span className="font-normal"> Attended by {savedResponse.visit.doctor_name}.</span>
                )}
              </p>
              {savedResponse.hindsight_retained ? (
                <p className="mt-1 flex items-start gap-1.5 text-xs text-emerald-800 dark:text-emerald-300">
                  <BrainCircuit className="mt-px h-3.5 w-3.5 shrink-0" />
                  <span>
                    Saved to Hindsight memory as{' '}
                    <code className="rounded bg-white/70 px-1 py-px font-mono text-[11px] dark:bg-white/10">
                      visit:{savedResponse.visit?.patient_id}:{savedResponse.visit?.visit_id}
                    </code>
                    . The next brief and chart answers for this patient will include it.
                  </span>
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                  Visit ID: {savedResponse.visit?.visit_id} • Saved for this session only: it could not be added to
                  patient memory, so briefs and chart answers may not include it.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to={`/patients/${encodeURIComponent(savedResponse.visit?.patient_id || patientId)}`}
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-600 dark:bg-ink-900 dark:text-emerald-300 dark:hover:bg-white/10"
                >
                  Open Profile
                </Link>
                {savedResponse.visit?.medications_reviewed?.length > 0 && (
                  <Link
                    to={`/prescriptions/new?patientId=${encodeURIComponent(savedResponse.visit.patient_id)}&visitId=${encodeURIComponent(savedResponse.visit.visit_id)}`}
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-600 dark:bg-ink-900 dark:text-emerald-300 dark:hover:bg-white/10"
                  >
                    Write Prescription
                  </Link>
                )}
                <Link
                  to={`/briefs?patientId=${encodeURIComponent(savedResponse.visit?.patient_id || patientId)}`}
                  className="rounded-lg bg-olive-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-olive-800 dark:bg-olive-600 dark:hover:bg-olive-500"
                >
                  Generate Brief
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-greige-200 bg-white p-6 shadow-2xs dark:border-white/10 dark:bg-ink-900"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Visit Date</label>
            <input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Visit Type</label>
            <select value={visitType} onChange={(e) => setVisitType(e.target.value)} className={`${inputClass} bg-white dark:bg-white/5`}>
              <option value="follow-up">Follow-up</option>
              <option value="intake">Intake</option>
              <option value="urgent">Urgent</option>
              <option value="telehealth">Telehealth</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <label htmlFor="visit-doctor" className="block text-xs font-semibold text-greige-700 dark:text-greige-300">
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
              id="visit-doctor"
              value={selectedDoctor ? doctorId : ''}
              onChange={(e) => setDoctorChoice(e.target.value)}
              disabled={!doctorsLoaded}
              className={`${inputClass} bg-white dark:bg-white/5`}
            >
              <option value="">{doctorsLoaded ? 'Not recorded' : 'Loading doctors...'}</option>
              {doctors.map((d) => (
                <option key={d.doctor_id} value={d.doctor_id}>
                  {d.full_name} · {d.specialty}
                </option>
              ))}
            </select>
            {usingAttending && (
              <p className="mt-1 text-[11px] text-greige-500 dark:text-greige-400">
                This patient&rsquo;s attending doctor
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Symptoms / Chief Complaint *</label>
          <input type="text" required value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} placeholder="e.g. Elevated blood sugar / Continued stomach discomfort" className={inputClass} />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Patient-Reported History & Medication Experiences (Subjective Notes)</label>
          <textarea rows={3} value={subjectiveNotes} onChange={(e) => setSubjectiveNotes(e.target.value)} placeholder="e.g. Previously prescribed metformin. Reports stomach discomfort after taking it." className={inputClass} />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Family Concerns (if documented)</label>
          <input type="text" value={familyConcerns} onChange={(e) => setFamilyConcerns(e.target.value)} placeholder="e.g. Daughter Priya expressed concerns about dietary habits" className={inputClass} />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Clinical Observations / Vitals (Objective Notes)</label>
          <textarea rows={2} value={objectiveNotes} onChange={(e) => setObjectiveNotes(e.target.value)} placeholder="Documented observations or vitals..." className={inputClass} />
        </div>

        <div>
          <label htmlFor="visit-medications" className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Medications Reviewed</label>
          <MedicationInput
            id="visit-medications"
            value={medicationsReviewed}
            onChange={setMedicationsReviewed}
            placeholder="Search by name or class, e.g. metformin or statin"
          />
          <p className="mt-1 text-[11px] text-greige-500 dark:text-greige-400">
            Pick from the list, or press Enter to add a medicine exactly as typed.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Allergies Reviewed (comma-separated)</label>
            <input type="text" value={allergiesReviewed} onChange={(e) => setAllergiesReviewed(e.target.value)} placeholder="e.g. none documented" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Labs or Tests (comma-separated)</label>
            <input type="text" value={labsOrTests} onChange={(e) => setLabsOrTests(e.target.value)} placeholder="e.g. HbA1c ordered" className={inputClass} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Follow-up & Clinician-Documented Plan</label>
            <textarea rows={2} value={documentedPlan} onChange={(e) => setDocumentedPlan(e.target.value)} placeholder="e.g. Dietary changes were discussed." className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-greige-700 dark:text-greige-300">Pending / Missing Information (comma-separated)</label>
            <textarea rows={2} value={missingInformation} onChange={(e) => setMissingInformation(e.target.value)} placeholder="e.g. HbA1c recheck remains pending" className={inputClass} />
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-greige-100 pt-4 dark:border-white/10">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-olive-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-olive-800 disabled:opacity-50 dark:bg-olive-600 dark:hover:bg-olive-500"
          >
            <ClipboardPlus className="h-4 w-4" />
            {submitting ? 'Saving visit...' : 'Save Visit'}
          </button>
        </div>
      </form>

      <SafetyNotice />
    </div>
  )
}
