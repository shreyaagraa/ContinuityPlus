import api from './api'

export async function getPatients() {
  const response = await api.get('/patients')
  return response.data
}

export async function getPatient(patientId) {
  const response = await api.get(`/patients/${encodeURIComponent(patientId)}`)
  return response.data
}

// The ID the next registration will most likely receive; the server assigns the real one on save.
export async function getNextPatientId() {
  const response = await api.get('/patients/next-id')
  return response.data?.patient_id
}

export async function createPatient(payload) {
  const response = await api.post('/patients', payload)
  return response.data
}

export async function updatePatient(patientId, payload) {
  const response = await api.patch(`/patients/${encodeURIComponent(patientId)}`, payload)
  return response.data
}
