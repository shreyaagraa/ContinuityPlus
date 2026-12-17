import api from './api'

export async function getFollowUps() {
  const response = await api.get('/follow-ups')
  return response.data
}

export async function updateFollowUpStatus(itemId, status) {
  const response = await api.patch(`/follow-ups/${itemId}`, { status })
  return response.data
}
