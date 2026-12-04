const { prisma } = require('../config/database')

const publicApi = 'https://www.ahabazaar.co.uk/wp-json/wc/store/v1'
const perPage = 100
const requestDelayMs = 300

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function decodeHtmlEntities(value) {
  const named = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: ' ',
    quot: '"',
  }

  return value.replace(
    /&(#(?:x[\da-f]+|\d+)|amp|apos|gt|lt|nbsp|quot);/gi,
    (entity, code) => {
      if (code[0] !== '#') return named[code.toLowerCase()] || entity
      const isHex = code[1]?.toLowerCase() === 'x'
      const number = Number.parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10)
      if (!Number.isInteger(number) || number < 0 || number > 0x10ffff) return entity
      try {
        return String.fromCodePoint(number)
      } catch {
        return entity
      }
    },
  )
}

async function getPublicPage(path) {
  const response = await fetch(`${publicApi}${path}`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Aha Bazaar public catalog importer',
    },
  })

  if (!response.ok) {
    throw new Error(`Public catalog request failed with HTTP ${response.status}.`)
  }

  const data = await response.json()
  if (!Array.isArray(data)) {
    throw new Error('Public catalog returned an unexpected response shape.')
  }

  return {
    data,
    totalPages: Number(response.headers.get('X-WP-TotalPages') || 1),
    totalCount: Number(response.headers.get('X-WP-Total') || data.length),
  }
}

function publicImageUrl(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null
  } catch {
    return null
  }
}

function toMoney(minorAmount, minorUnit) {
  if (typeof minorAmount !== 'string' && typeof minorAmount !== 'number') {
    return null
  }
  const amount = Number(minorAmount) / 10 ** minorUnit
  return Number.isFinite(amount) && amount >= 0 ? amount.toFixed(2) : null
}

function stockQuantity(product) {
  const availability = product.stock_availability || product.stock
  const text = typeof availability?.text === 'string' ? availability.text.trim() : ''
  const match = text.match(/^(\d+)\s+in stock$/i)
  if (match) return Number(match[1])
  if (product.is_in_stock === false) return 0
  return null
}

function publicOptions(product) {
  return (product.attributes || [])
    .filter((attribute) => attribute.has_variations)
    .map((attribute) => ({
      name: decodeHtmlEntities(attribute.name || ''),
      values: (attribute.terms || [])
        .map((term) => decodeHtmlEntities(term.name || ''))
        .filter(Boolean),
    }))
}

function mapProduct(source, categoryIdBySlug, popularityRankById) {
  const name = decodeHtmlEntities(source.name || '').trim()
  const slug = typeof source.slug === 'string' ? source.slug.trim() : ''
  const sku = typeof source.sku === 'string' ? source.sku.trim() : ''
  const currencyCode = source.prices?.currency_code
  const minorUnit = Number(source.prices?.currency_minor_unit)
  const price = toMoney(source.prices?.price, minorUnit)

  if (
    !name ||
    name.length > 255 ||
    !slug ||
    slug.length > 191 ||
    !sku ||
    sku.length > 100
  ) return null
  if (currencyCode !== 'GBP' || !Number.isInteger(minorUnit) || minorUnit < 0 || minorUnit > 4) {
    return null
  }
  if (price === null) return null

  const range = source.prices?.price_range
  const publicRange = range
    ? {
        min: toMoney(range.min_amount, minorUnit),
        max: toMoney(range.max_amount, minorUnit),
      }
    : null
  const regularPrice = toMoney(source.prices?.regular_price, minorUnit)
  const compareAtPrice =
    source.type !== 'variable' &&
    source.on_sale === true &&
    regularPrice !== null &&
    Number(regularPrice) > Number(price)
      ? regularPrice
      : null
  const imageUrls = (source.images || [])
    .map((image) => ({
      url: publicImageUrl(image.src),
      altText: decodeHtmlEntities(image.alt || '').trim().slice(0, 255) || null,
    }))
    .filter((image) => image.url && image.url.length <= 2048)
    .slice(0, 20)
  const categoryIds = (source.categories || [])
    .map((category) => categoryIdBySlug.get(category.slug))
    .filter(Boolean)
  const brandName =
    typeof source.brands?.[0]?.name === 'string'
      ? decodeHtmlEntities(source.brands[0].name).trim()
      : null
  const observedStock = stockQuantity(source)
  const stockOnHand =
    observedStock !== null && observedStock <= 4294967295 ? observedStock : null

  return {
    name,
    slug,
    brand: brandName && brandName.length <= 150 ? brandName : null,
    sku,
    price,
    compareAtPrice,
    stockOnHand,
    isActive: true,
    categoryIds: Array.from(new Set(categoryIds)),
    imageUrls,
    variantName:
      source.type === 'variable'
        ? 'Displayed starting price'
        : name,
    variantAttributes: {
      source: 'public-woocommerce-store-api',
      sourceType: source.type || 'simple',
      ...(publicRange?.min !== null && publicRange?.max !== null
        ? { publicPriceRange: publicRange }
        : {}),
      ...(publicOptions(source).length
        ? { publicOptions: publicOptions(source) }
        : {}),
      ...(popularityRankById.has(String(source.id))
        ? { publicPopularityRank: popularityRankById.get(String(source.id)) }
        : {}),
    },
  }
}

