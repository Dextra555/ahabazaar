const test = require('node:test')
const assert = require('node:assert/strict')
const {
  calculateShippingTotal,
  releaseInventoryReservations,
} = require('../src/modules/orders/order.controller')
const { parseDateFilter } = require('../src/modules/orders/adminOrder.controller')

test('shipping is £4.99 below £50 and free at £50 or more', () => {
  assert.equal(calculateShippingTotal(0), 499)
  assert.equal(calculateShippingTotal(4999), 499)
  assert.equal(calculateShippingTotal(5000), 0)
  assert.equal(calculateShippingTotal(5001), 0)
})

test('admin date filters accept real calendar dates only', () => {
  assert.equal(parseDateFilter(undefined, 'dateFrom'), null)
  assert.equal(parseDateFilter('2026-12-07', 'dateTo').toISOString(), '2026-12-07T00:00:00.000Z')
  assert.throws(() => parseDateFilter('2026-02-30', 'dateFrom'), {
    code: 'INVALID_ORDER_UPDATE',
    statusCode: 400,
  })

  test('cancellation skips variants without inventory records', async () => {
    const updates = []
    await releaseInventoryReservations(
      {
        inventory: {
          findUnique: async () => null,
          updateMany: async (args) => {
            updates.push(args)
            return { count: 1 }
          },
        },
      },
      [{ variantId: 'without-inventory', quantity: 2 }],
    )
    assert.deepEqual(updates, [])
  })

  test('cancellation fails when an inventory reservation is missing', async () => {
    await assert.rejects(
      releaseInventoryReservations(
        {
          inventory: {
            findUnique: async () => ({ variantId: 'variant-1' }),
            updateMany: async () => ({ count: 0 }),
          },
        },
        [{ variantId: 'variant-1', quantity: 2 }],
      ),
      { code: 'INVALID_ORDER_REQUEST', statusCode: 409 },
    )
  })
  assert.throws(() => parseDateFilter('07-12-2026', 'dateTo'), {
    code: 'INVALID_ORDER_UPDATE',
    statusCode: 400,
  })
})
