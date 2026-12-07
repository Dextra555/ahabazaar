const test = require('node:test')
const assert = require('node:assert/strict')
const { assertOrderStatusTransition } = require('../src/modules/orders/orderStatus')

test('pending orders can be confirmed or cancelled before payment capture', () => {
  assert.doesNotThrow(() =>
    assertOrderStatusTransition(
      { status: 'PENDING', paymentStatus: 'PENDING' },
      'CONFIRMED',
    ),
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
    { code: 'PAYMENT_PROVIDER_NOT_CONFIGURED', statusCode: 409 },
  )
})

test('refund status cannot be set without a payment provider', () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        { status: 'DELIVERED', paymentStatus: 'CAPTURED' },
        'REFUNDED',
      ),
    { code: 'PAYMENT_PROVIDER_NOT_CONFIGURED', statusCode: 409 },
  )
})

test('orders cannot be fulfilled before payment capture', () => {
  assert.throws(
    () =>
      assertOrderStatusTransition(
        { status: 'CONFIRMED', paymentStatus: 'PENDING' },
        'PROCESSING',
      ),
    { code: 'PAYMENT_NOT_CAPTURED', statusCode: 409 },
  )
})
