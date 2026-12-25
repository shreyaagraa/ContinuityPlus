import api from './api'

export async function getMemoryStats() {
  const response = await api.get('/memory/stats')
  return response.data
}

export async function getPatientMemory(patientId) {
  const response = await api.get(`/memory/patients/${encodeURIComponent(patientId)}`)
  return response.data
}
