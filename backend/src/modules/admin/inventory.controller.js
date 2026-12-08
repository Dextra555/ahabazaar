const { Prisma } = require('@prisma/client')
const { prisma } = require('../../config/database')
const { pagination, parseCategoryQuery } = require('../../utils/catalogQuery')

const maxStock = 4294967295
const inventoryStatuses = new Set(['all', 'low_stock', 'out_of_stock'])

function invalid(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'VARIANT_NOT_FOUND' : 'INVALID_INVENTORY_INPUT'
  return error
}

function parseStockUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('Request body must be an object.')
  }

  const { stockOnHand, lowStockThreshold, reason } = body
  if (
    !Number.isInteger(stockOnHand) ||
    stockOnHand < 0 ||
    stockOnHand > maxStock
  ) {
    throw invalid(`stockOnHand must be a whole number from 0 to ${maxStock}.`)
  }
  if (
    lowStockThreshold !== undefined &&
    (!Number.isInteger(lowStockThreshold) ||
      lowStockThreshold < 0 ||
      lowStockThreshold > maxStock)
  ) {
    throw invalid(`lowStockThreshold must be a whole number from 0 to ${maxStock}.`)
  }
  if (typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 255) {
    throw invalid('reason must contain between 3 and 255 characters.')
  }
  return { stockOnHand, lowStockThreshold, reason: reason.trim() }
}

function parseInventoryStatus(value) {
  if (value === undefined) return 'all'
  if (typeof value !== 'string' || !inventoryStatuses.has(value)) {
    throw invalid('status must be all, low_stock, or out_of_stock.')
  }
  return value
}

function inventoryRow(variant) {
  const inventory = variant.inventory
  const stockOnHand = inventory?.stockOnHand || 0
  const reservedQuantity = inventory?.reservedQuantity || 0
  return {
    variantId: variant.id,
    productId: variant.productId,
    productName: variant.product.name,
    variantName: variant.name,
    sku: variant.sku,
    price: Number(variant.price.toString()),
    imageUrl: variant.product.images[0]?.url || null,
    stockOnHand,
    reservedQuantity,
    availableQuantity: Math.max(stockOnHand - reservedQuantity, 0),
    lowStockThreshold: inventory?.lowStockThreshold || 0,
  }
}

const inventoryInclude = {
  inventory: true,
  product: {
    select: {
      id: true,
      name: true,
      status: true,
      images: {
        where: { variantId: null },
        orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        take: 1,
        select: { url: true },
      },
    },
  },
}

function inventorySummaryQuery() {
  return Prisma.sql`
    SELECT
      COUNT(*) AS totalVariants,
      COALESCE(
        SUM(
          CASE
            WHEN COALESCE(i.stockOnHand, 0) <= COALESCE(i.reservedQuantity, 0)
            THEN 1
            ELSE 0
          END
        ),
        0
      ) AS outOfStockVariants,
      COALESCE(
        SUM(
          CASE
            WHEN COALESCE(i.stockOnHand, 0) > COALESCE(i.reservedQuantity, 0)
              AND COALESCE(i.lowStockThreshold, 0) > 0
              AND (i.stockOnHand - i.reservedQuantity) <= i.lowStockThreshold
            THEN 1
            ELSE 0
          END
        ),
        0
      ) AS lowStockVariants
    FROM \`ProductVariant\` v
    INNER JOIN \`Product\` p ON p.id = v.productId
    LEFT JOIN \`Inventory\` i ON i.variantId = v.id
    WHERE v.isActive = TRUE AND p.status = 'ACTIVE'
  `
}

function mapInventorySummary(summary) {
  return {
    totalVariants: Number(summary.totalVariants),
    lowStockVariants: Number(summary.lowStockVariants),
    outOfStockVariants: Number(summary.outOfStockVariants),
  }
}

async function getInventorySummary() {
  const [summary] = await prisma.$queryRaw(inventorySummaryQuery())
  return mapInventorySummary(summary)
}

