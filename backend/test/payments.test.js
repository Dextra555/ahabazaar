const test = require('node:test')
const assert = require('node:assert/strict')

const databasePath = require.resolve('../src/config/database')
const paymentControllerPath = require.resolve('../src/modules/payments/payment.controller')
const orderControllerPath = require.resolve('../src/modules/orders/order.controller')
const previousDatabaseModule = require.cache[databasePath]
const fakePrisma = { payment: {} }
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}
const {
  buildCheckoutSessionParams,
  createOrderCheckoutSession,
  getPaymentConfiguration,
  handleStripeEvent,
} = require(paymentControllerPath)
if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]
delete require.cache[paymentControllerPath]
delete require.cache[orderControllerPath]

function createOrder(overrides = {}) {
  return {
    id: 'order-1',
    userId: 'customer-1',
    customerEmail: 'shopper@example.com',
    status: 'PENDING',
    paymentStatus: 'PENDING',
    currency: 'GBP',
    subtotal: '25.00',
    shippingTotal: '4.99',
    discountTotal: '0.00',
    taxTotal: '0.00',
    grandTotal: '29.99',
    items: [
      {
        productName: 'Pantry product',
        variantName: 'Large pack',
        unitPrice: '25.00',
        quantity: 1,
      },
    ],
    ...overrides,
  }
}

test('Stripe checkout uses server totals, item details, and configured return paths', () => {
  const params = buildCheckoutSessionParams(createOrder(), 'http://localhost:5173')

  assert.equal(params.mode, 'payment')
  assert.deepEqual(params.payment_method_types, ['card'])
  assert.equal(params.line_items[0].price_data.product_data.name, 'Pantry product — Large pack')
  assert.equal(params.line_items[0].price_data.unit_amount, 2500)
  assert.equal(params.line_items[1].price_data.product_data.name, 'Delivery')
  assert.equal(params.line_items[1].price_data.unit_amount, 499)
  assert.equal(params.success_url, 'http://localhost:5173/account/orders/order-1?payment=success')
  assert.equal(params.cancel_url, 'http://localhost:5173/account/orders/order-1?payment=cancelled')
  assert.equal(params.metadata.orderId, 'order-1')
})

test('Stripe checkout refuses totals that differ from persisted order totals', () => {
  assert.throws(
    () => buildCheckoutSessionParams(createOrder({ grandTotal: '30.00' }), 'http://localhost:5173'),
    { statusCode: 409, code: 'ORDER_TOTAL_MISMATCH' },
  )
})

