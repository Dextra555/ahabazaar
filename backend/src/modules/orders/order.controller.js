const { randomBytes } = require('node:crypto')
const { prisma } = require('../../config/database')
const { isPublicProduct } = require('../../utils/productVisibility')
const { assertOrderStatusTransition } = require('./orderStatus')
const { expireStripeCheckoutSession } = require('../payments/stripe.service')
const { activeDeliveryStatuses } = require('../delivery/deliveryStatus')

const orderInclude = {
  items: { orderBy: { createdAt: 'asc' } },
  payments: { select: { provider: true, status: true } },
  statusHistory: { orderBy: { createdAt: 'asc' } },
  deliveryAssignment: {
    include: {
      deliveryPartner: {
        select: {
          id: true,
          name: true,
          phone: true,
          vehicleType: true,
          availabilityStatus: true,
        },
      },
      statusHistory: {
        orderBy: { createdAt: 'asc' },
        select: { fromStatus: true, toStatus: true, reason: true, createdAt: true },
      },
    },
  },
}

function calculateShippingTotal(subtotalCents) {
  return subtotalCents >= 5000 ? 0 : 499
}

async function releaseInventoryReservations(transaction, items) {
  for (const item of items) {
    if (!item.variantId) continue
    const inventory = await transaction.inventory.findUnique({
      where: { variantId: item.variantId },
      select: { variantId: true },
    })
    if (!inventory) continue

    const released = await transaction.inventory.updateMany({
      where: {
        variantId: item.variantId,
        reservedQuantity: { gte: item.quantity },
      },
      data: { reservedQuantity: { decrement: item.quantity } },
    })
    if (!released.count) {
      throw requestError('Inventory reservation could not be released.', 409)
    }
  }
}

async function restoreOrderItemsToCart(transaction, userId, items) {
  const restorableItems = items.filter((item) => item.variantId && item.quantity > 0)
  if (!restorableItems.length) return

  const cart = await transaction.cart.upsert({
    where: { userId },
    create: { userId },
    update: {},
  })
  for (const item of restorableItems) {
    await transaction.cartItem.upsert({
      where: {
        cartId_variantId: { cartId: cart.id, variantId: item.variantId },
      },
      create: {
        cartId: cart.id,
        variantId: item.variantId,
        quantity: item.quantity,
      },
      update: { quantity: { increment: item.quantity } },
    })
  }
}

function requestError(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'ORDER_NOT_FOUND' : 'INVALID_ORDER_REQUEST'
  return error
}

function requiredText(value, field, maximumLength) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim().length > maximumLength
  ) {
    throw requestError(`${field} is required and must be no longer than ${maximumLength} characters.`)
  }
  return value.trim()
}

function optionalText(value, field, maximumLength) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || value.trim().length > maximumLength) {
    throw requestError(`${field} must be a string no longer than ${maximumLength} characters.`)
  }
  return value.trim() || null
}

function parseShippingAddress(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw requestError('A shipping address is required.')
  }
  const countryCode = value.countryCode === undefined ? 'GB' : value.countryCode
  if (typeof countryCode !== 'string' || !/^[A-Za-z]{2}$/.test(countryCode)) {
    throw requestError('countryCode must contain two letters.')
  }
  return {
    shippingRecipient: requiredText(value.recipientName, 'recipientName', 150),
    shippingPhone: optionalText(value.phone, 'phone', 32),
    shippingLine1: requiredText(value.line1, 'line1', 255),
    shippingLine2: optionalText(value.line2, 'line2', 255),
    shippingCity: requiredText(value.city, 'city', 100),
    shippingRegion: optionalText(value.region, 'region', 100),
    shippingPostalCode: requiredText(value.postalCode, 'postalCode', 24),
    shippingCountryCode: countryCode.toUpperCase(),
  }
}

function orderNumber() {
  return `AB-${Date.now()}-${randomBytes(5).toString('hex').toUpperCase()}`
}

