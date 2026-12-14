const { prisma } = require('../../config/database')
const {
  pagination,
  parseCategoryQuery,
} = require('../../utils/catalogQuery')
const {
  invalid,
  parseCategoryBody,
  parseProductBody,
} = require('../../utils/adminCatalogValidation')
const { publicProductWhere } = require('../../utils/productVisibility')

const adminProductInclude = {
  categories: {
    include: {
      category: {
        select: { id: true, name: true, slug: true, isActive: true },
      },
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
      ? Math.max(
          variant.inventory.stockOnHand - variant.inventory.reservedQuantity,
          0,
        )
      : null,
  }))
  const prices = variants.filter((variant) => variant.isActive).map((variant) => variant.price)

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    brand: product.brand,
    status: product.status,
    isFeatured: product.isFeatured,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    imageUrl: product.images[0]?.url || null,
    images: product.images,
    categories: product.categories.map((entry) => entry.category),
    variants,
    price: prices.length ? Math.min(...prices) : null,
    priceRange: {
      min: prices.length ? Math.min(...prices) : null,
      max: prices.length ? Math.max(...prices) : null,
    },
  }
}

async function assertCategoryIds(categoryIds, transaction = prisma) {
  if (!categoryIds) return
  const records = await transaction.category.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true },
  })
  if (records.length !== categoryIds.length) {
    throw invalid('One or more selected categories do not exist.')
  }
}

async function assertCategoryParent(parentId, categoryId, transaction = prisma) {
  if (!parentId) return
  let currentId = parentId
  const visited = new Set()
  while (currentId) {
    if (currentId === categoryId || visited.has(currentId)) {
      throw invalid('A category cannot be its own parent or descendant.')
    }
    visited.add(currentId)
    const parent = await transaction.category.findUnique({
      where: { id: currentId },
      select: { id: true, parentId: true },
    })
    if (!parent) throw invalid('The selected parent category does not exist.')
    currentId = parent.parentId
  }
}

async function createVariant(transaction, productId, variant) {
  const { id: _id, stockOnHand, ...variantFields } = variant
  const data = { ...variantFields, productId }
  if (stockOnHand !== undefined && stockOnHand !== null) {
    data.inventory = { create: { stockOnHand } }
  }
  await transaction.productVariant.create({ data })
}

async function updateVariant(transaction, productId, variant) {
  const { id, stockOnHand, ...variantFields } = variant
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

  await transaction.productVariant.update({
    where: { id },
    data: variantFields,
  })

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

async function saveImages(transaction, productId, imageUrls) {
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

async function createProduct(req, res) {
  const input = parseProductBody(req.body)
  const categoryIds = input.categoryIds || []
  await assertCategoryIds(categoryIds)
  const { categoryIds: _categoryIds, imageUrls, variants, ...fields } = input

  const product = await prisma.$transaction(async (transaction) => {
    const created = await transaction.product.create({
      data: {
        ...fields,
        status: fields.status || 'DRAFT',
        isFeatured: fields.isFeatured || false,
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
    if (imageUrls) await saveImages(transaction, created.id, imageUrls)
    for (const variant of variants) {
      await createVariant(transaction, created.id, variant)
    }
    return transaction.product.findUnique({
      where: { id: created.id },
      include: adminProductInclude,
    })
  })

  return res.status(201).json({ data: serializeProduct(product) })
}

async function listProducts(req, res) {
  const { page, limit, search } = parseCategoryQuery(req.query)
  const where = {}
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { slug: { contains: search } },
      { brand: { contains: search } },
      { description: { contains: search } },
      { variants: { some: { sku: { contains: search } } } },
    ]
  }
  if (req.query.status !== undefined) {
    if (!['DRAFT', 'ACTIVE', 'ARCHIVED'].includes(req.query.status)) {
      throw invalid('status must be DRAFT, ACTIVE, or ARCHIVED.')
    }
    where.status = req.query.status
  }
  if (req.query.categoryId !== undefined) {
    const categoryId =
      typeof req.query.categoryId === 'string'
        ? req.query.categoryId.trim()
        : ''
    if (!categoryId || categoryId.length > 30) {
      throw invalid('categoryId must be a valid category identifier.')
    }
    where.categories = { some: { categoryId } }
  }

  const skip = (page - 1) * limit
  const [records, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: adminProductInclude,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.product.count({ where }),
  ])
  return res.json({
    data: records.map(serializeProduct),
    pagination: pagination(page, limit, total),
  })
}

async function getProduct(req, res) {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: adminProductInclude,
  })
  if (!product) {
    return res.status(404).json({
      error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
    })
  }
  return res.json({ data: serializeProduct(product) })
}

