const { prisma } = require('../../config/database')
const { mapOrder } = require('./order.controller')

const orderStatuses = new Set([
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
])

const transitions = {
  PENDING: new Set(['CONFIRMED', 'CANCELLED']),
  CONFIRMED: new Set(['PROCESSING', 'CANCELLED']),
  PROCESSING: new Set(['SHIPPED', 'CANCELLED']),
  SHIPPED: new Set(['DELIVERED']),
  DELIVERED: new Set(['REFUNDED']),
  CANCELLED: new Set(),
  REFUNDED: new Set(),
}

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
  const where = {
    ...(req.query.status ? { status: req.query.status } : {}),
    ...(req.query.search
      ? {
          OR: [
            { orderNumber: { contains: req.query.search.trim() } },
            { customerEmail: { contains: req.query.search.trim() } },
          ],
        }
      : {}),
  }
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: { ...orderInclude, user: { select: { firstName: true, lastName: true } } },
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
    if (!transitions[order.status].has(nextStatus)) {
      throw invalid(`Order cannot move from ${order.status} to ${nextStatus}.`, 409)
    }
    if (
      ['PROCESSING', 'SHIPPED', 'DELIVERED'].includes(nextStatus) &&
      order.paymentStatus !== 'CAPTURED'
    ) {
      throw invalid('This order cannot be fulfilled until payment has been captured.', 409)
    }
    if (nextStatus === 'REFUNDED' && order.paymentStatus !== 'CAPTURED') {
      throw invalid('A refund cannot be recorded because this order has no captured payment.', 409)
    }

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

    return transaction.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        ...(req.body.trackingNumber !== undefined
          ? { trackingNumber: req.body.trackingNumber.trim() || null }
          : {}),
      },
      include: orderInclude,
    })
  })
  return res.json({ data: mapOrder(result) })
}

const orderInclude = {
  items: { orderBy: { createdAt: 'asc' } },
}

module.exports = { getAdminOrder, listAdminOrders, updateAdminOrderStatus }
