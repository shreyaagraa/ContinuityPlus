import api from './api'

export async function getPatients() {
  const response = await api.get('/patients')
  return response.data
}

export async function getPatient(patientId) {
  const response = await api.get(`/patients/${encodeURIComponent(patientId)}`)
  return response.data
}

export async function createPatient(payload) {
  const response = await api.post('/patients', payload)
  return response.data
}
