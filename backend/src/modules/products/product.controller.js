const { prisma } = require('../../config/database')
const {
  invalidQuery,
  pagination,
  parseProductQuery,
} = require('../../utils/catalogQuery')
const { findActiveCampaign } = require('../campaigns/campaign.controller')
const { publicProductWhere } = require('../../utils/productVisibility')

const productRelations = {
  images: {
    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
  },
  categories: {
    where: { category: { isActive: true } },
    select: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          imageUrl: true,
        },
      },
    },
  },
  variants: {
    where: { isActive: true },
    orderBy: { price: 'asc' },
    include: {
      inventory: true,
      images: {
        orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
      },
    },
  },
}

function toNumber(value) {
  return value === null || value === undefined ? null : Number(value.toString())
}

function minimum(values) {
  return values.length ? Math.min(...values) : null
}

function mapImage(image) {
  return {
    id: image.id,
    url: image.url,
    altText: image.altText,
    sortOrder: image.sortOrder,
    isPrimary: image.isPrimary,
  }
}

function mapProduct(product) {
  const variants = product.variants.map((variant) => {
    const price = toNumber(variant.price)
    const compareAtPrice = toNumber(variant.compareAtPrice)
    const stockOnHand = variant.inventory
      ? variant.inventory.stockOnHand
      : null
    const reservedQuantity = variant.inventory
      ? variant.inventory.reservedQuantity
      : null
    const availableQuantity =
      stockOnHand === null
        ? null
        : Math.max(stockOnHand - (reservedQuantity || 0), 0)

    return {
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      price,
      compareAtPrice,
      weightGrams: variant.weightGrams,
      attributes: variant.attributes,
      stockOnHand,
      reservedQuantity,
      availableQuantity,
      isInStock: availableQuantity === null ? null : availableQuantity > 0,
      isOnSale: compareAtPrice !== null && compareAtPrice > price,
      images: variant.images.map(mapImage),
    }
  })

  const saleVariants = variants.filter((variant) => variant.isOnSale)
  const lowestSaleVariant = saleVariants.reduce(
    (lowest, variant) => (!lowest || variant.price < lowest.price ? variant : lowest),
    null,
  )
  const prices = variants.map((variant) => variant.price)
  const popularityRanks = variants
    .map((variant) => variant.attributes?.publicPopularityRank)
    .filter((rank) => Number.isInteger(rank) && rank > 0)
  const publicRanges = variants
    .map((variant) => variant.attributes?.publicPriceRange)
    .filter((range) => range && range.min !== null && range.max !== null)
  const priceRangeValues = publicRanges.flatMap((range) => [
    toNumber(range.min),
    toNumber(range.max),
  ])
  const allPublicPrices = [...prices, ...priceRangeValues].filter(
    (price) => price !== null,
  )
  const productImages = product.images.map(mapImage)
  const variantImages = variants.flatMap((variant) => variant.images)
  const images = productImages.length ? productImages : variantImages
  const primaryImage = images.find((image) => image.isPrimary) || images[0] || null
  const stockTracked = variants.some((variant) => variant.stockOnHand !== null)
  const stockQuantity = stockTracked
    ? variants.reduce((total, variant) => total + (variant.stockOnHand || 0), 0)
    : null
  const availableQuantity = stockTracked
    ? variants.reduce(
        (total, variant) => total + (variant.availableQuantity || 0),
        0,
      )
    : null

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    brand: product.brand,
    status: product.status,
    isFeatured: product.isFeatured,
    publicPopularityRank: minimum(popularityRanks),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    imageUrl: primaryImage ? primaryImage.url : null,
    images,
    categories: product.categories.map((entry) => entry.category),
    variants,
    price: minimum(prices),
    priceRange: {
      min: minimum(allPublicPrices),
      max: allPublicPrices.length ? Math.max(...allPublicPrices) : null,
    },
    salePrice: lowestSaleVariant ? lowestSaleVariant.price : null,
    compareAtPrice: lowestSaleVariant
      ? lowestSaleVariant.compareAtPrice
      : null,
    isOnSale: saleVariants.length > 0,
    stockQuantity,
    availableQuantity,
    isInStock:
      availableQuantity === null ? null : availableQuantity > 0,
  }
}

function buildProductWhere(filters, options = {}) {
  const where = publicProductWhere()

  if (options.featuredOnly) where.isFeatured = true
  if (options.productIds) where.id = { in: options.productIds }

  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search } },
      { description: { contains: filters.search } },
      { brand: { contains: filters.search } },
      {
        variants: {
          some: {
            isActive: true,
            sku: { contains: filters.search },
          },
        },
      },
      {
        categories: {
          some: {
            category: {
              isActive: true,
              name: { contains: filters.search },
            },
          },
        },
      },
    ]
  }

  if (filters.category) {
    where.categories = {
      some: {
        category: {
          isActive: true,
          OR: [{ slug: filters.category }, { id: filters.category }],
        },
      },
    }
  }

  const variantWhere = { isActive: true }
  const priceWhere = {}
  if (filters.minPrice !== undefined) priceWhere.gte = filters.minPrice
  if (filters.maxPrice !== undefined) priceWhere.lte = filters.maxPrice
  if (Object.keys(priceWhere).length) variantWhere.price = priceWhere
  if (filters.onSale) variantWhere.compareAtPrice = { not: null }

  where.variants = { some: variantWhere }
  return where
}

