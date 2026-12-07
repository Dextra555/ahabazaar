const HEX_COLOR = /^#[0-9a-fA-F]{6}$/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DEFAULT_TIME_ZONE = 'Europe/London'

function invalid(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_CAMPAIGN'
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

function parseBoolean(value, field, fallback) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw invalid(`${field} must be a boolean.`)
  return value
}

function parseImageUrl(value, field) {
  const imageUrl = cleanText(value ?? '', field, 2048)
  if (!imageUrl) return null

  try {
    const parsed = new URL(imageUrl)
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol')
  } catch {
    if (!imageUrl.startsWith('/') || imageUrl.startsWith('//')) {
      throw invalid(`${field} must be an HTTP, HTTPS, or site-relative URL.`)
    }
  }
  return imageUrl
}

function parseProductIds(value) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 100) {
    throw invalid('Product selections must be an array of at most 100 product ids.')
  }
  const productIds = value.map((id) => {
    if (typeof id !== 'string' || !id.trim() || id.trim().length > 30) {
      throw invalid('Each selected product id must contain between 1 and 30 characters.')
    }
    return id.trim()
  })
  if (new Set(productIds).size !== productIds.length) {
    throw invalid('A product may only be selected once per campaign.')
  }
  return productIds
}

function parseCampaignBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('A campaign object is required.')
  }

  const name = cleanText(body.name, 'Name', 150, { required: true })
  const slug = cleanText(body.slug, 'Slug', 191, { required: true })
  if (!SLUG.test(slug)) {
    throw invalid('Slug may contain lowercase letters, numbers, and hyphens.')
  }

  const startsAt = new Date(body.startsAt)
  const endsAt = new Date(body.endsAt)
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime())) {
    throw invalid('Campaign start and end dates must be valid.')
  }
  if (endsAt <= startsAt) {
    throw invalid('Campaign end must be later than its start.')
  }

  const colors = {}
  for (const field of ['primaryColor', 'accentColor', 'backgroundColor']) {
    if (typeof body[field] !== 'string' || !HEX_COLOR.test(body[field])) {
      throw invalid(`${field} must be a six-digit hex color.`)
    }
    colors[field] = body[field].toLowerCase()
  }

  const sortOrder = Number(body.sortOrder)
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000) {
    throw invalid('Sort order must be a whole number between 0 and 100000.')
  }

  const timeZone = cleanText(
    body.timeZone ?? DEFAULT_TIME_ZONE,
    'Time zone',
    100,
    { required: true },
  )
  try {
    new Intl.DateTimeFormat('en', { timeZone }).format(new Date())
  } catch {
    throw invalid('Time zone must be a supported IANA time-zone name.')
  }

  let discountPercent = null
  if (body.discountPercent !== undefined && body.discountPercent !== null && body.discountPercent !== '') {
    discountPercent = Number(body.discountPercent)
    if (!Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent > 100) {
      throw invalid('Discount percent must be greater than 0 and no more than 100.')
    }
  }

  return {
    name,
    slug,
    themeKey: cleanText(body.themeKey, 'Theme key', 50, { required: true }),
    festivalCategory: cleanText(
      body.festivalCategory ?? 'General',
      'Festival category',
      100,
      { required: true },
    ),
    region: cleanText(body.region ?? 'International', 'Region', 100, { required: true }),
    timeZone,
    startsAt,
    endsAt,
    enabled: parseBoolean(body.enabled, 'Enabled', false),
    sortOrder,
    ...colors,
    heroTitle: cleanText(body.heroTitle, 'Hero title', 255, { required: true }),
    heroSubtitle: cleanText(body.heroSubtitle ?? '', 'Hero subtitle', 10000),
    heroImageUrl: parseImageUrl(body.heroImageUrl, 'Hero image URL'),
    heroMobileImageUrl: parseImageUrl(body.heroMobileImageUrl, 'Mobile hero image URL'),
    heroCtaLabel: cleanText(body.heroCtaLabel ?? 'Shop the edit', 'Button label', 80, { required: true }),
    offerLabel: cleanText(body.offerLabel ?? '', 'Offer label', 120),
    discountCode: cleanText(body.discountCode ?? '', 'Discount code', 100),
    discountPercent,
    collectionCategorySlug: cleanText(
      body.collectionCategorySlug ?? '',
      'Collection category slug',
      191,
    ),
    popupEnabled: parseBoolean(body.popupEnabled, 'Popup enabled', true),
    popupTitle: cleanText(body.popupTitle ?? '', 'Popup title', 150),
    popupDescription: cleanText(body.popupDescription ?? '', 'Popup description', 10000),
    popupImageUrl: parseImageUrl(body.popupImageUrl, 'Popup image URL'),
    popupCtaLabel: cleanText(body.popupCtaLabel ?? 'Shop Now', 'Popup button label', 80, { required: true }),
    promotionalImageUrl: parseImageUrl(body.promotionalImageUrl, 'Promotional image URL'),
    animationEnabled: parseBoolean(body.animationEnabled, 'Animation enabled', true),
    productIds: parseProductIds(body.productIds),
  }
}

module.exports = { parseCampaignBody }
