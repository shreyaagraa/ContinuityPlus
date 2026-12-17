import api from './api'

// Fired after demo data is loaded or reset so open list pages can refetch without a manual reload.
export const DATA_CHANGED_EVENT = 'continuityplus:data-changed'

export function notifyDataChanged() {
  window.dispatchEvent(new Event(DATA_CHANGED_EVENT))
}

export async function loadDemoData() {
  const response = await api.post('/demo/load')
  return response.data
}

export async function resetDemoData() {
  const response = await api.post('/demo/reset')
  return response.data
}
