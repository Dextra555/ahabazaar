const { prisma } = require('../../config/database')
const {
  releaseInventoryReservations,
  restoreOrderItemsToCart,
} = require('../orders/order.controller')
const {
  expireStripeCheckoutSession,
  getFrontendUrl,
  getStripeClient,
  getStripeWebhookSecret,
  isStripeCheckoutConfigured,
  paymentError,
} = require('./stripe.service')

function amountInMinorUnits(value) {
  const amount = Math.round(Number(value.toString()) * 100)
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw paymentError('The order total is invalid for payment.', 409, 'INVALID_ORDER_TOTAL')
  }
  return amount
}

function buildCheckoutSessionParams(order, frontendUrl) {
  if (
    Number(order.discountTotal.toString()) !== 0 ||
    Number(order.taxTotal.toString()) !== 0
  ) {
    throw paymentError(
      'This order contains a discount or tax configuration that Stripe checkout does not support yet.',
      409,
      'UNSUPPORTED_ORDER_TOTAL',
    )
  }

  const currency = order.currency.toLowerCase()
  const lineItems = order.items.map((item) => ({
    price_data: {
      currency,
      product_data: {
        name: [item.productName, item.variantName].filter(Boolean).join(' — '),
      },
      unit_amount: amountInMinorUnits(item.unitPrice),
    },
    quantity: item.quantity,
  }))
  const shippingAmount = amountInMinorUnits(order.shippingTotal)
  if (shippingAmount > 0) {
    lineItems.push({
      price_data: {
        currency,
        product_data: { name: 'Delivery' },
        unit_amount: shippingAmount,
      },
      quantity: 1,
    })
  }

  const calculatedTotal = lineItems.reduce(
    (total, item) => total + item.price_data.unit_amount * item.quantity,
    0,
  )
  if (calculatedTotal !== amountInMinorUnits(order.grandTotal)) {
    throw paymentError(
      'The order total changed. Refresh your order before paying.',
      409,
      'ORDER_TOTAL_MISMATCH',
    )
  }

  const orderPath = `/account/orders/${encodeURIComponent(order.id)}`
  return {
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: order.customerEmail,
    client_reference_id: order.id,
    line_items: lineItems,
    metadata: {
      orderId: order.id,
      customerId: order.userId,
    },
    payment_intent_data: {
      metadata: {
        orderId: order.id,
        customerId: order.userId,
      },
    },
    success_url: `${frontendUrl}${orderPath}?payment=success`,
    cancel_url: `${frontendUrl}${orderPath}?payment=cancelled`,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
  }
}

function createResponseError(message, statusCode = 400, code = 'INVALID_PAYMENT_REQUEST') {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

async function getPaymentConfiguration(req, res) {
  return res.json({
    data: {
      provider: 'stripe',
      mode: 'test',
      stripeCheckoutEnabled: isStripeCheckoutConfigured(),
    },
  })
}

async function createOrderCheckoutSession(req, res) {
  if (!isStripeCheckoutConfigured()) {
    throw paymentError('Stripe test checkout is not configured. No payment or order was created.')
  }

  const order = await prisma.order.findFirst({
    where: { id: req.params.id, userId: req.customer.id },
    include: { items: { orderBy: { createdAt: 'asc' } } },
  })
  if (!order) throw createResponseError('Order not found.', 404, 'ORDER_NOT_FOUND')
  if (order.status !== 'PENDING' || order.paymentStatus !== 'PENDING') {
    throw createResponseError('Only unpaid pending orders can be paid.', 409, 'ORDER_NOT_PAYABLE')
  }

  const stripe = getStripeClient()
  const existingPayment = await prisma.payment.findUnique({
    where: {
      orderId_provider: { orderId: order.id, provider: 'stripe' },
    },
  })

  if (existingPayment?.providerReference) {
    const existingSession = await stripe.checkout.sessions.retrieve(
      existingPayment.providerReference,
    )
    if (existingSession.status === 'open' && existingSession.url) {
      return res.json({ data: { checkoutUrl: existingSession.url } })
    }
    if (existingSession.status === 'complete') {
      if (existingSession.payment_status === 'paid') {
        await completeStripeCheckoutSession(existingSession)
        return res.json({ data: { alreadyPaid: true } })
      }
      throw createResponseError(
        'The existing payment session has completed but is not paid. Contact support before retrying.',
        409,
        'PAYMENT_SESSION_COMPLETED_UNPAID',
      )
    }
  }

  const frontendUrl = getFrontendUrl()
  const sessionParams = buildCheckoutSessionParams(order, frontendUrl)
  const idempotencyKey = existingPayment?.providerReference
    ? `order-${order.id}-${existingPayment.providerReference}`
    : `order-${order.id}-initial`
  const session = await stripe.checkout.sessions.create(sessionParams, {
    idempotencyKey,
  })

  await prisma.payment.upsert({
    where: {
      orderId_provider: { orderId: order.id, provider: 'stripe' },
    },
    create: {
      orderId: order.id,
      provider: 'stripe',
      providerReference: session.id,
      method: 'checkout_session',
      status: 'PENDING',
      amount: order.grandTotal,
      currency: order.currency,
    },
    update: {
      providerReference: session.id,
      method: 'checkout_session',
      status: 'PENDING',
      amount: order.grandTotal,
      currency: order.currency,
    },
  })

  if (!session.url) {
    await expireStripeCheckoutSession(session.id)
    throw paymentError('Stripe did not return a checkout URL. Try again.')
  }
  return res.json({ data: { checkoutUrl: session.url } })
}

async function completeStripeCheckoutSession(session) {
  if (session.payment_status !== 'paid') return

  await prisma.$transaction(async (transaction) => {
    const payment = await transaction.payment.findUnique({
      where: { providerReference: session.id },
      include: { order: true },
    })
    if (!payment) {
      throw paymentError('The Stripe payment does not match an order.', 409, 'PAYMENT_ORDER_NOT_FOUND')
    }
    const order = payment.order
    if (
      session.metadata?.orderId !== order.id ||
      session.client_reference_id !== order.id ||
      session.currency !== order.currency.toLowerCase() ||
      session.amount_total !== amountInMinorUnits(order.grandTotal)
    ) {
      throw paymentError('Stripe payment details do not match the order.', 409, 'STRIPE_PAYMENT_MISMATCH')
    }
    if (payment.status === 'CAPTURED' && order.paymentStatus === 'CAPTURED') return
    if (order.status !== 'PENDING' || order.paymentStatus !== 'PENDING') {
      throw paymentError('The order is no longer awaiting payment.', 409, 'ORDER_NOT_PAYABLE')
    }

    const paymentUpdate = await transaction.payment.updateMany({
      where: { id: payment.id, status: 'PENDING' },
      data: { status: 'CAPTURED' },
    })
    const orderUpdate = await transaction.order.updateMany({
      where: { id: order.id, status: 'PENDING', paymentStatus: 'PENDING' },
      data: { status: 'CONFIRMED', paymentStatus: 'CAPTURED' },
    })
    if (paymentUpdate.count !== 1 || orderUpdate.count !== 1) {
      throw paymentError('Payment state changed while confirmation was being saved.', 409, 'PAYMENT_STATE_CHANGED')
    }
    await transaction.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: 'PENDING',
        toStatus: 'CONFIRMED',
        note: 'Payment captured through Stripe.',
      },
    })
  })
}

