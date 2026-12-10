const { prisma } = require('../../config/database')
const { mapOrder } = require('./order.controller')
const { assertOrderStatusTransition } = require('./orderStatus')

const orderStatuses = new Set([
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
])

function invalid(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'ORDER_NOT_FOUND' : 'INVALID_ORDER_UPDATE'
  return error
}

async function listAdminOrders(req, res) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page)
  const limit = req.query.limit === undefined ? 20 : Number(req.query.limit)
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw invalid('page must be a positive integer and limit must be between 1 and 100.')
  }
  if (req.query.status && !orderStatuses.has(req.query.status)) {
    throw invalid('status is not a valid order status.')
  }
  if (
    req.query.search !== undefined &&
    (typeof req.query.search !== 'string' || req.query.search.length > 191)
  ) {
    throw invalid('search must be no longer than 191 characters.')
  }
  const dateFrom = parseDateFilter(req.query.dateFrom, 'dateFrom')
  const dateTo = parseDateFilter(req.query.dateTo, 'dateTo')
  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw invalid('dateFrom must be on or before dateTo.')
  }
  const terms = typeof req.query.search === 'string'
    ? req.query.search.trim().split(/\s+/).filter(Boolean)
    : []
  const where = {
    ...(req.query.status ? { status: req.query.status } : {}),
    ...(terms.length ? {
      AND: terms.map((term) => ({
        OR: [
          { id: { contains: term } },
          { orderNumber: { contains: term } },
          { customerEmail: { contains: term } },
          { user: { is: { firstName: { contains: term } } } },
          { user: { is: { lastName: { contains: term } } } },
          { user: { is: { phone: { contains: term } } } },
        ],
      })),
    } : {}),
    ...(dateFrom || dateTo ? {
      createdAt: {
        ...(dateFrom ? { gte: dateFrom } : {}),
        ...(dateTo ? { lt: new Date(dateTo.getTime() + 24 * 60 * 60 * 1000) } : {}),
      },
    } : {}),
  }
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: {
        ...orderInclude,
        user: { select: { firstName: true, lastName: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ])
  return res.json({
    data: orders.map((order) => ({
      ...mapOrder(order),
      customer: {
        email: order.customerEmail,
        firstName: order.user.firstName,
        lastName: order.user.lastName,
        phone: order.user.phone,
      },
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

async function getAdminOrder(req, res) {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: {
      ...orderInclude,
      user: {
        select: { id: true, email: true, firstName: true, lastName: true, phone: true },
      },
    },
  })
  if (!order) throw invalid('Order not found.', 404)
  return res.json({
    data: {
      ...mapOrder(order),
      customer: order.user,
      trackingNumber: order.trackingNumber,
    },
  })
}

function parseDateFilter(value, field) {
  if (value === undefined || value === '') return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw invalid(`${field} must use YYYY-MM-DD format.`)
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw invalid(`${field} must be a valid calendar date.`)
  }
  return date
}

async function updateAdminOrderStatus(req, res) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw invalid('Request body must be an object.')
  }
  const nextStatus = req.body.status
  if (!orderStatuses.has(nextStatus)) throw invalid('status is not a valid order status.')
  if (
    req.body.trackingNumber !== undefined &&
    (typeof req.body.trackingNumber !== 'string' || req.body.trackingNumber.length > 100)
  ) {
    throw invalid('trackingNumber must be a string no longer than 100 characters.')
  }
  const result = await prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: req.params.id },
      include: { items: true },
    })
    if (!order) throw invalid('Order not found.', 404)
    assertOrderStatusTransition(order, nextStatus)

    if (nextStatus === 'CANCELLED' || nextStatus === 'SHIPPED') {
      for (const item of order.items) {
        if (!item.variantId) continue
        const inventory = await transaction.inventory.findUnique({
          where: { variantId: item.variantId },
          select: { stockOnHand: true, reservedQuantity: true },
        })
        if (!inventory) continue
        if (
          nextStatus === 'SHIPPED' &&
          (inventory.stockOnHand < item.quantity ||
            inventory.reservedQuantity < item.quantity)
        ) {
          throw invalid('Inventory reservation could not be updated for this order.', 409)
        }
        const where = {
          variantId: item.variantId,
          ...(nextStatus === 'SHIPPED'
            ? { stockOnHand: { gte: item.quantity } }
            : {}),
          reservedQuantity: { gte: item.quantity },
        }
        const data =
          nextStatus === 'SHIPPED'
            ? {
                stockOnHand: { decrement: item.quantity },
                reservedQuantity: { decrement: item.quantity },
              }
            : { reservedQuantity: { decrement: item.quantity } }
        const update = await transaction.inventory.updateMany({ where, data })
        if (!update.count) {
          throw invalid('Inventory reservation could not be updated for this order.', 409)
        }
      }
    }

    const changed = await transaction.order.updateMany({
      where: { id: order.id, status: order.status },
      data: {
        status: nextStatus,
        ...(req.body.trackingNumber !== undefined
          ? { trackingNumber: req.body.trackingNumber.trim() || null }
          : {}),
      },
    })
    if (changed.count !== 1) {
      throw invalid('Order status changed while this update was being saved. Reload and try again.', 409)
    }
    await transaction.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: nextStatus,
        changedByUserId: req.admin.id,
      },
    })
    const updated = await transaction.order.findUnique({
      where: { id: order.id },
      include: orderInclude,
    })
    return updated
  })
  return res.json({ data: mapOrder(result) })
}

const orderInclude = {
  items: { orderBy: { createdAt: 'asc' } },
  statusHistory: { orderBy: { createdAt: 'asc' } },
}

module.exports = {
  getAdminOrder,
  listAdminOrders,
  parseDateFilter,
  updateAdminOrderStatus,
}
