// Follow-up statuses live on the Follow-ups page; visits only store the documented text.
// Every page that shows "pending" items must go through these helpers so the counts agree.

export const STATUS_LABELS = {
  pending: 'Pending',
  completed: 'Completed',
  not_applicable: 'Not applicable',
}

const keyOf = (visitId, description) => `${visitId}::${description}`

// Returns null when follow-ups couldn't be loaded; callers then treat every item as pending.
export function buildStatusMap(items) {
  if (!Array.isArray(items)) return null
  return new Map(items.map((item) => [keyOf(item.visit_id, item.description), item.status]))
}

export function statusOf(statusMap, visitId, description) {
  return statusMap?.get(keyOf(visitId, description)) || 'pending'
}

export function openItems(visit, statusMap) {
  return (visit.missing_information || []).filter(
    (description) => statusOf(statusMap, visit.visit_id, description) === 'pending'
  )
}