async function loadCategories() {
  const first = await getPublicPage(`/products/categories?per_page=${perPage}&page=1`)
  const sourceCategories = [...first.data]
  for (let page = 2; page <= first.totalPages; page += 1) {
    await wait(requestDelayMs)
    const result = await getPublicPage(
      `/products/categories?per_page=${perPage}&page=${page}`,
    )
    sourceCategories.push(...result.data)
  }

  const existing = await prisma.category.findMany({
    select: { id: true, slug: true },
  })
  const idBySlug = new Map(existing.map((category) => [category.slug, category.id]))
  const categoryIdBySourceId = new Map()
  const createdSourceIds = new Set()
  let createdCount = 0

  for (const source of sourceCategories) {
    const name = decodeHtmlEntities(source.name || '').trim()
    if (!name || name.length > 150 || !source.slug) continue
    let id = idBySlug.get(source.slug)
    if (!id) {
      const imageUrl = publicImageUrl(source.image?.src)
      const category = await prisma.category.create({
        data: {
          name,
          slug: source.slug,
          imageUrl,
          isActive: true,
        },
        select: { id: true },
      })
      id = category.id
      idBySlug.set(source.slug, id)
      createdSourceIds.add(String(source.id))
      createdCount += 1
    }
    categoryIdBySourceId.set(String(source.id), id)
  }

  for (const source of sourceCategories) {
    const id = categoryIdBySourceId.get(String(source.id))
    const parentId = categoryIdBySourceId.get(String(source.parent))
    if (id && parentId && id !== parentId && createdSourceIds.has(String(source.id))) {
      await prisma.category.update({
        where: { id },
        data: { parentId },
      })
    }
  }

  return {
    categoryIdBySlug: idBySlug,
    sourceCategoryCount: sourceCategories.length,
    createdCount,
  }
}

async function importProduct(
  source,
  categoryIdBySlug,
  popularityRankById,
  existingSlugs,
  existingSkus,
) {
  const product = mapProduct(source, categoryIdBySlug, popularityRankById)
  if (!product) return 'unavailable'
  const skuKey = product.sku.toLowerCase()
  if (existingSlugs.has(product.slug)) {
    const existing = await prisma.product.findUnique({
      where: { slug: product.slug },
      include: { variants: { select: { id: true, sku: true, attributes: true } } },
    })
    const variant = existing?.variants.find(
      (record) =>
        record.sku.toLowerCase() === skuKey &&
        record.attributes?.sourceType === (source.type || 'simple'),
    )
    const publicPopularityRank = popularityRankById.get(String(source.id))
    if (
      variant &&
      Number.isInteger(publicPopularityRank) &&
      variant.attributes?.publicPopularityRank !== publicPopularityRank
    ) {
      await prisma.productVariant.update({
        where: { id: variant.id },
        data: {
          attributes: {
            ...variant.attributes,
            source: 'public-woocommerce-store-api',
            publicPopularityRank,
          },
        },
      })
    }
    return 'duplicate'
  }
  if (existingSkus.has(skuKey)) return 'duplicate'
  existingSlugs.add(product.slug)
  existingSkus.add(skuKey)

  const data = {
    name: product.name,
    slug: product.slug,
    brand: product.brand,
    status: 'ACTIVE',
    isFeatured: false,
    variants: {
      create: [{
        name: product.variantName,
        sku: product.sku,
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        attributes: product.variantAttributes,
        isActive: product.isActive,
        ...(product.stockOnHand !== null
          ? { inventory: { create: { stockOnHand: product.stockOnHand } } }
          : {}),
      }],
    },
  }

  if (product.categoryIds.length) {
    data.categories = {
      create: product.categoryIds.map((categoryId) => ({
        category: { connect: { id: categoryId } },
      })),
    }
  }
  if (product.imageUrls.length) {
    data.images = {
      create: product.imageUrls.map((image, sortOrder) => ({
        url: image.url,
        altText: image.altText,
        sortOrder,
        isPrimary: sortOrder === 0,
      })),
    }
  }

  await prisma.product.create({ data })
  return 'created'
}

