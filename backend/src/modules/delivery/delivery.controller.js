const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { prisma } = require('../../config/database')
const { adminJwtSecret, nodeEnv } = require('../../config/environment')
const { assertOrderStatusTransition } = require('../orders/orderStatus')
const {
  activeDeliveryStatuses,
  assertPartnerTransition,
  deliveryError,
} = require('./deliveryStatus')

const sessionCookie = 'aha_delivery_session'
const sessionMaxAge = 8 * 60 * 60 * 1000
const loginAttempts = new Map()
const attemptLimit = 8
const attemptWindow = 15 * 60 * 1000

function loginRateLimit(req, res, next) {
  const now = Date.now()
  for (const [ip, entry] of loginAttempts) {
    if (entry.expiresAt <= now) loginAttempts.delete(ip)
  }

  const key = req.ip || 'unknown'
  const current = loginAttempts.get(key)
  if (current && current.count >= attemptLimit) {
    return res.status(429).json({
      error: { code: 'LOGIN_RATE_LIMITED', message: 'Too many sign-in attempts. Try again later.' },
    })
  }
  const entry =
    current && current.expiresAt > now
      ? current
      : { count: 0, expiresAt: now + attemptWindow }
  entry.count += 1
  loginAttempts.set(key, entry)
  return next()
}

function setSessionCookie(res, token) {
  res.cookie(sessionCookie, token, {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'strict',
    path: '/api',
    maxAge: sessionMaxAge,
  })
}

function publicPartner(partner) {
  const { passwordHash: _passwordHash, ...safePartner } = partner
  return safePartner
}

async function login(req, res) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'DELIVERY_AUTH_NOT_CONFIGURED',
        message: 'Delivery partner authentication is not configured.',
      },
    })
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!email || email.length > 191 || password.length > 200) {
    return res.status(400).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Enter a valid email and password.' },
    })
  }

  const partner = await prisma.deliveryPartner.findUnique({
    where: { email },
  })
  const passwordMatches = partner
    ? await bcrypt.compare(password, partner.passwordHash)
    : false
  if (!partner || partner.accountStatus !== 'ACTIVE' || !passwordMatches) {
    return res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    })
  }

  loginAttempts.delete(req.ip || 'unknown')
  const token = jwt.sign({}, adminJwtSecret, {
    subject: partner.id,
    issuer: 'aha-bazaar-delivery',
    audience: 'aha-bazaar-delivery-api',
    expiresIn: '8h',
  })
  setSessionCookie(res, token)
  return res.json({ data: publicPartner(partner) })
}

function logout(_req, res) {
  res.clearCookie(sessionCookie, {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'strict',
    path: '/api',
  })
  return res.json({ data: { signedOut: true } })
}

function getCurrentPartner(req, res) {
  return res.json({ data: req.deliveryPartner })
}

async function updateAvailability(req, res) {
  const status = req.body?.availabilityStatus
  if (!['AVAILABLE', 'OFFLINE'].includes(status)) {
    throw deliveryError('availabilityStatus must be AVAILABLE or OFFLINE.')
  }
  const activeCount = await prisma.deliveryAssignment.count({
    where: {
      deliveryPartnerId: req.deliveryPartner.id,
      status: { in: activeDeliveryStatuses },
    },
  })
  if (activeCount) {
    throw deliveryError(
      status === 'OFFLINE'
        ? 'Complete or have your active order reassigned before going offline.'
        : 'You have an active order; availability will update after it is complete.',
      409,
    )
  }

  const partner = await prisma.deliveryPartner.update({
    where: { id: req.deliveryPartner.id },
    data: { availabilityStatus: status },
    select: { id: true, availabilityStatus: true },
  })
  return res.json({ data: partner })
}

function mapPartnerOrder(assignment) {
  const order = assignment.order
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.user
      ? [order.user.firstName, order.user.lastName].filter(Boolean).join(' ') || order.shippingRecipient
      : order.shippingRecipient,
    customerPhone: order.shippingPhone || order.user?.phone || null,
    deliveryAddress: {
      recipientName: order.shippingRecipient,
      phone: order.shippingPhone,
      line1: order.shippingLine1,
      line2: order.shippingLine2,
      city: order.shippingCity,
      region: order.shippingRegion,
      postalCode: order.shippingPostalCode,
      countryCode: order.shippingCountryCode,
    },
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      lineTotal: Number(item.lineTotal.toString()),
    })),
    grandTotal: Number(order.grandTotal.toString()),
    paymentMethod: order.payments[0]?.provider || null,
    paymentStatus: order.paymentStatus,
    orderStatus: order.status,
    createdAt: order.createdAt,
    assignedAt: assignment.assignedAt,
    status: assignment.status,
    partnerAvailabilityStatus: assignment.deliveryPartner.availabilityStatus,
    earningsAmount: Number(assignment.earningsAmount.toString()),
    failureReason: assignment.failureReason,
    deliveredAt: assignment.deliveredAt,
    statusHistory: assignment.statusHistory.map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      reason: entry.reason,
      createdAt: entry.createdAt,
    })),
  }
}

