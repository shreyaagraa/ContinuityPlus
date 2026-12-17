import axios from 'axios'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.response.use(undefined, async (error) => {
  const config = error.config
  if (error.code === 'ERR_NETWORK' && !config._retried) {
    config._retried = true
    await new Promise((r) => setTimeout(r, 1500))
    return api(config)
  }
  return Promise.reject(error)
})

/**
 * Normalize Axios errors into clear, user-friendly messages without hiding backend failures.
 */
export function extractApiError(error) {
  if (!error) {
    return { message: 'An unexpected error occurred.', isNetworkError: false }
  }

  if (error.code === 'ERR_NETWORK' || !error.response) {
    return {
      message: `Unable to reach the ContinuityPlus backend at ${API_BASE_URL}. Please ensure the FastAPI server is running.`,
      isNetworkError: true,
    }
  }

  const { status, data } = error.response
  let detail = data?.detail

  if (Array.isArray(detail)) {
    detail = detail
      .map((item) => {
        const loc = Array.isArray(item.loc) ? item.loc.slice(1).join('.') : ''
        return loc ? `${loc}: ${item.msg}` : item.msg
      })
      .join('; ')
  } else if (typeof detail === 'object' && detail !== null) {
    detail = JSON.stringify(detail)
  }

  return {
    message: detail || `Request failed with status ${status}.`,
    status,
    isNetworkError: false,
  }
}

export async function checkHealth() {
  const response = await api.get('/health')
  return response.data
}

export default api