test('payment configuration reports unavailable when either Stripe test key is missing', async () => {
  const originalSecretKey = process.env.STRIPE_SECRET_KEY
  const originalWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  delete process.env.STRIPE_SECRET_KEY
  delete process.env.STRIPE_WEBHOOK_SECRET
  const res = {
    json(payload) {
      this.payload = payload
      return this
    },
  }

  try {
    await getPaymentConfiguration({}, res)
    assert.deepEqual(res.payload, {
      data: {
        provider: 'stripe',
        mode: 'test',
        stripeCheckoutEnabled: false,
      },
    })
  } finally {
    if (originalSecretKey === undefined) delete process.env.STRIPE_SECRET_KEY
    else process.env.STRIPE_SECRET_KEY = originalSecretKey
    if (originalWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET
    else process.env.STRIPE_WEBHOOK_SECRET = originalWebhookSecret
  }
})

test('Stripe checkout refuses discounts until they are supported by the session calculation', () => {
  assert.throws(
    () => buildCheckoutSessionParams(createOrder({ discountTotal: '5.00' }), 'http://localhost:5173'),
    { statusCode: 409, code: 'UNSUPPORTED_ORDER_TOTAL' },
  )
})

test('Stripe checkout fails clearly before reading or creating an order when test keys are missing', async () => {
  const originalSecretKey = process.env.STRIPE_SECRET_KEY
  const originalWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  delete process.env.STRIPE_SECRET_KEY
  delete process.env.STRIPE_WEBHOOK_SECRET
  fakePrisma.order = {
    findFirst: async () => {
      throw new Error('The database should not be queried when Stripe is unavailable.')
    },
  }

  try {
    await assert.rejects(
      createOrderCheckoutSession(
        { params: { id: 'order-1' }, customer: { id: 'customer-1' } },
        {},
      ),
      { statusCode: 503, code: 'STRIPE_NOT_CONFIGURED' },
    )
  } finally {
    if (originalSecretKey === undefined) delete process.env.STRIPE_SECRET_KEY
    else process.env.STRIPE_SECRET_KEY = originalSecretKey
    if (originalWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET
    else process.env.STRIPE_WEBHOOK_SECRET = originalWebhookSecret
  }
})

test('verified Stripe completion marks the payment captured and confirms the order once', async () => {
  const payment = {
    id: 'payment-1',
    orderId: 'order-1',
    status: 'PENDING',
    order: {
      id: 'order-1',
      status: 'PENDING',
      paymentStatus: 'PENDING',
      currency: 'GBP',
      grandTotal: '29.99',
    },
  }
  const changes = []
  let historyCount = 0
  fakePrisma.$transaction = (callback) => callback({
    payment: {
      findUnique: async () => payment,
      updateMany: async ({ data }) => {
        if (payment.status !== 'PENDING') return { count: 0 }
        Object.assign(payment, data)
        changes.push({ model: 'payment', data })
        return { count: 1 }
      },
    },
    order: {
      updateMany: async ({ data }) => {
        if (payment.order.status !== 'PENDING') return { count: 0 }
        Object.assign(payment.order, data)
        changes.push({ model: 'order', data })
        return { count: 1 }
      },
    },
    orderStatusHistory: {
      create: async () => { historyCount += 1 },
    },
  })
  const event = {
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_test_123',
        payment_status: 'paid',
        client_reference_id: 'order-1',
        currency: 'gbp',
        amount_total: 2999,
        metadata: { orderId: 'order-1' },
      },
    },
  }

  await handleStripeEvent(event)
  await handleStripeEvent(event)

  assert.equal(payment.status, 'CAPTURED')
  assert.equal(payment.order.paymentStatus, 'CAPTURED')
  assert.equal(payment.order.status, 'CONFIRMED')
  assert.equal(historyCount, 1)
  assert.equal(changes.length, 2)
})

test('expired Stripe checkout releases inventory and restores order items to the customer basket', async () => {
  const payment = { id: 'payment-expired', orderId: 'order-expired', status: 'PENDING' }
  const order = {
    id: 'order-expired',
    userId: 'customer-1',
    status: 'PENDING',
    paymentStatus: 'PENDING',
    items: [{ variantId: 'variant-1', quantity: 2 }],
  }
  const changes = []
  fakePrisma.payment.findUnique = async ({ where }) => (
    where.providerReference ? payment : payment
  )
  fakePrisma.$transaction = (callback) => callback({
    payment: {
      findUnique: async () => ({ ...payment, order }),
      updateMany: async ({ data }) => {
        Object.assign(payment, data)
        changes.push({ model: 'payment', data })
        return { count: 1 }
      },
    },
    order: {
      updateMany: async ({ data }) => {
        Object.assign(order, data)
        changes.push({ model: 'order', data })
        return { count: 1 }
      },
    },
    inventory: {
      findUnique: async () => ({ variantId: 'variant-1' }),
      updateMany: async ({ data }) => {
        changes.push({ model: 'inventory', data })
        return { count: 1 }
      },
    },
    cart: {
      upsert: async () => ({ id: 'cart-1' }),
    },
    cartItem: {
      upsert: async (args) => {
        changes.push({ model: 'cartItem', args })
        return args.create
      },
    },
    orderStatusHistory: {
      create: async ({ data }) => {
        changes.push({ model: 'history', data })
      },
    },
  })

  await handleStripeEvent({
    type: 'checkout.session.expired',
    data: { object: { id: 'cs_test_expired' } },
  })

  assert.equal(order.status, 'CANCELLED')
  assert.equal(payment.status, 'FAILED')
  assert.equal(changes.find((change) => change.model === 'inventory').data.reservedQuantity.decrement, 2)
  assert.equal(changes.find((change) => change.model === 'cartItem').args.create.quantity, 2)
})
