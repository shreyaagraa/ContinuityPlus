import api from './api'

export async function searchRecords(query, { limit = 6, signal } = {}) {
  const response = await api.get('/search', { params: { q: query, limit }, signal })
  return response.data
}