function partnerOrderInclude() {
  return {
    deliveryPartner: { select: { availabilityStatus: true } },
    order: {
      include: {
        items: { orderBy: { createdAt: 'asc' } },
        payments: { select: { provider: true } },
        user: { select: { firstName: true, lastName: true, phone: true } },
      },
    },
    statusHistory: { orderBy: { createdAt: 'asc' } },
  }
}

async function getDashboard(req, res) {
  const today = new Date()
  const startOfToday = new Date(Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  ))
  const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000)
  const [counts, earned, assignments] = await Promise.all([
    prisma.deliveryAssignment.groupBy({
      by: ['status'],
      where: { deliveryPartnerId: req.deliveryPartner.id },
      _count: { _all: true },
    }),
    prisma.deliveryAssignment.aggregate({
      where: {
        deliveryPartnerId: req.deliveryPartner.id,
        status: 'DELIVERED',
        deliveredAt: { gte: startOfToday, lt: endOfToday },
      },
      _sum: { earningsAmount: true },
    }),
    prisma.deliveryAssignment.findMany({
      where: { deliveryPartnerId: req.deliveryPartner.id },
      include: partnerOrderInclude(),
      orderBy: { assignedAt: 'desc' },
      take: 6,
    }),
  ])
  const statusCounts = Object.fromEntries(
    counts.map((entry) => [entry.status, entry._count._all]),
  )
  const total = counts.reduce((sum, entry) => sum + entry._count._all, 0)
  return res.json({
    data: {
      statistics: {
        totalAssigned: total,
        newOrders: statusCounts.ASSIGNED || 0,
        accepted: statusCounts.ACCEPTED || 0,
        pickedUp: statusCounts.PICKED_UP || 0,
        outForDelivery: statusCounts.OUT_FOR_DELIVERY || 0,
        delivered: statusCounts.DELIVERED || 0,
        cancelledOrFailed: (statusCounts.CANCELLED || 0) + (statusCounts.FAILED || 0),
        todaysEarnings: Number(earned._sum.earningsAmount?.toString() || '0'),
      },
      partner: req.deliveryPartner,
      orders: assignments.map(mapPartnerOrder),
    },
  })
}

