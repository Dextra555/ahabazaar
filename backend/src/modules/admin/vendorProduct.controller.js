const { prisma } = require('../../config/database')
const {
  pagination,
  parseCategoryQuery,
} = require('../../utils/catalogQuery')

const productInclude = {
  vendor: {
    select: {
      id: true,
      businessName: true,
      status: true,
      user: { select: { email: true } },
    },
  },
  categories: {
    include: {
      category: { select: { id: true, name: true, slug: true, isActive: true } },
    },
  },
  images: {
    where: { variantId: null },
    orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
  },
  variants: {
    orderBy: { price: 'asc' },
    include: { inventory: true },
  },
}

function requestError(message, statusCode = 400, code = 'INVALID_VENDOR_PRODUCT_REVIEW') {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

function toNumber(value) {
  return value === null || value === undefined ? null : Number(value.toString())
}

function serializeProduct(product) {
  const variants = product.variants.map((variant) => ({
    id: variant.id,
    name: variant.name,
    sku: variant.sku,
    price: toNumber(variant.price),
    compareAtPrice: toNumber(variant.compareAtPrice),
    isActive: variant.isActive,
    stockOnHand: variant.inventory ? variant.inventory.stockOnHand : null,
  }))
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    brand: product.brand,
    status: product.status,
    approvalStatus: product.vendorApprovalStatus,
    approvalNote: product.vendorApprovalNote,
    reviewedByUserId: product.vendorReviewedByUserId,
    reviewedAt: product.vendorReviewedAt,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    vendor: product.vendor,
    imageUrl: product.images[0]?.url || null,
    images: product.images,
    categories: product.categories.map((entry) => entry.category),
    variants,
  }
}

function parseReviewBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw requestError('Review input must be an object.')
  }
  const unknown = Object.keys(body).find((key) => !['decision', 'note'].includes(key))
  if (unknown) throw requestError(`${unknown} is not allowed.`)
  if (!['APPROVED', 'REJECTED'].includes(body.decision)) {
    throw requestError('decision must be APPROVED or REJECTED.')
  }
  let note = null
  if (body.decision === 'REJECTED') {
    if (typeof body.note !== 'string' || !body.note.trim() || body.note.trim().length > 1000) {
      throw requestError('A rejection note of no more than 1000 characters is required.')
    }
    note = body.note.trim()
  } else if (body.note !== undefined && body.note !== null && body.note !== '') {
    if (typeof body.note !== 'string' || body.note.trim().length > 1000) {
      throw requestError('note must be no longer than 1000 characters.')
    }
    note = body.note.trim() || null
  }
  return { decision: body.decision, note }
}

async function listVendorProducts(req, res) {
  const { page, limit, search } = parseCategoryQuery(req.query)
  const where = { vendorId: { not: null } }
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { slug: { contains: search } },
      { brand: { contains: search } },
      { vendor: { is: { businessName: { contains: search } } } },
    ]
  }
  if (req.query.approvalStatus !== undefined) {
    const allowed = ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED']
    if (!allowed.includes(req.query.approvalStatus)) {
      throw requestError(`approvalStatus must be one of: ${allowed.join(', ')}.`)
    }
    where.vendorApprovalStatus = req.query.approvalStatus
  }
  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ])
  return res.json({
    data: products.map(serializeProduct),
    pagination: pagination(page, limit, total),
  })
}

async function getVendorProduct(req, res) {
  const product = await prisma.product.findFirst({
    where: { id: req.params.id, vendorId: { not: null } },
    include: productInclude,
  })
  if (!product) {
    return res.status(404).json({
      error: { code: 'PRODUCT_NOT_FOUND', message: 'Vendor product not found.' },
    })
  }
  return res.json({ data: serializeProduct(product) })
}

async function reviewVendorProduct(req, res) {
  const { decision, note } = parseReviewBody(req.body)
  const product = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.product.findFirst({
      where: {
        id: req.params.id,
        vendorId: { not: null },
        vendorApprovalStatus: 'PENDING',
      },
      select: { id: true },
    })
    if (!existing) {
      const vendorProduct = await transaction.product.findFirst({
        where: { id: req.params.id, vendorId: { not: null } },
        select: { id: true },
      })
      if (!vendorProduct) {
        throw requestError('Vendor product not found.', 404, 'PRODUCT_NOT_FOUND')
      }
      throw requestError('Only pending vendor products can be reviewed.', 409, 'PRODUCT_NOT_PENDING')
    }

    if (decision === 'APPROVED') {
      const activeVariants = await transaction.productVariant.count({
        where: { productId: existing.id, isActive: true },
      })
      if (!activeVariants) {
        throw requestError('At least one active variant is required for approval.')
      }
    }

    const result = await transaction.product.updateMany({
      where: {
        id: existing.id,
        vendorId: { not: null },
        vendorApprovalStatus: 'PENDING',
      },
      data: {
        status: decision === 'APPROVED' ? 'ACTIVE' : 'DRAFT',
        vendorApprovalStatus: decision,
        vendorApprovalNote: note,
        vendorReviewedByUserId: req.admin.id,
        vendorReviewedAt: new Date(),
      },
    })
    if (!result.count) {
      throw requestError('The product changed; reload and try again.', 409, 'PRODUCT_REVIEW_CONFLICT')
    }
    return transaction.product.findUnique({
      where: { id: existing.id },
      include: productInclude,
    })
  })
  return res.json({ data: serializeProduct(product) })
}

module.exports = {
  getVendorProduct,
  listVendorProducts,
  parseReviewBody,
  reviewVendorProduct,
}
