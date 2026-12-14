const { prisma } = require('../../config/database')
const {
  pagination,
  parseCategoryQuery,
} = require('../../utils/catalogQuery')
const { invalid } = require('../../utils/adminCatalogValidation')
const { parseVendorProductBody } = require('../../utils/vendorProductValidation')

const vendorProductInclude = {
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

function requestError(message, statusCode = 400, code = 'INVALID_VENDOR_PRODUCT') {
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
    weightGrams: variant.weightGrams,
    isActive: variant.isActive,
    stockOnHand: variant.inventory ? variant.inventory.stockOnHand : null,
    availableQuantity: variant.inventory
      ? Math.max(variant.inventory.stockOnHand - variant.inventory.reservedQuantity, 0)
      : null,
  }))
  const activePrices = variants
    .filter((variant) => variant.isActive)
    .map((variant) => variant.price)

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    brand: product.brand,
    status: product.status,
    approvalStatus: product.vendorApprovalStatus,
    approvalNote: product.vendorApprovalNote,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    imageUrl: product.images[0]?.url || null,
    images: product.images,
    categories: product.categories.map((entry) => entry.category),
    variants,
    price: activePrices.length ? Math.min(...activePrices) : null,
  }
}

async function assertActiveCategoryIds(categoryIds, transaction) {
  if (!categoryIds) return
  const categories = await transaction.category.findMany({
    where: { id: { in: categoryIds }, isActive: true },
    select: { id: true },
  })
  if (categories.length !== categoryIds.length) {
    throw invalid('One or more selected categories are unavailable.')
  }
}

async function writeImages(transaction, productId, imageUrls) {
  await transaction.productImage.deleteMany({
    where: { productId, variantId: null },
  })
  if (imageUrls.length) {
    await transaction.productImage.createMany({
      data: imageUrls.map((url, sortOrder) => ({
        productId,
        url,
        sortOrder,
        isPrimary: sortOrder === 0,
      })),
    })
  }
}

async function createVariant(transaction, productId, variant) {
  const { id: _id, stockOnHand, ...fields } = variant
  await transaction.productVariant.create({
    data: {
      ...fields,
      productId,
      ...(stockOnHand !== undefined && stockOnHand !== null
        ? { inventory: { create: { stockOnHand } } }
        : {}),
    },
  })
}

async function updateVariant(transaction, productId, variant) {
  const { id, stockOnHand, ...fields } = variant
  const existing = await transaction.productVariant.findFirst({
    where: { id, productId },
    select: { id: true },
  })
  if (!existing) throw invalid('A variant id does not belong to this product.')

  if (stockOnHand !== undefined && stockOnHand !== null) {
    const inventory = await transaction.inventory.findUnique({
      where: { variantId: id },
      select: { reservedQuantity: true },
    })
    if (inventory && stockOnHand < inventory.reservedQuantity) {
      throw invalid('Stock quantity cannot be lower than units currently reserved.')
    }
  }

  await transaction.productVariant.update({ where: { id }, data: fields })
  if (stockOnHand === null) {
    const inventory = await transaction.inventory.findUnique({
      where: { variantId: id },
      select: { reservedQuantity: true },
    })
    if (inventory?.reservedQuantity) {
      throw invalid('Stock quantity cannot be cleared while units are reserved.')
    }
    await transaction.inventory.deleteMany({ where: { variantId: id } })
  } else if (stockOnHand !== undefined) {
    await transaction.inventory.upsert({
      where: { variantId: id },
      update: { stockOnHand },
      create: { variantId: id, stockOnHand },
    })
  }
}

async function getOwnedProduct(id, vendorId, transaction = prisma) {
  return transaction.product.findFirst({
    where: { id, vendorId },
    include: vendorProductInclude,
  })
}

async function listVendorProducts(req, res) {
  const { page, limit, search } = parseCategoryQuery(req.query)
  const where = { vendorId: req.vendorProfile.id }
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { slug: { contains: search } },
      { brand: { contains: search } },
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
      include: vendorProductInclude,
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
  const product = await getOwnedProduct(req.params.id, req.vendorProfile.id)
  if (!product) {
    return res.status(404).json({
      error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
    })
  }
  return res.json({ data: serializeProduct(product) })
}

async function createVendorProduct(req, res) {
  const input = parseVendorProductBody(req.body, {
    vendorId: req.vendorProfile.id,
  })
  const { categoryIds = [], imageUrls, variants, ...fields } = input
  const product = await prisma.$transaction(async (transaction) => {
    await assertActiveCategoryIds(categoryIds, transaction)
    const created = await transaction.product.create({
      data: {
        ...fields,
        vendorId: req.vendorProfile.id,
        status: 'DRAFT',
        isFeatured: false,
        vendorApprovalStatus: 'DRAFT',
      },
    })
    if (categoryIds.length) {
      await transaction.productCategory.createMany({
        data: categoryIds.map((categoryId) => ({
          productId: created.id,
          categoryId,
        })),
      })
    }
    if (imageUrls) await writeImages(transaction, created.id, imageUrls)
    for (const variant of variants) {
      await createVariant(transaction, created.id, variant)
    }
    return getOwnedProduct(created.id, req.vendorProfile.id, transaction)
  })
  return res.status(201).json({ data: serializeProduct(product) })
}

