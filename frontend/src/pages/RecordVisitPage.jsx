import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ClipboardPlus } from 'lucide-react'
import { extractApiError } from '../services/api'
import { getPatients } from '../services/patientService'
import { createVisit } from '../services/visitService'
import BackendErrorBanner from '../components/BackendErrorBanner'
import PatientSelector from '../components/PatientSelector'
import SafetyNotice from '../components/SafetyNotice'

function parseCsvList(raw) {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function getTodayIso() {
  return new Date().toISOString().slice(0, 10)
}

export default function RecordVisitPage() {
  const [searchParams] = useSearchParams()
  const initialPatientId = searchParams.get('patientId') || ''

  const [patients, setPatients] = useState([])
  const [loadingPatients, setLoadingPatients] = useState(true)
  const [patientsError, setPatientsError] = useState('')

  const [patientId, setPatientId] = useState(initialPatientId)
  const [visitDate, setVisitDate] = useState(getTodayIso())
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Record Clinical Visit</h1>
        <p className="mt-1 text-sm text-slate-600">
          Document synthetic visit observations and retain them in Hindsight patient memory.
        </p>
      </div>

      <BackendErrorBanner
        message={patientsError}
        onRetry={loadPatients}
        retrying={loadingPatients}
      />

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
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
          <p className="mt-2.5 text-xs text-slate-600">
            Recording visit for synthetic patient:{' '}
            <strong className="font-semibold text-teal-800">{patientId}</strong>
          </p>
        )}
      </div>

      {submitError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {submitError}
        </div>
      )}

      {savedResponse && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div className="flex-1">
              <p className="font-semibold">{savedResponse.message}</p>
              <p className="mt-0.5 text-xs text-emerald-800">
                Visit ID: {savedResponse.visit?.visit_id} • Hindsight retained:{' '}
                {savedResponse.hindsight_retained ? 'Yes' : 'No'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to={`/patients/${encodeURIComponent(savedResponse.visit?.patient_id || patientId)}`}
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  View Patient Timeline
                </Link>
                <Link
                  to={`/briefs?patientId=${encodeURIComponent(savedResponse.visit?.patient_id || patientId)}`}
                  className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Generate Pre-Visit Brief
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xs"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Visit Date
            </label>
            <input
              type="date"
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Visit Type
            </label>
            <select
              value={visitType}
              onChange={(e) => setVisitType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="follow-up">Follow-up</option>
              <option value="intake">Intake</option>
              <option value="urgent">Urgent</option>
              <option value="telehealth">Telehealth</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Symptoms / Chief Complaint *
          </label>
          <input
            type="text"
            required
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            placeholder="e.g. Elevated blood sugar / Continued stomach discomfort"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Patient-Reported History & Medication Experiences (Subjective Notes)
          </label>
          <textarea
            rows={3}
            value={subjectiveNotes}
            onChange={(e) => setSubjectiveNotes(e.target.value)}
            placeholder="e.g. Previously prescribed metformin. Reports stomach discomfort after taking it."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Family Concerns (if documented)
          </label>
          <input
            type="text"
            value={familyConcerns}
            onChange={(e) => setFamilyConcerns(e.target.value)}
            placeholder="e.g. Daughter Priya expressed concerns about dietary habits"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Clinical Observations / Vitals (Objective Notes)
          </label>
          <textarea
            rows={2}
            value={objectiveNotes}
            onChange={(e) => setObjectiveNotes(e.target.value)}
            placeholder="Documented observations or vitals..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Medications Reviewed (comma-separated)
            </label>
            <input
              type="text"
              value={medicationsReviewed}
              onChange={(e) => setMedicationsReviewed(e.target.value)}
              placeholder="e.g. metformin"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Allergies Reviewed (comma-separated)
            </label>
            <input
              type="text"
              value={allergiesReviewed}
              onChange={(e) => setAllergiesReviewed(e.target.value)}
              placeholder="e.g. none documented"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Labs or Tests (comma-separated)
            </label>
            <input
              type="text"
              value={labsOrTests}
              onChange={(e) => setLabsOrTests(e.target.value)}
              placeholder="e.g. HbA1c ordered"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Follow-up & Clinician-Documented Plan
            </label>
            <textarea
              rows={2}
              value={documentedPlan}
              onChange={(e) => setDocumentedPlan(e.target.value)}
              placeholder="e.g. Dietary changes were discussed."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Pending / Missing Information (comma-separated)
            </label>
            <textarea
              rows={2}
              value={missingInformation}
              onChange={(e) => setMissingInformation(e.target.value)}
              placeholder="e.g. HbA1c recheck remains pending"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
          >
            <ClipboardPlus className="h-4 w-4" />
            {submitting ? 'Retaining Visit in Hindsight...' : 'Save Visit & Retain Memory'}
          </button>
        </div>
      </form>

      <SafetyNotice />
    </div>
  )
}
