import { useState } from 'react'
import { UserCheck } from 'lucide-react'

export default function PatientSelector({
  patients = [],
  value,
  onChange,
  loading = false,
  label = 'Select Synthetic Patient',
}) {
  const [manualId, setManualId] = useState('')

  const handleSelectChange = (e) => {
    const next = e.target.value
    onChange(next)
  }

  const handleManualSubmit = (e) => {
    e.preventDefault()
    const cleaned = manualId.trim()
    if (cleaned) {
      onChange(cleaned)
      setManualId('')
    }
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <UserCheck className="h-3.5 w-3.5 text-teal-700" />
          {label}
        </label>
        <select
          value={patients.some((p) => p.patient_id === value) ? value : ''}
          onChange={handleSelectChange}
          disabled={loading}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-100"
        >
          <option value="">
            {loading
              ? 'Loading registered patients...'
              : patients.length > 0
                ? 'Choose a registered patient...'
                : 'No session patients listed — enter ID on right'}
          </option>
          {patients.map((patient) => (
            <option key={patient.patient_id} value={patient.patient_id}>
              {patient.patient_id} — {patient.full_name}
            </option>
          ))}
        </select>
      </div>

      <form onSubmit={handleManualSubmit} className="flex items-end gap-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Or Enter Patient ID
          </label>
          <input
            type="text"
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            placeholder="e.g. P001"
            className="w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Load
        </button>
      </form>
    </div>
  )
}
