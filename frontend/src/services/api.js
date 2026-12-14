const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export function resolveMediaUrl(url) {
  if (!url) return ''

  const apiBase = new URL(apiBaseUrl, window.location.origin)
  const apiOrigin = apiBase.origin
  const apiPath = apiBase.pathname.replace(/\/$/, '')
  const resolvedUrl = new URL(url, `${apiOrigin}${apiPath}/`)
  if (
    resolvedUrl.origin === apiOrigin &&
    resolvedUrl.pathname.startsWith('/uploads/')
  ) {
    resolvedUrl.pathname = `${apiPath}${resolvedUrl.pathname}`
  }
  if (!['http:', 'https:', 'blob:', 'data:'].includes(resolvedUrl.protocol)) {
    throw new TypeError('Media URLs must use HTTP, HTTPS, blob, or data URLs.')
  }
  return resolvedUrl.href
}

export async function apiRequest(path, { method = 'GET', body, signal, cache } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    credentials: 'include',
    cache,
    body: body === undefined ? undefined : JSON.stringify(body),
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

export async function apiUploadImage(file) {
  const body = new FormData()
  body.append('images', file)
  const response = await fetch(`${apiBaseUrl}/admin/images`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    credentials: 'include',
    body,
  })
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null
  if (!response.ok) {
    throw new Error(
      payload?.error?.message || `Image upload failed with status ${response.status}.`,
    )
  }
  const imageUrl = payload?.data?.[0]?.url
  if (typeof imageUrl !== 'string' || !imageUrl) {
    throw new Error('The server returned an invalid image upload response.')
  }
  return imageUrl
}

export async function apiUploadVendorImage(file) {
  const body = new FormData()
  body.append('images', file)
  const response = await fetch(`${apiBaseUrl}/vendor/products/images`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    credentials: 'include',
    body,
  })
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null
  if (!response.ok) {
    throw new Error(
      payload?.error?.message || `Image upload failed with status ${response.status}.`,
    )
  }
  const imageUrl = payload?.data?.[0]?.url
  if (typeof imageUrl !== 'string' || !imageUrl) {
    throw new Error('The server returned an invalid image upload response.')
  }
  return imageUrl
}

export async function apiUploadAvatar(file) {
  const body = new FormData()
  body.append('images', file)
  const response = await fetch(`${apiBaseUrl}/auth/avatar`, {
    method: 'PUT',
    credentials: 'include',
    body,
  })
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null
  if (!response.ok) {
    throw new Error(
      payload?.error?.message || `Profile image upload failed with status ${response.status}.`,
    )
  }
  if (!payload?.data) throw new Error('The server returned an invalid profile image response.')
  return payload.data
}

export async function apiRemoveAvatar() {
  const response = await fetch(`${apiBaseUrl}/auth/avatar`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null
  if (!response.ok) {
    throw new Error(
      payload?.error?.message || `Profile image removal failed with status ${response.status}.`,
    )
  }
  if (!payload?.data) throw new Error('The server returned an invalid profile image response.')
  return payload.data
}
