const allowedSorts = new Set([
  'newest',
  'oldest',
  'name_asc',
  'name_desc',
  'price_asc',
  'price_desc',
  'best_selling',
])

function invalidQuery(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_QUERY'
  return error
}

function parseInteger(value, name, fallback, maximum) {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw invalidQuery(`${name} must be a positive integer.`)
  }

  const number = Number(value)
  if (number > maximum) {
    throw invalidQuery(`${name} must not exceed ${maximum}.`)
  }

  return number
}

function parsePrice(value, name) {
  if (value === undefined) return undefined
  if (
    typeof value !== 'string' ||
    value.trim() === '' ||
    !/^\d+(\.\d{1,2})?$/.test(value.trim())
  ) {
    throw invalidQuery(`${name} must be a non-negative amount with up to 2 decimals.`)
  }

  const number = Number(value)
  if (!Number.isFinite(number)) {
    throw invalidQuery(`${name} must be a valid amount.`)
  }

  return number
}

function parseText(value, name, maximumLength) {
  if (value === undefined) return undefined
  if (typeof value !== 'string') {
    throw invalidQuery(`${name} must be a string.`)
  }

  const text = value.trim()
  if (!text || text.length > maximumLength) {
    throw invalidQuery(`${name} must contain between 1 and ${maximumLength} characters.`)
  }

  return text
}

function parseProductQuery(query, defaultSort = 'newest') {
  const page = parseInteger(query.page, 'page', 1, 1000000)
  const limit = parseInteger(query.limit, 'limit', 12, 100)
  const search = parseText(query.search ?? query.q, 'search', 120)
  const category = parseText(query.category, 'category', 191)
  const minPrice = parsePrice(query.minPrice, 'minPrice')
  const maxPrice = parsePrice(query.maxPrice, 'maxPrice')
  const sort = query.sort === undefined ? defaultSort : parseText(query.sort, 'sort', 20)
  let onSale

  if (query.onSale !== undefined) {
    if (query.onSale !== 'true' && query.onSale !== 'false') {
      throw invalidQuery('onSale must be true or false.')
    }
    onSale = query.onSale === 'true'
  }

  if (!allowedSorts.has(sort)) {
    throw invalidQuery(`sort must be one of: ${Array.from(allowedSorts).join(', ')}.`)
  }
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw invalidQuery('minPrice must not exceed maxPrice.')
  }

  return { page, limit, search, category, minPrice, maxPrice, sort, onSale }
}

function parseCategoryQuery(query) {
  const page = parseInteger(query.page, 'page', 1, 1000000)
  const limit = parseInteger(query.limit, 'limit', 50, 100)
  const search = parseText(query.search ?? query.q, 'search', 120)

  return { page, limit, search }
}

function pagination(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  }
}

module.exports = {
  invalidQuery,
  pagination,
  parseCategoryQuery,
  parseProductQuery,
}