function getOrderBy(sort) {
  switch (sort) {
    case 'oldest':
      return [{ createdAt: 'asc' }, { id: 'asc' }]
    case 'name_asc':
      return [{ name: 'asc' }, { id: 'asc' }]
    case 'name_desc':
      return [{ name: 'desc' }, { id: 'asc' }]
    default:
      return [{ createdAt: 'desc' }, { id: 'asc' }]
  }
}

function sortProducts(products, sort) {
  const comparators = {
    price_asc: (left, right) => (left.price ?? Infinity) - (right.price ?? Infinity),
    price_desc: (left, right) => (right.price ?? -Infinity) - (left.price ?? -Infinity),
    name_asc: (left, right) => left.name.localeCompare(right.name),
    name_desc: (left, right) => right.name.localeCompare(left.name),
    best_selling: (left, right) =>
      (left.publicPopularityRank ?? Infinity) -
      (right.publicPopularityRank ?? Infinity),
    oldest: (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
    newest: (left, right) =>
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  }

  return products.sort(comparators[sort] || comparators.newest)
}

async function listProducts(req, res, options = {}) {
  const filters = parseProductQuery(
    options.query || req.query,
    options.bestSelling ? 'best_selling' : 'newest',
  )
  const where = buildProductWhere(filters, {
    featuredOnly: options.featuredOnly,
  })
  const needsMemoryPagination =
    Boolean(options.bestSelling) ||
    filters.onSale === true ||
    filters.sort === 'price_asc' ||
    filters.sort === 'price_desc' ||
    filters.sort === 'best_selling'

  if (needsMemoryPagination) {
    const records = await prisma.product.findMany({
      where,
      include: productRelations,
      orderBy: getOrderBy('newest'),
    })
    let products = records.map((product) => mapProduct(product))

    if (filters.onSale) {
      products = products.filter((product) => product.isOnSale)
    }
    if (options.bestSelling || filters.sort === 'best_selling') {
      products = products.filter(
        (product) => product.publicPopularityRank !== null,
      )
    }

    products = sortProducts(products, filters.sort)
    const total = products.length
    const start = (filters.page - 1) * filters.limit

    return res.json({
      data: products.slice(start, start + filters.limit),
      pagination: pagination(filters.page, filters.limit, total),
    })
  }

  const skip = (filters.page - 1) * filters.limit
  const [records, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productRelations,
      orderBy: getOrderBy(filters.sort),
      skip,
      take: filters.limit,
    }),
    prisma.product.count({ where }),
  ])
  const products = records.map((product) => mapProduct(product))

  res.json({
    data: products,
    pagination: pagination(filters.page, filters.limit, total),
  })
}

async function getProducts(req, res) {
  await listProducts(req, res)
}

async function getCategoryProducts(req, res) {
  await listProducts(req, res, {
    query: { ...req.query, category: req.params.slug },
  })
}

async function getActiveCampaignProducts(req, res) {
  const campaign = await findActiveCampaign()
  const productIds = campaign?.products.map(({ productId }) => productId) || []
  const filters = parseProductQuery(req.query)
  const total = productIds.length
  const start = (filters.page - 1) * filters.limit
  const pageIds = productIds.slice(start, start + filters.limit)

  if (pageIds.length === 0) {
    return res.json({
      data: [],
      pagination: pagination(filters.page, filters.limit, total),
    })
  }

  const records = await prisma.product.findMany({
    where: {
      AND: [{ id: { in: pageIds } }, publicProductWhere()],
    },
    include: productRelations,
  })
  const recordsById = new Map(records.map((product) => [product.id, product]))
  const products = pageIds
    .map((id) => recordsById.get(id))
    .filter(Boolean)
    .map(mapProduct)

  res.json({
    data: products,
    pagination: pagination(filters.page, filters.limit, total),
  })
}

async function getFeaturedProducts(req, res) {
  await listProducts(req, res, { featuredOnly: true })
}

async function getNewArrivals(req, res) {
  await listProducts(req, res)
}

async function getBestSellingProducts(req, res) {
  await listProducts(req, res, { bestSelling: true })
}

async function getProductById(req, res) {
  const identifier = req.params.id.trim()
  if (!identifier || identifier.length > 191) {
    throw invalidQuery('Product id or slug must contain between 1 and 191 characters.')
  }

  const product = await prisma.product.findFirst({
    where: {
      AND: [
        { OR: [{ id: identifier }, { slug: identifier }] },
        publicProductWhere(),
      ],
    },
    include: productRelations,
  })

  if (!product) {
    return res.status(404).json({
      error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
    })
  }

  res.json({ data: mapProduct(product) })
}

module.exports = {
  buildProductWhere,
  getBestSellingProducts,
  getCategoryProducts,
  getActiveCampaignProducts,
  getFeaturedProducts,
  getNewArrivals,
  getProductById,
  getProducts,
}
