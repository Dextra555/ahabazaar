const test = require('node:test')
const assert = require('node:assert/strict')

const databasePath = require.resolve('../src/config/database')
const addressControllerPath = require.resolve('../src/modules/customers/address.controller')
const previousDatabaseModule = require.cache[databasePath]
const fakePrisma = {}
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}
const {
  deleteCustomerAddress,
  updateCustomerAddress,
} = require('../src/modules/customers/address.controller')
if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]
delete require.cache[addressControllerPath]

function createResponse() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.payload = payload
      return this
    },
  }
}

test('updating a default address clears the customer’s previous default', async () => {
  let updateManyArgs
  let updateArgs
  fakePrisma.$transaction = (callback) => callback({
    $queryRaw: async () => [],
    address: {
      findFirst: async ({ where }) => {
        assert.deepEqual(where, { id: 'address-1', userId: 'customer-1' })
        return { id: 'address-1' }
      },
      updateMany: async (args) => { updateManyArgs = args },
      update: async (args) => {
        updateArgs = args
        return { id: args.where.id, ...args.data }
      },
    },
  })
  const res = createResponse()

  await updateCustomerAddress(
    {
      params: { id: 'address-1' },
      customer: { id: 'customer-1' },
      body: {
        recipientName: 'Customer',
        line1: '1 Market Street',
        city: 'London',
        postalCode: 'SW1A 1AA',
        isDefaultShipping: true,
      },
    },
    res,
  )

  assert.equal(updateManyArgs.where.userId, 'customer-1')
  assert.equal(updateManyArgs.where.id.not, 'address-1')
  assert.deepEqual(updateArgs.where, { id: 'address-1' })
  assert.equal(updateArgs.data.isDefaultShipping, true)
  assert.equal(res.payload.data.id, 'address-1')
})

test('deleting an address owned by another customer returns not found', async () => {
  let deleteCalled = false
  fakePrisma.$transaction = (callback) => callback({
    $queryRaw: async () => [],
    address: {
      findFirst: async ({ where }) => {
        assert.deepEqual(where, { id: 'address-2', userId: 'customer-1' })
        return null
      },
      delete: async () => { deleteCalled = true },
    },
  })

  await assert.rejects(
    deleteCustomerAddress(
      { params: { id: 'address-2' }, customer: { id: 'customer-1' } },
      createResponse(),
    ),
    { statusCode: 404, code: 'ADDRESS_NOT_FOUND' },
  )
  assert.equal(deleteCalled, false)
})
