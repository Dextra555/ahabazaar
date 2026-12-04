function invalid(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_CATALOG_INPUT'
  return error
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function requiredText(value, name, maximumLength) {
  if (typeof value !== 'string') {
    throw invalid(`${name} is required.`)
  }
  const text = value.trim()
  if (!text || text.length > maximumLength) {
    throw invalid(`${name} must contain between 1 and ${maximumLength} characters.`)
  }
  return text
}

function optionalText(value, name, maximumLength) {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  if (typeof value !== 'string' || value.trim().length > maximumLength) {
    throw invalid(`${name} must be no longer than ${maximumLength} characters.`)
  }
  return value.trim() || null
}

function makeSlug(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function parseSlug(value, name, fallback) {
  const slug = value === undefined || value === '' ? makeSlug(fallback) : value
  if (
    typeof slug !== 'string' ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    slug.length > 191
  ) {
    throw invalid(`${name} must contain lowercase letters, numbers, and hyphens.`)
  }
  return slug
}

function optionalUrl(value, name) {
  const text = optionalText(value, name, 2048)
  if (text === undefined || text === null) return text
  if (text.startsWith('/')) return text

  let url
  try {
    url = new URL(text)
  } catch {
    throw invalid(`${name} must be a valid HTTP or HTTPS URL.`)
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw invalid(`${name} must be a valid HTTP or HTTPS URL.`)
  }
  return text
}

function parseBoolean(value, name, fallback) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw invalid(`${name} must be a boolean.`)
  return value
}

function parseInteger(value, name, { nullable = false, maximum = 4294967295 } = {}) {
  if (value === undefined) return undefined
  if (nullable && (value === null || value === '')) return null
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(number) || number < 0 || number > maximum) {
    throw invalid(`${name} must be a whole number from 0 to ${maximum}.`)
  }
  return number
}

function parsePrice(value, name, { nullable = false } = {}) {
  if (value === undefined) return undefined
  if (nullable && (value === null || value === '')) return null
  const text = typeof value === 'number' ? String(value) : value
  if (
    typeof text !== 'string' ||
    !/^\d+(?:\.\d{1,2})?$/.test(text.trim()) ||
    !Number.isFinite(Number(text))
  ) {
    throw invalid(`${name} must be a non-negative amount with up to 2 decimals.`)
  }
  return Number(text).toFixed(2)
}

function parseIds(value, name) {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) throw invalid(`${name} must be an array.`)
  const ids = value.map((id) => {
    if (typeof id !== 'string' || !id.trim() || id.length > 30) {
      throw invalid(`${name} contains an invalid id.`)
    }
    return id.trim()
  })
  if (new Set(ids).size !== ids.length) {
    throw invalid(`${name} must not contain duplicate ids.`)
  }
  return ids
}

