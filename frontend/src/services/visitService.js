import api from './api'

export async function getPatientVisits(patientId) {
  const response = await api.get(`/visits/${encodeURIComponent(patientId)}`)
  return response.data
}

export async function createVisit(payload) {
  const response = await api.post('/visits', payload)
  return response.data
}
