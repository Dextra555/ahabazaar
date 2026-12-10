const { randomBytes } = require('node:crypto')
const { prisma } = require('../../config/database')

const orderInclude = {
  items: { orderBy: { createdAt: 'asc' } },
  statusHistory: { orderBy: { createdAt: 'asc' } },
}

function calculateShippingTotal(subtotalCents) {
  return subtotalCents >= 5000 ? 0 : 499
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
    currency: order.currency,
    subtotal: Number(order.subtotal.toString()),
    shippingTotal: Number(order.shippingTotal.toString()),
    discountTotal: Number(order.discountTotal.toString()),
    taxTotal: Number(order.taxTotal.toString()),
    grandTotal: Number(order.grandTotal.toString()),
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
                product: true,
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
      if (!variant.isActive || variant.product.status !== 'ACTIVE') {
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
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: 'PENDING',
            changedByUserId: req.customer.id,
            note: 'Order placed by customer.',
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
    notice: 'Order created with payment pending. No payment has been taken.',
  })
}

module.exports = {
  createCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
  mapOrder,
  calculateShippingTotal,
}
