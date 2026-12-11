const test = require('node:test')
const assert = require('node:assert/strict')

const databasePath = require.resolve('../src/config/database')
const previousDatabaseModule = require.cache[databasePath]
let listWhere
let detailWhere
let assignment
let writes = 0

const fakePrisma = {
  deliveryAssignment: {
    findMany: async (query) => {
      listWhere = query.where
      return []
    },
    count: async () => 0,
    findFirst: async (query) => {
      detailWhere = query.where
      return assignment
    },
  },
  $transaction: async (callback) => callback({
    deliveryAssignment: {
      findFirst: async (query) => {
        detailWhere = query.where
        return assignment
      },
      updateMany: async () => {
        writes += 1
        return { count: 1 }
      },
    },
  }),
}

require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}
const {
  getPartnerOrder,
  listPartnerOrders,
  updatePartnerOrderStatus,
} = require('../src/modules/delivery/delivery.controller')
const {
  assertPartnerTransition,
} = require('../src/modules/delivery/deliveryStatus')
if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]

function response() {
  return {
    json(payload) {
      this.payload = payload
      return this
    },
  }
}

test('partner order list always scopes results to the authenticated partner', async () => {
  const res = response()
  await listPartnerOrders({
    deliveryPartner: { id: 'partner-a' },
    query: {},
  }, res)

  assert.equal(listWhere.deliveryPartnerId, 'partner-a')
  assert.deepEqual(res.payload.data, [])
})

test('partner order details cannot return another partner’s assignment', async () => {
  assignment = null
  let thrown
  try {
    await getPartnerOrder({
      params: { id: 'order-a' },
      deliveryPartner: { id: 'partner-a' },
    }, response())
  } catch (error) {
    thrown = error
  }

  assert.deepEqual(detailWhere, { orderId: 'order-a', deliveryPartnerId: 'partner-a' })
  assert.equal(thrown.statusCode, 404)
})

test('delivery statuses must advance sequentially', () => {
  assert.throws(() => assertPartnerTransition('ASSIGNED', 'PICKED_UP'), {
    statusCode: 409,
  })
  assert.doesNotThrow(() => assertPartnerTransition('ASSIGNED', 'ACCEPTED'))
  assert.doesNotThrow(() => assertPartnerTransition('OUT_FOR_DELIVERY', 'DELIVERED'))
})

test('a delivery failure requires a reason before any database update', async () => {
  assignment = {
    id: 'assignment-a',
    orderId: 'order-a',
    deliveryPartnerId: 'partner-a',
    status: 'OUT_FOR_DELIVERY',
  }
  writes = 0
  let thrown
  try {
    await updatePartnerOrderStatus({
      params: { id: 'order-a' },
      body: { status: 'FAILED', reason: '   ' },
      deliveryPartner: { id: 'partner-a' },
    }, response())
  } catch (error) {
    thrown = error
  }

  assert.equal(thrown.statusCode, 400)
  assert.equal(writes, 0)
})
