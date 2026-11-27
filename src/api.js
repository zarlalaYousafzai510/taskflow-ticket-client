const API_URL = (import.meta.env.VITE_API_BASE_URL || 'https://taskflow-api.wasmer.app/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

export async function request(path, { token, ...options } = {}) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiError('Could not reach the API. Check your connection and API URL.', 0)
  }

  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const firstFieldError = Object.values(body.errors || {}).flat()[0]
    throw new ApiError(firstFieldError || body.error || body.message || 'Request failed.', response.status, body.errors || {})
  }
  return body
}

export const api = {
  login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  register: (data) => request('/register', { method: 'POST', body: JSON.stringify(data) }),
  me: (token) => request('/user', { token }),
  tickets: (token) => request('/tickets', { token }),
  createTicket: (token, data) => request('/tickets', { token, method: 'POST', body: JSON.stringify(data) }),
  updateTicket: (token, id, data) => request(`/tickets/${id}`, { token, method: 'PUT', body: JSON.stringify(data) }),
  replyToTicket: (token, id, message) => request(`/tickets/${id}/reply`, { token, method: 'POST', body: JSON.stringify({ message }) }),
}