async function loadPopularityRanks() {
  const first = await getPublicPage(
    `/products?per_page=${perPage}&page=1&orderby=popularity&order=desc`,
  )
  const popularityRankById = new Map()
  let rank = 1
  for (const product of first.data) {
    if (product.id !== undefined) popularityRankById.set(String(product.id), rank)
    rank += 1
  }
  for (let page = 2; page <= first.totalPages; page += 1) {
    await wait(requestDelayMs)
    const result = await getPublicPage(
      `/products?per_page=${perPage}&page=${page}&orderby=popularity&order=desc`,
    )
    for (const product of result.data) {
      if (product.id !== undefined) popularityRankById.set(String(product.id), rank)
      rank += 1
    }
  }
  return popularityRankById
}

async function importProducts(categoryIdBySlug, popularityRankById) {
  const first = await getPublicPage(
    `/products?per_page=${perPage}&page=1&orderby=date&order=desc`,
  )
  const pages = new Map([[1, first.data]])
  for (let page = 2; page <= first.totalPages; page += 1) {
    await wait(requestDelayMs)
    const result = await getPublicPage(
      `/products?per_page=${perPage}&page=${page}&orderby=date&order=desc`,
    )
    pages.set(page, result.data)
    if (page % 10 === 0 || page === first.totalPages) {
      console.log(`Fetched public product page ${page}/${first.totalPages}.`)
    }
  }

  const existingProducts = await prisma.product.findMany({
    select: { slug: true },
  })
  const existingVariants = await prisma.productVariant.findMany({
    select: { sku: true },
  })
  const existingSlugs = new Set(existingProducts.map((product) => product.slug))
  const existingSkus = new Set(
    existingVariants.map((variant) => variant.sku.toLowerCase()),
  )
  const counts = { created: 0, duplicate: 0, unavailable: 0 }

  for (let page = first.totalPages; page >= 1; page -= 1) {
    const sourceProducts = (pages.get(page) || []).slice().reverse()
    for (let index = 0; index < sourceProducts.length; index += 8) {
      const results = await Promise.all(
        sourceProducts
          .slice(index, index + 8)
          .map((source) =>
            importProduct(
              source,
              categoryIdBySlug,
              popularityRankById,
              existingSlugs,
              existingSkus,
            ),
          ),
      )
      for (const result of results) counts[result] += 1
    }
    if (page % 10 === 0 || page === 1) {
      console.log(
        `Imported through public product page ${page}; ${counts.created} products created.`,
      )
    }
  }

  return { ...counts, sourceProductCount: first.totalCount }
}

async function run() {
  console.log('Reading public category listings only.')
  const categories = await loadCategories()
  console.log(
    `Public categories: ${categories.sourceCategoryCount}; created: ${categories.createdCount}.`,
  )

  console.log('Reading the public popularity-sorted product listing.')
  const popularityRankById = await loadPopularityRanks()
  console.log(`Public popularity positions read: ${popularityRankById.size}.`)

  console.log('Reading public product listings only.')
  const products = await importProducts(
    categories.categoryIdBySlug,
    popularityRankById,
  )
  console.log(
    `Public products fetched: ${products.sourceProductCount}; created: ${products.created}; skipped as duplicates: ${products.duplicate}; skipped for missing/unsupported public data: ${products.unavailable}.`,
  )
}

run()
  .catch((error) => {
    console.error(`[public catalog import] ${error.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