async function listPartnerOrders(req, res) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page)
  const limit = req.query.limit === undefined ? 20 : Number(req.query.limit)
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw deliveryError('page must be a positive integer and limit must be between 1 and 100.')
  }
  const status = req.query.status
  if (status && ![
    'ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY',
    'DELIVERED', 'FAILED', 'CANCELLED',
  ].includes(status)) {
    throw deliveryError('status is not a valid delivery status.')
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
  if (search.length > 100) throw deliveryError('search must be no longer than 100 characters.')
  const where = {
    deliveryPartnerId: req.deliveryPartner.id,
    ...(status ? { status } : {}),
    ...(search ? {
      order: {
        OR: [
          { orderNumber: { contains: search } },
          { shippingRecipient: { contains: search } },
          { shippingPhone: { contains: search } },
          { user: { is: { firstName: { contains: search } } } },
          { user: { is: { lastName: { contains: search } } } },
        ],
      },
    } : {}),
  }
  const [assignments, total] = await Promise.all([
    prisma.deliveryAssignment.findMany({
      where,
      include: partnerOrderInclude(),
      orderBy: { assignedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.deliveryAssignment.count({ where }),
  ])
  return res.json({
    data: assignments.map(mapPartnerOrder),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

async function getPartnerOrder(req, res) {
  const assignment = await prisma.deliveryAssignment.findFirst({
    where: {
      orderId: req.params.id,
      deliveryPartnerId: req.deliveryPartner.id,
    },
    include: partnerOrderInclude(),
  })
  if (!assignment) throw deliveryError('Order not found.', 404)
  return res.json({ data: mapPartnerOrder(assignment) })
}

async function updatePartnerOrderStatus(req, res) {
  const nextStatus = req.body?.status
  if (!['ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'].includes(nextStatus)) {
    throw deliveryError('status is not a valid partner delivery action.')
  }
  const reason = req.body?.reason
  if (nextStatus === 'FAILED' && (
    typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000
  )) {
    throw deliveryError('A failure reason is required and must be no longer than 1000 characters.')
  }

  const updated = await prisma.$transaction(async (transaction) => {
    const assignment = await transaction.deliveryAssignment.findFirst({
      where: {
        orderId: req.params.id,
        deliveryPartnerId: req.deliveryPartner.id,
      },
      include: {
        order: {
          include: {
            items: true,
            payments: { select: { provider: true, status: true } },
          },
        },
      },
    })
    if (!assignment) throw deliveryError('Order not found.', 404)
    assertPartnerTransition(assignment.status, nextStatus)

    const changedAt = new Date()
    const changed = await transaction.deliveryAssignment.updateMany({
      where: {
        id: assignment.id,
        deliveryPartnerId: req.deliveryPartner.id,
        status: assignment.status,
      },
      data: {
        status: nextStatus,
        ...(nextStatus === 'ACCEPTED' ? { acceptedAt: changedAt } : {}),
        ...(nextStatus === 'PICKED_UP' ? { pickedUpAt: changedAt } : {}),
        ...(nextStatus === 'OUT_FOR_DELIVERY' ? { outForDeliveryAt: changedAt } : {}),
        ...(nextStatus === 'DELIVERED' ? { deliveredAt: changedAt } : {}),
        ...(nextStatus === 'FAILED' ? { failedAt: changedAt, failureReason: reason.trim() } : {}),
      },
    })
    if (changed.count !== 1) {
      throw deliveryError('Order status changed while this update was being saved. Reload and try again.', 409)
    }

    let orderStatus = assignment.order.status
    let orderChanged = false
    if (nextStatus === 'PICKED_UP' && orderStatus === 'PROCESSING') {
      assertOrderStatusTransition({
        ...assignment.order,
        paymentMethod: assignment.order.payments[0]?.provider,
      }, 'SHIPPED')
      for (const item of assignment.order.items) {
        if (!item.variantId) continue
        const inventory = await transaction.inventory.findUnique({
          where: { variantId: item.variantId },
          select: { stockOnHand: true, reservedQuantity: true },
        })
        if (!inventory) continue
        if (
          inventory.stockOnHand < item.quantity ||
          inventory.reservedQuantity < item.quantity
        ) {
          throw deliveryError('Inventory reservation could not be updated for this order.', 409)
        }
        const inventoryUpdate = await transaction.inventory.updateMany({
          where: {
            variantId: item.variantId,
            stockOnHand: { gte: item.quantity },
            reservedQuantity: { gte: item.quantity },
          },
          data: {
            stockOnHand: { decrement: item.quantity },
            reservedQuantity: { decrement: item.quantity },
          },
        })
        if (!inventoryUpdate.count) {
          throw deliveryError('Inventory reservation could not be updated for this order.', 409)
        }
      }
      orderStatus = 'SHIPPED'
      orderChanged = true
    } else if (nextStatus === 'DELIVERED' && orderStatus === 'SHIPPED') {
      assertOrderStatusTransition({
        ...assignment.order,
        paymentMethod: assignment.order.payments[0]?.provider,
      }, 'DELIVERED')
      orderStatus = 'DELIVERED'
      orderChanged = true
    }

    if (orderChanged) {
      const orderUpdate = await transaction.order.updateMany({
        where: { id: assignment.orderId, status: assignment.order.status },
        data: { status: orderStatus },
      })
      if (orderUpdate.count !== 1) {
        throw deliveryError('Order status changed while this update was being saved. Reload and try again.', 409)
      }
      await transaction.orderStatusHistory.create({
        data: {
          orderId: assignment.orderId,
          fromStatus: assignment.order.status,
          toStatus: orderStatus,
          note: nextStatus === 'PICKED_UP' ? 'Picked up by delivery partner.' : 'Delivered by delivery partner.',
        },
      })
    }

    await transaction.deliveryStatusHistory.create({
      data: {
        assignmentId: assignment.id,
        orderId: assignment.orderId,
        deliveryPartnerId: req.deliveryPartner.id,
        changedByPartnerId: req.deliveryPartner.id,
        fromStatus: assignment.status,
        toStatus: nextStatus,
        reason: nextStatus === 'FAILED' ? reason.trim() : null,
      },
    })

    if (['DELIVERED', 'FAILED'].includes(nextStatus)) {
      const remainingActive = await transaction.deliveryAssignment.count({
        where: {
          id: { not: assignment.id },
          deliveryPartnerId: req.deliveryPartner.id,
          status: { in: activeDeliveryStatuses },
        },
      })
      await transaction.deliveryPartner.update({
        where: { id: req.deliveryPartner.id },
        data: { availabilityStatus: remainingActive ? 'BUSY' : 'AVAILABLE' },
      })
    }

    return transaction.deliveryAssignment.findUnique({
      where: { id: assignment.id },
      include: partnerOrderInclude(),
    })
  })
  return res.json({ data: mapPartnerOrder(updated) })
}

module.exports = {
  getCurrentPartner,
  getDashboard,
  getPartnerOrder,
  listPartnerOrders,
  login,
  loginRateLimit,
  logout,
  updateAvailability,
  updatePartnerOrderStatus,
}
