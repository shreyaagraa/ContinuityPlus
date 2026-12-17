import api from './api'

export async function loadDemoData() {
  const response = await api.post('/demo/load')
  return response.data
}

export async function resetDemoData() {
  const response = await api.post('/demo/reset')
  return response.data
}