function parseCategoryBody(body, { partial = false } = {}) {
  if (!isRecord(body)) throw invalid('Category input must be an object.')

  const name = body.name === undefined && partial
    ? undefined
    : requiredText(body.name, 'name', 150)
  const slug = body.slug === undefined && partial
    ? undefined
    : parseSlug(body.slug, 'slug', name || '')
  const description = optionalText(body.description, 'description', 60000)
  const imageUrl = optionalUrl(body.imageUrl, 'imageUrl')
  const parentId = body.parentId === undefined
    ? undefined
    : body.parentId === null || body.parentId === ''
      ? null
      : requiredText(body.parentId, 'parentId', 30)
  const sortOrder = parseInteger(body.sortOrder, 'sortOrder', {
    maximum: 100000,
  })
  const isActive = parseBoolean(body.isActive, 'isActive', undefined)

  return {
    ...(name !== undefined ? { name } : {}),
    ...(slug !== undefined ? { slug } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(imageUrl !== undefined ? { imageUrl } : {}),
    ...(parentId !== undefined ? { parentId } : {}),
    ...(sortOrder !== undefined ? { sortOrder } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
  }
}

function parseVariant(value, index) {
  if (!isRecord(value)) throw invalid(`variants[${index}] must be an object.`)
  const name = requiredText(value.name, `variants[${index}].name`, 150)
  const sku = requiredText(value.sku, `variants[${index}].sku`, 100)
  const price = parsePrice(value.price, `variants[${index}].price`)
  if (price === undefined) {
    throw invalid(`variants[${index}].price is required.`)
  }
  const compareAtPrice = parsePrice(value.compareAtPrice, `variants[${index}].compareAtPrice`, {
    nullable: true,
  })
  if (compareAtPrice !== null && Number(compareAtPrice) < Number(price)) {
    throw invalid(`variants[${index}].compareAtPrice must not be less than its price.`)
  }
  const id = value.id === undefined
    ? undefined
    : requiredText(value.id, `variants[${index}].id`, 30)
  const stockOnHand = parseInteger(value.stockOnHand, `variants[${index}].stockOnHand`, {
    nullable: true,
  })
  const weightGrams = parseInteger(value.weightGrams, `variants[${index}].weightGrams`, {
    nullable: true,
  })
  const isActive = parseBoolean(value.isActive, `variants[${index}].isActive`, true)

  return {
    ...(id ? { id } : {}),
    name,
    sku,
    price,
    compareAtPrice: compareAtPrice === undefined ? null : compareAtPrice,
    ...(stockOnHand !== undefined ? { stockOnHand } : {}),
    ...(weightGrams !== undefined ? { weightGrams } : {}),
    isActive,
  }
}

function parseImages(value) {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.length > 20) {
    throw invalid('imageUrls must be an array with no more than 20 URLs.')
  }
  const urls = value.map((url, index) =>
    requiredText(url, `imageUrls[${index}]`, 2048),
  )
  return urls.map((url, index) => {
    const parsedUrl = optionalUrl(url, `imageUrls[${index}]`)
    if (!parsedUrl) throw invalid(`imageUrls[${index}] is required.`)
    return parsedUrl
  })
}

function parseProductBody(body, { partial = false } = {}) {
  if (!isRecord(body)) throw invalid('Product input must be an object.')

  const name = body.name === undefined && partial
    ? undefined
    : requiredText(body.name, 'name', 255)
  const slug = body.slug === undefined && partial
    ? undefined
    : parseSlug(body.slug, 'slug', name || '')
  const description = optionalText(body.description, 'description', 65535)
  const brand = optionalText(body.brand, 'brand', 150)
  const status = body.status
  if (
    status !== undefined &&
    !['DRAFT', 'ACTIVE', 'ARCHIVED'].includes(status)
  ) {
    throw invalid('status must be DRAFT, ACTIVE, or ARCHIVED.')
  }
  const isFeatured = parseBoolean(body.isFeatured, 'isFeatured', undefined)
  const categoryIds = parseIds(body.categoryIds, 'categoryIds')
  const imageUrls = parseImages(body.imageUrls)
  let variants

  if (body.variants !== undefined) {
    if (!Array.isArray(body.variants) || body.variants.length > 50) {
      throw invalid('variants must be an array with no more than 50 entries.')
    }
    variants = body.variants.map(parseVariant)
    if (!partial && variants.length === 0) {
      throw invalid('At least one product variant is required.')
    }
    const ids = variants.map((variant) => variant.id).filter(Boolean)
    const skus = variants.map((variant) => variant.sku.toLowerCase())
    if (new Set(ids).size !== ids.length) {
      throw invalid('variants must not contain duplicate ids.')
    }
    if (new Set(skus).size !== skus.length) {
      throw invalid('variants must not contain duplicate SKUs.')
    }
  } else if (!partial) {
    throw invalid('At least one product variant is required.')
  }
  if (
    status === 'ACTIVE' &&
    variants &&
    !variants.some((variant) => variant.isActive)
  ) {
    throw invalid('An active product must have at least one active variant.')
  }

  return {
    ...(name !== undefined ? { name } : {}),
    ...(slug !== undefined ? { slug } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(brand !== undefined ? { brand } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(isFeatured !== undefined ? { isFeatured } : {}),
    ...(categoryIds !== undefined ? { categoryIds } : {}),
    ...(imageUrls !== undefined ? { imageUrls } : {}),
    ...(variants !== undefined ? { variants } : {}),
  }
}

module.exports = {
  invalid,
  parseCategoryBody,
  parseProductBody,
}
