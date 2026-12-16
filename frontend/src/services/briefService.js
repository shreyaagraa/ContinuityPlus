import api from './api'

export async function generateBrief(payload) {
  const response = await api.post('/briefs', payload)
  return response.data
}