function mapOrder(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.payments?.[0]?.provider || null,
    currency: order.currency,
    subtotal: Number(order.subtotal.toString()),
    shippingTotal: Number(order.shippingTotal.toString()),
    discountTotal: Number(order.discountTotal.toString()),
    taxTotal: Number(order.taxTotal.toString()),
    grandTotal: Number(order.grandTotal.toString()),
    trackingNumber: order.trackingNumber,
    shippingAddress: {
      recipientName: order.shippingRecipient,
      phone: order.shippingPhone,
      line1: order.shippingLine1,
      line2: order.shippingLine2,
      city: order.shippingCity,
      region: order.shippingRegion,
      postalCode: order.shippingPostalCode,
      countryCode: order.shippingCountryCode,
    },
    customerNote: order.customerNote,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    statusHistory: (order.statusHistory || []).map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      note: entry.note,
      createdAt: entry.createdAt,
    })),
    delivery: order.deliveryAssignment
      ? {
          status: order.deliveryAssignment.status,
          assignedAt: order.deliveryAssignment.assignedAt,
          acceptedAt: order.deliveryAssignment.acceptedAt,
          pickedUpAt: order.deliveryAssignment.pickedUpAt,
          outForDeliveryAt: order.deliveryAssignment.outForDeliveryAt,
          deliveredAt: order.deliveryAssignment.deliveredAt,
          failureReason: order.deliveryAssignment.failureReason,
          partner: {
            name: order.deliveryAssignment.deliveryPartner.name,
            vehicleType: order.deliveryAssignment.deliveryPartner.vehicleType,
          },
          statusHistory: order.deliveryAssignment.statusHistory,
        }
      : null,
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      unitPrice: Number(item.unitPrice.toString()),
      quantity: item.quantity,
      lineTotal: Number(item.lineTotal.toString()),
    })),
    itemCount: order.items.reduce((total, item) => total + item.quantity, 0),
  }
}

async function listCustomerOrders(req, res) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page)
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit)
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw requestError('page must be a positive integer and limit must be between 1 and 50.')
  }
  const where = { userId: req.customer.id }
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ])
  return res.json({
    data: orders.map(mapOrder),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

async function getCustomerOrder(req, res) {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, userId: req.customer.id },
    include: orderInclude,
  })
  if (!order) throw requestError('Order not found.', 404)
  return res.json({ data: mapOrder(order) })
}

