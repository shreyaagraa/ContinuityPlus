import api from './api'

export async function askChart(payload) {
  const response = await api.post('/chat', payload)
  return response.data
}