async function listAdminInventory(req, res) {
  const { page, limit, search } = parseCategoryQuery(req.query)
  const status = parseInventoryStatus(req.query.status)
  const where = {
    isActive: true,
    product: { is: { status: 'ACTIVE' } },
    ...(search
      ? {
          OR: [
            { sku: { contains: search } },
            { name: { contains: search } },
            { product: { is: { name: { contains: search } } } },
          ],
        }
      : {}),
  }
  let variants
  let total
  let summary

  if (status === 'all') {
    const result = await prisma.$transaction([
      prisma.productVariant.findMany({
        where,
        include: inventoryInclude,
        orderBy: [{ product: { name: 'asc' } }, { name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.productVariant.count({ where }),
      prisma.$queryRaw(inventorySummaryQuery()),
    ])
    variants = result[0]
    total = result[1]
    summary = mapInventorySummary(result[2][0])
  } else {
    const statusCondition =
      status === 'out_of_stock'
        ? Prisma.sql`COALESCE(i.stockOnHand, 0) <= COALESCE(i.reservedQuantity, 0)`
        : Prisma.sql`
            COALESCE(i.lowStockThreshold, 0) > 0
            AND COALESCE(i.stockOnHand, 0) > COALESCE(i.reservedQuantity, 0)
            AND (i.stockOnHand - i.reservedQuantity) <= i.lowStockThreshold
          `
    const searchCondition = search
      ? Prisma.sql`
          AND (
            LOCATE(${search}, v.sku) > 0
            OR LOCATE(${search}, v.name) > 0
            OR LOCATE(${search}, p.name) > 0
          )
        `
      : Prisma.empty
    const matchingInventory = Prisma.sql`
      FROM \`ProductVariant\` v
      INNER JOIN \`Product\` p ON p.id = v.productId
      LEFT JOIN \`Inventory\` i ON i.variantId = v.id
      WHERE v.isActive = TRUE
        AND p.status = 'ACTIVE'
        ${searchCondition}
        AND ${statusCondition}
    `
    const [variantIds, countRows, summaryRows] = await prisma.$transaction([
      prisma.$queryRaw(Prisma.sql`
        SELECT v.id
        ${matchingInventory}
        ORDER BY p.name ASC, v.name ASC, v.id ASC
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      `),
      prisma.$queryRaw(Prisma.sql`
        SELECT COUNT(*) AS total
        ${matchingInventory}
      `),
      prisma.$queryRaw(inventorySummaryQuery()),
    ])
    const ids = variantIds.map((row) => row.id)
    variants = ids.length
      ? await prisma.productVariant.findMany({
          where: { id: { in: ids } },
          include: inventoryInclude,
          orderBy: [{ product: { name: 'asc' } }, { name: 'asc' }, { id: 'asc' }],
        })
      : []
    total = Number(countRows[0].total)
    summary = mapInventorySummary(summaryRows[0])
  }

  return res.json({
    data: variants.map(inventoryRow),
    pagination: pagination(page, limit, total),
    summary,
  })
}

async function listAdminInventoryHistory(req, res) {
  const { page, limit, search } = parseCategoryQuery(req.query)
  const where = search
    ? {
        OR: [
          { reason: { contains: search } },
          { variant: { is: { sku: { contains: search } } } },
          { variant: { is: { name: { contains: search } } } },
          {
            variant: {
              is: {
                product: { is: { name: { contains: search } } },
              },
            },
          },
        ],
      }
    : {}
  const [adjustments, total] = await prisma.$transaction([
    prisma.inventoryAdjustment.findMany({
      where,
      select: {
        id: true,
        stockBefore: true,
        stockAfter: true,
        lowStockThresholdBefore: true,
        lowStockThresholdAfter: true,
        reason: true,
        createdAt: true,
        variant: {
          select: {
            name: true,
            sku: true,
            product: { select: { name: true } },
          },
        },
        changedBy: {
          select: { firstName: true, lastName: true, email: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.inventoryAdjustment.count({ where }),
  ])
  return res.json({
    data: adjustments.map((adjustment) => ({
      id: adjustment.id,
      productName: adjustment.variant.product.name,
      variantName: adjustment.variant.name,
      sku: adjustment.variant.sku,
      stockBefore: adjustment.stockBefore,
      stockAfter: adjustment.stockAfter,
      lowStockThresholdBefore: adjustment.lowStockThresholdBefore,
      lowStockThresholdAfter: adjustment.lowStockThresholdAfter,
      reason: adjustment.reason,
      changedBy:
        [adjustment.changedBy?.firstName, adjustment.changedBy?.lastName]
          .filter(Boolean)
          .join(' ') || adjustment.changedBy?.email || 'Admin account removed',
      createdAt: adjustment.createdAt,
    })),
    pagination: pagination(page, limit, total),
  })
}

async function updateAdminInventory(req, res) {
  const input = parseStockUpdate(req.body)
  const updated = await prisma.$transaction(async (transaction) => {
    const variant = await transaction.productVariant.findFirst({
      where: {
        id: req.params.variantId,
        isActive: true,
        product: { is: { status: 'ACTIVE' } },
      },
      select: { id: true },
    })
    if (!variant) throw invalid('Active product variant not found.', 404)

    const current = await transaction.inventory.findUnique({
      where: { variantId: variant.id },
      select: {
        stockOnHand: true,
        reservedQuantity: true,
        lowStockThreshold: true,
      },
    })
    if (current && input.stockOnHand < current.reservedQuantity) {
      throw invalid('Stock quantity cannot be lower than units currently reserved.', 409)
    }

    if (current) {
      const result = await transaction.inventory.updateMany({
        where: {
          variantId: variant.id,
          stockOnHand: current.stockOnHand,
          reservedQuantity: current.reservedQuantity,
          lowStockThreshold: current.lowStockThreshold,
        },
        data: {
          stockOnHand: input.stockOnHand,
          ...(input.lowStockThreshold !== undefined
            ? { lowStockThreshold: input.lowStockThreshold }
            : {}),
        },
      })
      if (result.count !== 1) {
        throw invalid('Inventory changed while this update was being saved. Reload and try again.', 409)
      }
    } else {
      await transaction.inventory.create({
        data: {
          variantId: variant.id,
          stockOnHand: input.stockOnHand,
          lowStockThreshold: input.lowStockThreshold ?? 0,
        },
      })
    }

    await transaction.inventoryAdjustment.create({
      data: {
        variantId: variant.id,
        changedByUserId: req.admin.id,
        stockBefore: current?.stockOnHand ?? 0,
        stockAfter: input.stockOnHand,
        lowStockThresholdBefore: current?.lowStockThreshold ?? 0,
        lowStockThresholdAfter:
          input.lowStockThreshold ?? current?.lowStockThreshold ?? 0,
        reason: input.reason,
      },
    })

    return transaction.productVariant.findUnique({
      where: { id: variant.id },
      include: inventoryInclude,
    })
  })
  return res.json({ data: inventoryRow(updated) })
}

module.exports = {
  getInventorySummary,
  listAdminInventoryHistory,
  listAdminInventory,
  parseInventoryStatus,
  parseStockUpdate,
  updateAdminInventory,
}
