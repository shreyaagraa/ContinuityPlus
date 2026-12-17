import { createContext, useCallback, useContext, useState } from 'react'

const ActivityLogContext = createContext(null)

const MAX_ENTRIES = 200
const STORAGE_KEY = 'continuityplus-activity-log'

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.slice(0, MAX_ENTRIES)
    }
  } catch {
    // corrupted — start fresh
  }
  return []
}

function saveToStorage(logs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs))
  } catch {
    // quota exceeded — silent
  }
}

export function ActivityLogProvider({ children }) {
  const [logs, setLogs] = useState(loadFromStorage)

  const addLog = useCallback((message, type = 'info', details = null) => {
    setLogs((prev) => {
      const entry = { id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, timestamp: new Date().toISOString(), message, type, ...(details ? { details } : {}) }
      const next = [entry, ...prev]
      const trimmed = next.length > MAX_ENTRIES ? next.slice(0, MAX_ENTRIES) : next
      saveToStorage(trimmed)
      return trimmed
    })
  }, [])

  const clearLogs = useCallback(() => {
    setLogs([])
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  return (
    <ActivityLogContext.Provider value={{ logs, addLog, clearLogs }}>
      {children}
    </ActivityLogContext.Provider>
  )
}

export function useActivityLog() {
  const ctx = useContext(ActivityLogContext)
  if (!ctx) throw new Error('useActivityLog must be used within ActivityLogProvider')
  return ctx
}