async function updateVendorProduct(req, res) {
  const input = parseVendorProductBody(req.body, {
    partial: true,
    vendorId: req.vendorProfile.id,
  })
  const { categoryIds, imageUrls, variants, ...fields } = input
  const product = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.product.findFirst({
      where: { id: req.params.id, vendorId: req.vendorProfile.id },
      select: { id: true, status: true, vendorApprovalStatus: true },
    })
    if (!existing) {
      throw requestError('Product not found.', 404, 'PRODUCT_NOT_FOUND')
    }
    if (existing.status === 'ARCHIVED') {
      throw requestError('Archived products cannot be edited.', 409, 'PRODUCT_ARCHIVED')
    }
    if (categoryIds) await assertActiveCategoryIds(categoryIds, transaction)

    const nextApprovalStatus = existing.vendorApprovalStatus === 'APPROVED'
      ? 'PENDING'
      : existing.vendorApprovalStatus === 'PENDING'
        ? 'PENDING'
        : 'DRAFT'
    const updated = await transaction.product.updateMany({
      where: {
        id: existing.id,
        vendorId: req.vendorProfile.id,
        vendorApprovalStatus: existing.vendorApprovalStatus,
      },
      data: {
        ...fields,
        vendorApprovalStatus: nextApprovalStatus,
        vendorApprovalNote: null,
        vendorReviewedByUserId: null,
        vendorReviewedAt: null,
      },
    })
    if (!updated.count) {
      throw requestError('The product changed; reload and try again.', 409)
    }

    if (categoryIds) {
      await transaction.productCategory.deleteMany({
        where: { productId: existing.id },
      })
      if (categoryIds.length) {
        await transaction.productCategory.createMany({
          data: categoryIds.map((categoryId) => ({
            productId: existing.id,
            categoryId,
          })),
        })
      }
    }
    if (imageUrls) await writeImages(transaction, existing.id, imageUrls)
    if (variants) {
      const current = await transaction.productVariant.findMany({
        where: { productId: existing.id },
        select: { id: true },
      })
      const submittedIds = new Set(variants.map((variant) => variant.id).filter(Boolean))
      const omittedIds = current
        .map((variant) => variant.id)
        .filter((id) => !submittedIds.has(id))
      if (omittedIds.length) {
        await transaction.productVariant.updateMany({
          where: { id: { in: omittedIds }, productId: existing.id },
          data: { isActive: false },
        })
      }
      for (const variant of variants) {
        if (variant.id) await updateVariant(transaction, existing.id, variant)
        else await createVariant(transaction, existing.id, variant)
      }
    }
    return getOwnedProduct(existing.id, req.vendorProfile.id, transaction)
  })
  return res.json({ data: serializeProduct(product) })
}

async function archiveVendorProduct(req, res) {
  const result = await prisma.product.updateMany({
    where: {
      id: req.params.id,
      vendorId: req.vendorProfile.id,
      status: { not: 'ARCHIVED' },
    },
    data: { status: 'ARCHIVED' },
  })
  if (!result.count) {
    const product = await prisma.product.findFirst({
      where: { id: req.params.id, vendorId: req.vendorProfile.id },
      select: { id: true },
    })
    if (!product) {
      return res.status(404).json({
        error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
      })
    }
  }
  return res.json({ data: { id: req.params.id, status: 'ARCHIVED' } })
}

async function submitVendorProduct(req, res) {
  const updatedProduct = await prisma.$transaction(async (transaction) => {
    const product = await transaction.product.findFirst({
      where: { id: req.params.id, vendorId: req.vendorProfile.id },
      select: { id: true, status: true, vendorApprovalStatus: true },
    })
    if (!product) {
      throw requestError('Product not found.', 404, 'PRODUCT_NOT_FOUND')
    }
    if (product.status === 'ARCHIVED') {
      throw requestError('Archived products cannot be submitted.', 409, 'PRODUCT_ARCHIVED')
    }
    if (!['DRAFT', 'REJECTED'].includes(product.vendorApprovalStatus)) {
      throw requestError('Only draft or rejected products can be submitted.', 409)
    }
    const activeVariants = await transaction.productVariant.count({
      where: { productId: product.id, isActive: true },
    })
    if (!activeVariants) throw invalid('At least one active variant is required for review.')

    const updated = await transaction.product.updateMany({
      where: {
        id: product.id,
        vendorId: req.vendorProfile.id,
        vendorApprovalStatus: product.vendorApprovalStatus,
      },
      data: {
        vendorApprovalStatus: 'PENDING',
        vendorApprovalNote: null,
        vendorReviewedByUserId: null,
        vendorReviewedAt: null,
      },
    })
    if (!updated.count) {
      throw requestError('The product changed; reload and try again.', 409)
    }
    return getOwnedProduct(product.id, req.vendorProfile.id, transaction)
  })
  return res.json({ data: serializeProduct(updatedProduct) })
}

module.exports = {
  archiveVendorProduct,
  createVendorProduct,
  getVendorProduct,
  listVendorProducts,
  submitVendorProduct,
  updateVendorProduct,
}