async function expireStripeCheckoutOrder(session) {
  const payment = await prisma.payment.findUnique({
    where: { providerReference: session.id },
    include: { order: { include: { items: true } } },
  })
  if (!payment) return

  const latestPayment = await prisma.payment.findUnique({
    where: {
      orderId_provider: { orderId: payment.orderId, provider: 'stripe' },
    },
  })
  if (latestPayment?.id !== payment.id) return

  await prisma.$transaction(async (transaction) => {
    const currentPayment = await transaction.payment.findUnique({
      where: { id: payment.id },
      include: { order: { include: { items: true } } },
    })
    if (
      !currentPayment ||
      currentPayment.status !== 'PENDING' ||
      currentPayment.order.status !== 'PENDING'
    ) {
      return
    }
    const changed = await transaction.order.updateMany({
      where: {
        id: currentPayment.orderId,
        status: 'PENDING',
        paymentStatus: 'PENDING',
      },
      data: { status: 'CANCELLED' },
    })
    if (changed.count !== 1) return

    await transaction.payment.updateMany({
      where: { id: currentPayment.id, status: 'PENDING' },
      data: { status: 'FAILED' },
    })
    await releaseInventoryReservations(transaction, currentPayment.order.items)
    await restoreOrderItemsToCart(
      transaction,
      currentPayment.order.userId,
      currentPayment.order.items,
    )
    await transaction.orderStatusHistory.create({
      data: {
        orderId: currentPayment.orderId,
        fromStatus: 'PENDING',
        toStatus: 'CANCELLED',
        note: 'Stripe checkout session expired; items were returned to the basket.',
      },
    })
  })
}

async function handleStripeEvent(event) {
  const session = event.data?.object
  if (!session || typeof session.id !== 'string') return

  if (
    event.type === 'checkout.session.completed' &&
    session.payment_status === 'paid'
  ) {
    await completeStripeCheckoutSession(session)
  } else if (event.type === 'checkout.session.expired') {
    await expireStripeCheckoutOrder(session)
  }
}

async function handleStripeWebhook(req, res) {
  const signature = req.get('stripe-signature')
  if (!Buffer.isBuffer(req.body) || !signature) {
    throw createResponseError('A signed Stripe webhook is required.', 400, 'INVALID_STRIPE_WEBHOOK')
  }

  const stripe = getStripeClient()
  const webhookSecret = getStripeWebhookSecret()
  let event
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      webhookSecret,
    )
  } catch {
    throw createResponseError('Stripe webhook signature verification failed.', 400, 'INVALID_STRIPE_SIGNATURE')
  }

  await handleStripeEvent(event)
  return res.json({ received: true })
}

module.exports = {
  buildCheckoutSessionParams,
  createOrderCheckoutSession,
  getPaymentConfiguration,
  handleStripeEvent,
  handleStripeWebhook,
}