async function updateProduct(req, res) {
  const input = parseProductBody(req.body, { partial: true })
  const existing = await prisma.product.findUnique({
    where: { id: req.params.id },
    select: { id: true, status: true },
  })
  if (!existing) {
    return res.status(404).json({
      error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
    })
  }

  const {
    categoryIds,
    imageUrls,
    variants,
    ...fields
  } = input
  if (categoryIds) await assertCategoryIds(categoryIds)
  const product = await prisma.$transaction(async (transaction) => {
    await transaction.product.update({
      where: { id: req.params.id },
      data: fields,
    })

    if (categoryIds) {
      await transaction.productCategory.deleteMany({
        where: { productId: req.params.id },
      })
      if (categoryIds.length) {
        await transaction.productCategory.createMany({
          data: categoryIds.map((categoryId) => ({
            productId: req.params.id,
            categoryId,
          })),
        })
      }
    }

    if (imageUrls) await saveImages(transaction, req.params.id, imageUrls)

    if (variants) {
      const current = await transaction.productVariant.findMany({
        where: { productId: req.params.id },
        select: { id: true },
      })
      const submittedIds = new Set(
        variants.map((variant) => variant.id).filter(Boolean),
      )
      const omittedIds = current
        .map((variant) => variant.id)
        .filter((id) => !submittedIds.has(id))
      if (omittedIds.length) {
        await transaction.productVariant.updateMany({
          where: { id: { in: omittedIds } },
          data: { isActive: false },
        })
      }
      for (const variant of variants) {
        if (variant.id) {
          await updateVariant(transaction, req.params.id, variant)
        } else {
          await createVariant(transaction, req.params.id, variant)
        }
      }
    }

    if ((input.status || existing.status) === 'ACTIVE') {
      const activeVariantCount = await transaction.productVariant.count({
        where: { productId: req.params.id, isActive: true },
      })
      if (!activeVariantCount) {
        throw invalid('An active product must have at least one active variant.')
      }
    }

    return transaction.product.findUnique({
      where: { id: req.params.id },
      include: adminProductInclude,
    })
  })

  return res.json({ data: serializeProduct(product) })
}

async function archiveProduct(req, res) {
  const product = await prisma.product.updateMany({
    where: { id: req.params.id, status: { not: 'ARCHIVED' } },
    data: { status: 'ARCHIVED' },
  })
  if (!product.count) {
    const existing = await prisma.product.findUnique({
      where: { id: req.params.id },
      select: { id: true, status: true },
    })
    if (!existing) {
      return res.status(404).json({
        error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' },
      })
    }
  }
  return res.json({ data: { id: req.params.id, status: 'ARCHIVED' } })
}

async function listCategories(req, res) {
  const { page, limit, search } = parseCategoryQuery(req.query)
  const where = search
    ? { OR: [{ name: { contains: search } }, { description: { contains: search } }] }
    : {}
  const skip = (page - 1) * limit
  const [records, total] = await Promise.all([
    prisma.category.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      skip,
      take: limit,
      include: {
        _count: {
          select: {
            products: {
              where: { product: { is: publicProductWhere() } },
            },
          },
        },
      },
    }),
    prisma.category.count({ where }),
  ])
  return res.json({
    data: records.map(({ _count, ...category }) => ({
      ...category,
      productCount: _count.products,
    })),
    pagination: pagination(page, limit, total),
  })
}

async function createCategory(req, res) {
  const input = parseCategoryBody(req.body)
  await assertCategoryParent(input.parentId)
  const category = await prisma.category.create({
    data: { ...input, isActive: input.isActive ?? true },
  })
  return res.status(201).json({ data: category })
}

async function updateCategory(req, res) {
  const input = parseCategoryBody(req.body, { partial: true })
  const existing = await prisma.category.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  })
  if (!existing) {
    return res.status(404).json({
      error: { code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' },
    })
  }
  await assertCategoryParent(input.parentId, req.params.id)
  const category = await prisma.category.update({
    where: { id: req.params.id },
    data: input,
  })
  return res.json({ data: category })
}

async function archiveCategory(req, res) {
  const result = await prisma.category.updateMany({
    where: { id: req.params.id, isActive: true },
    data: { isActive: false },
  })
  if (!result.count) {
    const existing = await prisma.category.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    })
    if (!existing) {
      return res.status(404).json({
        error: { code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' },
      })
    }
  }
  return res.json({ data: { id: req.params.id, isActive: false } })
}

module.exports = {
  archiveCategory,
  archiveProduct,
  createCategory,
  createProduct,
  getProduct,
  listCategories,
  listProducts,
  updateCategory,
  updateProduct,
}
