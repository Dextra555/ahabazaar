function invalid(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_HOMEPAGE_BANNER'
  return error
}

function cleanText(value, field, maxLength, { required = false } = {}) {
  if (typeof value !== 'string') throw invalid(`${field} must be a string.`)
  const cleaned = value.trim()
  if (required && !cleaned) throw invalid(`${field} is required.`)
  if (cleaned.length > maxLength) {
    throw invalid(`${field} must be ${maxLength} characters or fewer.`)
  }
  return cleaned || null
}

function parseUrl(value, field, { required = false, allowFragment = false } = {}) {
  const url = cleanText(value ?? '', field, 2048, { required })
  if (!url) return null

  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol')
  } catch {
    const validSitePath = url.startsWith('/') && !url.startsWith('//')
    const validFragment = allowFragment && /^#[a-zA-Z][\w-]*$/.test(url)
    if (!validSitePath && !validFragment) {
      throw invalid(`${field} must be an HTTP, HTTPS, site-relative, or allowed fragment URL.`)
    }
  }
  return url
}

function parseHomepageBannerBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('A homepage banner object is required.')
  }

  const sortOrder = Number(body.sortOrder ?? 0)
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000) {
    throw invalid('Display order must be a whole number between 0 and 100000.')
  }
  if (body.enabled !== undefined && typeof body.enabled !== 'boolean') {
    throw invalid('Enabled must be a boolean.')
  }

  return {
    name: cleanText(body.name, 'Banner name', 150, { required: true }),
    imageUrl: parseUrl(body.imageUrl, 'Banner image URL', { required: true }),
    mobileImageUrl: parseUrl(body.mobileImageUrl, 'Mobile banner image URL'),
    altText: cleanText(body.altText ?? '', 'Alternative text', 255),
    linkUrl: parseUrl(body.linkUrl, 'Banner link URL', { allowFragment: true }),
    enabled: body.enabled ?? true,
    sortOrder,
  }
}

module.exports = { parseHomepageBannerBody }