async function createCustomerOrder(req, res) {
  const paymentMethod = req.body?.paymentMethod || 'stripe'
  if (!['stripe', 'cash_on_delivery'].includes(paymentMethod)) {
    throw requestError('paymentMethod must be stripe or cash_on_delivery.')
  }
  if (req.body?.addressId !== undefined && (
    typeof req.body.addressId !== 'string' || !req.body.addressId.trim() || req.body.addressId.length > 30
  )) {
    throw requestError('addressId must identify one of your saved addresses.')
  }
  const shipping = req.body?.addressId
    ? await prisma.address.findFirst({
        where: { id: req.body.addressId, userId: req.customer.id },
      }).then((address) => {
        if (!address) throw requestError('Saved address not found.', 404)
        return parseShippingAddress({
          recipientName: address.recipientName,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          region: address.region,
          postalCode: address.postalCode,
          countryCode: address.countryCode,
        })
      })
    : parseShippingAddress(req.body?.shippingAddress)
  const customerNote = optionalText(req.body?.customerNote, 'customerNote', 2000)
  const order = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`
      SELECT id FROM \`Cart\` WHERE userId = ${req.customer.id} FOR UPDATE
    `
    const cart = await transaction.cart.findUnique({
      where: { userId: req.customer.id },
      include: {
        items: {
          include: {
            variant: {
              include: {
                inventory: true,
                product: {
                  include: {
                    vendor: {
                      select: {
                        status: true,
                        user: { select: { isActive: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    })
    if (!cart?.items.length) throw requestError('Your basket is empty.')

    let subtotalCents = 0
    const orderItems = []
    for (const item of cart.items) {
      const { variant } = item
      if (!variant.isActive || !isPublicProduct(variant.product)) {
        throw requestError('A product in your basket is no longer available.', 409)
      }

      if (variant.inventory) {
        const reservation = await transaction.inventory.updateMany({
          where: {
            variantId: variant.id,
            stockOnHand: {
              gte: item.quantity + variant.inventory.reservedQuantity,
            },
            reservedQuantity: variant.inventory.reservedQuantity,
          },
          data: { reservedQuantity: { increment: item.quantity } },
        })
        if (reservation.count !== 1) {
          throw requestError('Stock has changed. Please review your basket.', 409)
        }
      }

      const unitPriceCents = Math.round(Number(variant.price.toString()) * 100)
      const lineTotalCents = unitPriceCents * item.quantity
      subtotalCents += lineTotalCents
      orderItems.push({
        productName: variant.product.name,
        variantName: variant.name,
        sku: variant.sku,
        unitPrice: (unitPriceCents / 100).toFixed(2),
        quantity: item.quantity,
        lineTotal: (lineTotalCents / 100).toFixed(2),
        variant: { connect: { id: variant.id } },
      })
    }

    const subtotal = (subtotalCents / 100).toFixed(2)
    const shippingCents = calculateShippingTotal(subtotalCents)
    const shippingTotal = (shippingCents / 100).toFixed(2)
    const grandTotal = ((subtotalCents + shippingCents) / 100).toFixed(2)
    const created = await transaction.order.create({
      data: {
        orderNumber: orderNumber(),
        userId: req.customer.id,
        customerEmail: req.customer.email,
        status: 'PENDING',
        paymentStatus: 'PENDING',
        currency: 'GBP',
        subtotal,
        shippingTotal,
        discountTotal: '0.00',
        taxTotal: '0.00',
        grandTotal,
        ...shipping,
        customerNote,
        items: { create: orderItems },
        ...(paymentMethod === 'cash_on_delivery'
          ? {
              payments: {
                create: {
                  provider: 'cash_on_delivery',
                  method: 'cash_on_delivery',
                  status: 'PENDING',
                  amount: grandTotal,
                  currency: 'GBP',
                },
              },
            }
          : {}),
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: 'PENDING',
            changedByUserId: req.customer.id,
            note: paymentMethod === 'cash_on_delivery'
              ? 'Cash on delivery selected; payment is due when delivered.'
              : 'Order placed by customer.',
          },
        },
        payments: {
          create: {
            provider: 'manual',
            method: 'pending',
            status: 'PENDING',
            amount: grandTotal,
            currency: 'GBP',
          },
        },
      },
      include: orderInclude,
    })
    await transaction.cartItem.deleteMany({ where: { cartId: cart.id } })
    return created
  })
  return res.status(201).json({
    data: mapOrder(order),
    notice: paymentMethod === 'cash_on_delivery'
      ? 'Order created with cash on delivery. Payment is due when delivered.'
      : 'Order created with payment pending. No payment has been taken.',
  })
}

async function cancelCustomerOrder(req, res) {
  const ownedOrder = await prisma.order.findFirst({
    where: { id: req.params.id, userId: req.customer.id },
    select: { id: true },
  })
  if (!ownedOrder) throw requestError('Order not found.', 404)

  const payment = await prisma.payment.findUnique({
    where: {
      orderId_provider: { orderId: ownedOrder.id, provider: 'stripe' },
    },
  })
  if (payment?.status === 'PENDING' && payment.providerReference) {
    await expireStripeCheckoutSession(payment.providerReference)
  }

  const result = await prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findFirst({
      where: { id: req.params.id, userId: req.customer.id },
      include: { items: true },
    })
    if (!order) throw requestError('Order not found.', 404)
    assertOrderStatusTransition(order, 'CANCELLED')

    await releaseInventoryReservations(transaction, order.items)

    const changed = await transaction.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: 'CANCELLED' },
    })
    if (changed.count !== 1) {
      throw requestError('Order status changed while cancellation was being saved.', 409)
    }
    await transaction.payment.updateMany({
      where: {
        orderId: order.id,
        provider: { in: ['stripe', 'cash_on_delivery'] },
        status: 'PENDING',
      },
      data: { status: 'FAILED' },
    })
    await restoreOrderItemsToCart(transaction, req.customer.id, order.items)
    await transaction.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: 'CANCELLED',
        changedByUserId: req.customer.id,
        note: 'Cancelled by customer.',
      },
    })
    const assignment = await transaction.deliveryAssignment.findUnique({
      where: { orderId: order.id },
    })
    if (assignment && !['DELIVERED', 'CANCELLED'].includes(assignment.status)) {
      const deliveryChanged = await transaction.deliveryAssignment.updateMany({
        where: { id: assignment.id, status: assignment.status },
        data: { status: 'CANCELLED' },
      })
      if (deliveryChanged.count !== 1) {
        throw requestError('Delivery assignment changed while cancellation was being saved.', 409)
      }
      await transaction.deliveryStatusHistory.create({
        data: {
          assignmentId: assignment.id,
          orderId: order.id,
          deliveryPartnerId: assignment.deliveryPartnerId,
          fromStatus: assignment.status,
          toStatus: 'CANCELLED',
          reason: 'Cancelled by customer.',
        },
      })
      const remainingActive = await transaction.deliveryAssignment.count({
        where: {
          id: { not: assignment.id },
          deliveryPartnerId: assignment.deliveryPartnerId,
          status: { in: activeDeliveryStatuses },
        },
      })
      await transaction.deliveryPartner.update({
        where: { id: assignment.deliveryPartnerId },
        data: { availabilityStatus: remainingActive ? 'BUSY' : 'AVAILABLE' },
      })
    }
    const updated = await transaction.order.findUnique({
      where: { id: order.id },
      include: orderInclude,
    })
    return updated
  })

  return res.json({ data: mapOrder(result) })
}

module.exports = {
  cancelCustomerOrder,
  createCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
  mapOrder,
  calculateShippingTotal,
  releaseInventoryReservations,
  restoreOrderItemsToCart,
}
