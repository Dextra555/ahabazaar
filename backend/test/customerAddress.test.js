const test = require('node:test')
const assert = require('node:assert/strict')
const { parseAddress } = require('../src/modules/customers/address.controller')

test('address input trims text, defaults country, and normalizes country code', () => {
  assert.deepEqual(
    parseAddress({
      recipientName: '  Asha Patel ',
      line1: '  10 High Street ',
      city: ' London ',
      postalCode: ' SW1A 1AA ',
      countryCode: 'gb',
    }),
    {
      label: null,
      recipientName: 'Asha Patel',
      phone: null,
      line1: '10 High Street',
      line2: null,
      city: 'London',
      region: null,
      postalCode: 'SW1A 1AA',
      countryCode: 'GB',
      isDefaultShipping: false,
    },
  )
  assert.equal(parseAddress({
    recipientName: 'Asha Patel',
    line1: '10 High Street',
    city: 'London',
    postalCode: 'SW1A 1AA',
  }).countryCode, 'GB')
})

test('address input rejects missing required fields and malformed country codes', () => {
  assert.throws(() => parseAddress({ line1: '10 High Street' }), {
    code: 'INVALID_ADDRESS',
    statusCode: 400,
  })
  assert.throws(() => parseAddress({
    recipientName: 'Asha Patel',
    line1: '10 High Street',
    city: 'London',
    postalCode: 'SW1A 1AA',
    countryCode: '',
  }), {
    code: 'INVALID_ADDRESS',
    statusCode: 400,
  })
})
