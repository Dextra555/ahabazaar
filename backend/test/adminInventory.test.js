const test = require('node:test')
const assert = require('node:assert/strict')
const {
  parseInventoryStatus,
  parseStockUpdate,
} = require('../src/modules/admin/inventory.controller')
const { once } = require('node:events')
const express = require('express')

function createAdminRouter() {
  const adminGuardPath = require.resolve('../src/middleware/requireAdmin')
  const inventoryControllerPath = require.resolve('../src/modules/admin/inventory.controller')
  const previousAdminGuard = require.cache[adminGuardPath]
  const previousInventoryController = require.cache[inventoryControllerPath]

  require.cache[adminGuardPath] = {
    exports: (_req, _res, next) => next(),
  }
  require.cache[inventoryControllerPath] = {
    exports: {
      getInventorySummary: async () => ({
        totalVariants: 0,
        lowStockVariants: 0,
        outOfStockVariants: 0,
      }),
      listAdminInventory: (_req, res) =>
        res.json({
          data: [],
          pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
          summary: { totalVariants: 0, lowStockVariants: 0, outOfStockVariants: 0 },
        }),
      listAdminInventoryHistory: (_req, res) =>
        res.json({ data: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
      updateAdminInventory: (req, res) =>
        res.json({ data: { variantId: req.params.variantId } }),
    },
  }

  try {
    return require('../src/routes/admin.routes')
  } finally {
    if (previousAdminGuard) require.cache[adminGuardPath] = previousAdminGuard
    else delete require.cache[adminGuardPath]
    if (previousInventoryController) {
      require.cache[inventoryControllerPath] = previousInventoryController
    } else {
      delete require.cache[inventoryControllerPath]
    }
  }
}

test('inventory update accepts whole stock quantities and optional thresholds', () => {
  assert.deepEqual(
    parseStockUpdate({
      stockOnHand: 12,
      lowStockThreshold: 3,
      reason: 'Physical stock count',
    }),
    {
      stockOnHand: 12,
      lowStockThreshold: 3,
      reason: 'Physical stock count',
    },
  )
})

test('inventory update rejects missing, fractional, and negative quantities', () => {
  for (const body of [{}, { stockOnHand: 1.5 }, { stockOnHand: -1 }]) {
    assert.throws(() => parseStockUpdate(body), /stockOnHand must be a whole number/)
  }
})

test('inventory update rejects invalid low-stock thresholds', () => {
  assert.throws(
    () =>
      parseStockUpdate({
        stockOnHand: 10,
        lowStockThreshold: -1,
        reason: 'Physical stock count',
      }),
    /lowStockThreshold must be a whole number/,
  )
})

test('inventory update requires a bounded adjustment reason', () => {
  for (const reason of ['', 'ok', 'x'.repeat(256)]) {
    assert.throws(
      () => parseStockUpdate({ stockOnHand: 10, reason }),
      /reason must contain between 3 and 255 characters/,
    )
  }
})

test('inventory status filter accepts the supported stock states', () => {
  assert.equal(parseInventoryStatus(undefined), 'all')
  assert.equal(parseInventoryStatus('all'), 'all')
  assert.equal(parseInventoryStatus('low_stock'), 'low_stock')
  assert.equal(parseInventoryStatus('out_of_stock'), 'out_of_stock')
  assert.throws(() => parseInventoryStatus('reserved'), /status must be all/)
})

test('admin inventory list and adjustment endpoints are mounted', async (t) => {
  const app = express()
  app.use('/api/admin', createAdminRouter())
  app.use((_req, res) => res.status(404).end())

  const server = app.listen(0)
  await once(server, 'listening')
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  }))

  const baseUrl = `http://127.0.0.1:${server.address().port}/api/admin/inventory`
  const listResponse = await fetch(`${baseUrl}?page=1&limit=50`)
  const historyResponse = await fetch(`${baseUrl}/history?page=1&limit=50`)
  const updateResponse = await fetch(`${baseUrl}/variant-123`, { method: 'PATCH' })

  assert.equal(listResponse.status, 200)
  assert.deepEqual(await listResponse.json(), {
    data: [],
    pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
    summary: { totalVariants: 0, lowStockVariants: 0, outOfStockVariants: 0 },
  })
  assert.equal(historyResponse.status, 200)
  assert.deepEqual(await historyResponse.json(), {
    data: [],
    pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
  })
  assert.equal(updateResponse.status, 200)
  assert.deepEqual(await updateResponse.json(), {
    data: { variantId: 'variant-123' },
  })
})
