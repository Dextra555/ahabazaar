const test = require('node:test')
const assert = require('node:assert/strict')
const bcryptPath = require.resolve('bcrypt')
const databasePath = require.resolve('../src/config/database')
const authControllerPath = require.resolve('../src/modules/auth/customerAuth.controller')
const previousBcryptModule = require.cache[bcryptPath]
const previousDatabaseModule = require.cache[databasePath]
const fakePrisma = { user: {} }
require.cache[bcryptPath] = {
  id: bcryptPath,
  filename: bcryptPath,
  loaded: true,
  exports: {
    compare: async (password, hash) => hash === `encoded:${password}`,
    hash: async (password) => `encoded:${password}`,
  },
}
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}
const {
  changePassword,
  getPasswordChangeFields,
} = require('../src/modules/auth/customerAuth.controller')
if (previousBcryptModule) require.cache[bcryptPath] = previousBcryptModule
else delete require.cache[bcryptPath]
if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]
delete require.cache[authControllerPath]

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

test('password change accepts bounded current and new passwords', () => {
  assert.deepEqual(
    getPasswordChangeFields({
      currentPassword: 'old-password',
      newPassword: 'new-password',
    }),
    {
      currentPassword: 'old-password',
      newPassword: 'new-password',
    },
  )
})

test('password change rejects malformed, short, long, and unchanged passwords', () => {
  const invalidInputs = [
    null,
    [],
    { currentPassword: 'short', newPassword: 'new-password' },
    { currentPassword: 'old-password', newPassword: 'short' },
    { currentPassword: 'x'.repeat(201), newPassword: 'new-password' },
    { currentPassword: 'old-password', newPassword: 'x'.repeat(201) },
    { currentPassword: 'same-password', newPassword: 'same-password' },
  ]

  for (const input of invalidInputs) {
    assert.throws(() => getPasswordChangeFields(input), {
      code: 'INVALID_CUSTOMER_INPUT',
      statusCode: 400,
    })
  }
})

test('password change rejects an incorrect current password', async () => {
  fakePrisma.user.findUnique = async () => ({ passwordHash: 'encoded:actual-password' })
  const res = createResponse()

  await changePassword(
    {
      customer: { id: 'customer-1' },
      body: { currentPassword: 'wrong-password', newPassword: 'new-password' },
    },
    res,
  )

  assert.equal(res.statusCode, 401)
  assert.equal(res.payload.error.code, 'CURRENT_PASSWORD_INVALID')
})

test('password change stores a hash and never stores the submitted password', async () => {
  let updateArgs
  fakePrisma.user.findUnique = async () => ({ passwordHash: 'encoded:old-password' })
  fakePrisma.user.update = async (args) => { updateArgs = args }
  const res = createResponse()

  await changePassword(
    {
      customer: { id: 'customer-1' },
      body: { currentPassword: 'old-password', newPassword: 'new-password' },
    },
    res,
  )

  assert.deepEqual(updateArgs, {
    where: { id: 'customer-1' },
    data: { passwordHash: 'encoded:new-password' },
  })
  assert.deepEqual(res.payload, { data: { passwordChanged: true } })
})
