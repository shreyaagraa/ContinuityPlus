import { useEffect, useRef, useState } from 'react'
import { Search, UserCheck, X } from 'lucide-react'

export default function PatientSelector({
  patients = [],
  value,
  onChange,
  loading = false,
  label = 'Select Synthetic Patient',
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)
  const inputRef = useRef(null)

  const selectedPatient = patients.find((p) => p.patient_id === value)

  const filtered = patients.filter((p) => {
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return (
      p.patient_id.toLowerCase().includes(q) ||
      p.full_name.toLowerCase().includes(q) ||
      (p.conditions || []).some((c) => c.toLowerCase().includes(q)) ||
      (p.medications || []).some((m) => m.toLowerCase().includes(q)) ||
      (p.allergies || []).some((a) => a.toLowerCase().includes(q))
    )
  })

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelect = (patientId) => {
    onChange(patientId)
    setQuery('')
    setOpen(false)
  }

  const handleClear = () => {
    onChange('')
    setQuery('')
    inputRef.current?.focus()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <UserCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
        {label}
      </label>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <input
          ref={inputRef}
          type="text"
          value={open ? query : selectedPatient ? `${selectedPatient.patient_id} — ${selectedPatient.full_name}` : query}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!open) setOpen(true)
          }}
          onFocus={() => {
            setOpen(true)
            if (selectedPatient) setQuery('')
          }}
          onKeyDown={handleKeyDown}
          disabled={loading}
          placeholder={
            loading
              ? 'Loading patients...'
              : patients.length > 0
                ? 'Search by ID, name, condition, or medication...'
                : 'No patients registered — load demo data first'
          }
          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-9 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:disabled:bg-white/5"
        />
        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Selected patient preview */}
      {selectedPatient && !open && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          {(selectedPatient.conditions || []).length > 0 && (
            <span className="rounded-md bg-sky-50 px-2 py-0.5 font-medium text-sky-700 dark:bg-sky-500/10 dark:text-sky-400">
              {selectedPatient.conditions.join(', ')}
            </span>
          )}
          {(selectedPatient.allergies || []).length > 0 && (
            <span className="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
              Allergies: {selectedPatient.allergies.join(', ')}
            </span>
          )}
          {(selectedPatient.medications || []).length > 0 && (
            <span className="rounded-md bg-violet-50 px-2 py-0.5 font-medium text-violet-700 dark:bg-violet-500/10 dark:text-violet-400">
              {selectedPatient.medications.length} med{selectedPatient.medications.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      )}

      {/* Dropdown */}
      {open && (
        <ul className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-white/10 dark:bg-gray-900">
          {filtered.length === 0 ? (
            <li className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
              {patients.length === 0 ? 'No patients registered' : 'No matches found'}
            </li>
          ) : (
            filtered.map((p) => (
              <li key={p.patient_id}>
                <button
                  type="button"
                  onClick={() => handleSelect(p.patient_id)}
                  className={`flex w-full flex-col px-4 py-2.5 text-left transition hover:bg-teal-50 dark:hover:bg-teal-500/10 ${
                    p.patient_id === value ? 'bg-teal-50/50 dark:bg-teal-500/5' : ''
                  }`}
                >
                  <span className="text-sm font-medium text-slate-900 dark:text-white">
                    <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      {p.patient_id}
                    </span>
                    {p.full_name}
                  </span>
                  {((p.conditions || []).length > 0 || (p.allergies || []).length > 0) && (
                    <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {(p.conditions || []).join(', ')}
                      {(p.conditions || []).length > 0 && (p.allergies || []).length > 0 && ' · '}
                      {(p.allergies || []).length > 0 && `Allergies: ${p.allergies.join(', ')}`}
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
