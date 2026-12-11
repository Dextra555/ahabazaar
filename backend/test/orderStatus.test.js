const test = require('node:test')
const assert = require('node:assert/strict')
const { assertOrderStatusTransition } = require('../src/modules/orders/orderStatus')
const { mapOrder } = require('../src/modules/orders/order.controller')

test('customer order mapping includes the admin-entered tracking number', () => {
  const order = mapOrder({
    id: 'order-1',
    orderNumber: 'AB-123',
    status: 'SHIPPED',
    paymentStatus: 'PENDING',
    currency: 'GBP',
    subtotal: '25.00',
    shippingTotal: '4.99',
    discountTotal: '0.00',
    taxTotal: '0.00',
    grandTotal: '29.99',
    trackingNumber: 'TRACK-123',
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
  })

  assert.equal(order.trackingNumber, 'TRACK-123')
  assert.equal(order.paymentMethod, 'cash_on_delivery')
})

test('pending orders can be cancelled but not confirmed before payment capture', () => {
  assert.throws(() =>
    assertOrderStatusTransition(
      { status: 'PENDING', paymentStatus: 'PENDING' },
      'CONFIRMED',
    ),
    { code: 'PAYMENT_REQUIRED', statusCode: 409 },
  )
  assert.doesNotThrow(() =>
    assertOrderStatusTransition(
      { status: 'PENDING', paymentStatus: 'PENDING' },
      'CANCELLED',
    ),
  )
})

test('captured orders cannot be cancelled without a payment provider', () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        { status: 'PROCESSING', paymentStatus: 'CAPTURED' },
        'CANCELLED',
      ),
    { code: 'REFUND_REQUIRED', statusCode: 409 },
  )
})

test('refund status cannot be set without a payment provider', () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        { status: 'DELIVERED', paymentStatus: 'CAPTURED' },
        'REFUNDED',
      ),
    { code: 'REFUND_PROCESSING_NOT_CONFIGURED', statusCode: 409 },
  )
})

test('confirmed orders cannot progress until payment is captured', () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        { status: 'CONFIRMED', paymentStatus: 'PENDING' },
        'PROCESSING',
      ),
    { code: 'PAYMENT_REQUIRED', statusCode: 409 },
  )
})

test('paid confirmed orders can progress', () => {
  assert.doesNotThrow(() =>
    assertOrderStatusTransition(
      { status: 'CONFIRMED', paymentStatus: 'CAPTURED' },
      'PROCESSING',
    ),
  )
})

test('cash-on-delivery orders can be fulfilled while payment remains pending', () => {
  assert.doesNotThrow(() =>
    assertOrderStatusTransition(
      {
        status: 'PENDING',
        paymentStatus: 'PENDING',
        paymentMethod: 'cash_on_delivery',
      },
      'CONFIRMED',
    ),
  )
  assert.doesNotThrow(() =>
    assertOrderStatusTransition(
      {
        status: 'SHIPPED',
        paymentStatus: 'PENDING',
        paymentMethod: 'cash_on_delivery',
      },
      'DELIVERED',
    ),
  )
})
