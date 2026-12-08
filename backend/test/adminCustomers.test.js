const test = require('node:test')
const assert = require('node:assert/strict')
const { parseCustomerQuery } = require('../src/modules/admin/customer.controller')

test('customer query defaults to the first paginated page', () => {
  assert.deepEqual(parseCustomerQuery({}), {
    page: 1,
    limit: 50,
    search: undefined,
    status: undefined,
  })
})

test('customer query trims search and accepts active status filters', () => {
  assert.deepEqual(
    parseCustomerQuery({ page: '2', limit: '20', search: '  jane  ', status: 'active' }),
    { page: 2, limit: 20, search: 'jane', status: 'active' },
  )
})

test('customer query rejects unsupported status filters', () => {
  assert.throws(
    () => parseCustomerQuery({ status: 'deleted' }),
    /status must be active or blocked/,
  )
})
