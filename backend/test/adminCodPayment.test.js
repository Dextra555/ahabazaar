const test = require('node:test')
const assert = require('node:assert/strict')

const databasePath = require.resolve('../src/config/database')
const previousDatabaseModule = require.cache[databasePath]
const order = {
  id: 'order-cod',
  orderNumber: 'AB-COD-1',
  status: 'SHIPPED',
  paymentStatus: 'PENDING',
  currency: 'GBP',
  subtotal: '25.00',
  shippingTotal: '4.99',
  discountTotal: '0.00',
  taxTotal: '0.00',
  grandTotal: '29.99',
  trackingNumber: null,
  shippingRecipient: 'Customer',
  shippingPhone: null,
  shippingLine1: '1 Market Street',
  shippingLine2: null,
  shippingCity: 'London',
  shippingRegion: null,
  shippingPostalCode: 'SW1A 1AA',
  shippingCountryCode: 'GB',
  customerNote: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  statusHistory: [],
  items: [],
  payments: [{ provider: 'cash_on_delivery', status: 'PENDING' }],
}
const payment = {
  id: 'payment-cod',
  orderId: order.id,
  status: 'PENDING',
  order,
}
const transaction = {
  payment: {
    findUnique: async () => payment,
    updateMany: async ({ data }) => {
      payment.status = data.status
      return { count: 1 }
    },
  },
  order: {
    updateMany: async ({ data }) => {
      Object.assign(order, data)
      return { count: 1 }
    },
    findUnique: async () => order,
  },
}
const fakePrisma = { $transaction: (callback) => callback(transaction) }
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}
const { recordCashOnDeliveryPayment } = require('../src/modules/orders/adminOrder.controller')
const { createCustomerOrder } = require('../src/modules/orders/order.controller')
if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]

test('customer COD order creates an unpaid cash-on-delivery payment record', async () => {
  let createdOrderData
  transaction.$queryRaw = async () => []
  transaction.cart = {
    findUnique: async () => ({
      id: 'cart-1',
      items: [{
        quantity: 1,
        variant: {
          id: 'variant-1',
          name: 'Large pack',
          sku: 'SKU-1',
          price: '25.00',
          isActive: true,
          inventory: null,
          product: { name: 'Pantry product', status: 'ACTIVE' },
        },
      }],
    }),
  }
  transaction.cartItem = { deleteMany: async () => ({ count: 1 }) }
  transaction.order.create = async ({ data }) => {
    createdOrderData = data
    return {
      id: 'order-cod-created',
      ...data,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      items: [],
      payments: [{ ...data.payments.create }],
      statusHistory: [],
    }
  }
  const res = {
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.payload = payload
      return this
    },
  }

  await createCustomerOrder({
    customer: { id: 'customer-1', email: 'shopper@example.com' },
    body: {
      paymentMethod: 'cash_on_delivery',
      shippingAddress: {
        recipientName: 'Customer',
        line1: '1 Market Street',
        city: 'London',
        postalCode: 'SW1A 1AA',
        countryCode: 'GB',
      },
    },
  }, res)

  assert.equal(res.statusCode, 201)
  assert.equal(createdOrderData.status, 'PENDING')
  assert.equal(createdOrderData.paymentStatus, 'PENDING')
  assert.equal(createdOrderData.payments.create.provider, 'cash_on_delivery')
  assert.equal(createdOrderData.payments.create.amount, '29.99')
  assert.equal(res.payload.data.paymentMethod, 'cash_on_delivery')
})

test('admin can record cash received for a shipped COD order', async () => {
  const res = {
    json(payload) {
      this.payload = payload
      return this
    },
  }

  await recordCashOnDeliveryPayment({ params: { id: order.id } }, res)

  assert.equal(payment.status, 'CAPTURED')
  assert.equal(order.paymentStatus, 'CAPTURED')
  assert.equal(res.payload.data.paymentMethod, 'cash_on_delivery')
  assert.equal(res.payload.data.paymentStatus, 'CAPTURED')
})
