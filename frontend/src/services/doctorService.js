import api from './api'

export async function getDoctors() {
  const response = await api.get('/doctors')
  return response.data
}

export async function getDoctor(doctorId) {
  const response = await api.get(`/doctors/${encodeURIComponent(doctorId)}`)
  return response.data
}

export async function createDoctor(payload) {
  const response = await api.post('/doctors', payload)
  return response.data
}

export async function updateDoctor(doctorId, payload) {
  const response = await api.patch(`/doctors/${encodeURIComponent(doctorId)}`, payload)
  return response.data
}
