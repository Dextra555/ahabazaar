const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' }
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json'

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    credentials: 'include',
    body:
      body === undefined
        ? undefined
        : isFormData
          ? body
          : JSON.stringify(body),
    signal,
  })
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null

  if (!response.ok) {
    const error = new Error(
      payload?.error?.message || `Request failed with status ${response.status}.`,
    )
    error.status = response.status
    throw error
  }

  if (!payload) throw new Error('The server returned an invalid response.')
  return payload
}

export function apiGet(path, options) {
  return apiRequest(path, options)
}

export function resolveMediaUrl(url) {
  if (!url || !url.startsWith('/uploads/')) return url
  const origin =
    typeof window === 'undefined' ? 'http://localhost' : window.location.origin
  return new URL(url, new URL(apiBaseUrl, origin)).toString()
}
