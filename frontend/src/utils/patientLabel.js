// Every patient reference outside a name heading reads "P001 (Ramesh Kumar)".
// The "(Synthetic)" suffix is dropped here to avoid double brackets; the app-wide badge already says so.

export function shortName(fullName) {
  return String(fullName || '')
    .replace(/\s*\(synthetic\)\s*$/i, '')
    .trim()
}

export function patientLabel(patientId, fullName) {
  const name = shortName(fullName)
  return name ? `${patientId} (${name})` : String(patientId || '')
}

export function labelFromList(patients, patientId) {
  return patientLabel(patientId, patients.find((p) => p.patient_id === patientId)?.full_name)
}
