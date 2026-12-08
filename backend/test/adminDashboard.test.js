const test = require('node:test')
const assert = require('node:assert/strict')
const {
  createBuckets,
  parseSalesPeriod,
} = require('../src/modules/admin/dashboard.controller')

test('dashboard period defaults to monthly and accepts supported periods', () => {
  assert.equal(parseSalesPeriod(undefined), 'monthly')
  assert.equal(parseSalesPeriod('daily'), 'daily')
  assert.equal(parseSalesPeriod('weekly'), 'weekly')
  assert.equal(parseSalesPeriod('monthly'), 'monthly')
})

test('dashboard period rejects unsupported and non-string values', () => {
  assert.throws(() => parseSalesPeriod('yearly'), {
    code: 'INVALID_DASHBOARD_QUERY',
    statusCode: 400,
  })
  assert.throws(() => parseSalesPeriod(['daily']), {
    code: 'INVALID_DASHBOARD_QUERY',
    statusCode: 400,
  })
})

test('daily dashboard buckets cover seven UTC calendar days', () => {
  const buckets = createBuckets('daily', new Date('2025-03-08T23:30:00.000Z'))

  assert.equal(buckets.length, 7)
  assert.equal(buckets[0].key, '2025-03-02')
  assert.equal(buckets[6].key, '2025-03-08')
})

test('weekly dashboard buckets start on Monday and cover eight weeks', () => {
  const buckets = createBuckets('weekly', new Date('2025-03-09T12:00:00.000Z'))

  assert.equal(buckets.length, 8)
  assert.equal(buckets[0].key, '2025-01-13')
  assert.equal(buckets[7].key, '2025-03-03')
  assert.ok(buckets.every((bucket) => new Date(`${bucket.key}T00:00:00.000Z`).getUTCDay() === 1))
})

test('monthly dashboard buckets span the current month and preceding eleven months', () => {
  const buckets = createBuckets('monthly', new Date('2025-01-15T12:00:00.000Z'))

  assert.equal(buckets.length, 12)
  assert.equal(buckets[0].key, '2024-02-01')
  assert.equal(buckets[11].key, '2025-01-01')
})
