const test = require('node:test')
const assert = require('node:assert/strict')

const databasePath = require.resolve('../src/config/database')
const controllerPath = require.resolve('../src/modules/newsletter/newsletter.controller')
const previousDatabaseModule = require.cache[databasePath]
const fakePrisma = { newsletterSubscription: {} }
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}
const { normalizeEmail, subscribeToNewsletter } = require(controllerPath)
if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]
delete require.cache[controllerPath]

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

test('newsletter email validation trims and normalizes case', () => {
  assert.equal(normalizeEmail('  Shopper@Example.COM '), 'shopper@example.com')
})

test('newsletter email validation rejects malformed and oversized values', () => {
  assert.throws(() => normalizeEmail('not-an-email'), {
    statusCode: 400,
    code: 'INVALID_NEWSLETTER_EMAIL',
  })
  assert.throws(() => normalizeEmail(`${'a'.repeat(185)}@test.com`), {
    statusCode: 400,
    code: 'INVALID_NEWSLETTER_EMAIL',
  })
})

test('newsletter subscription upserts the normalized email and returns success', async () => {
  let upsertArgs
  fakePrisma.newsletterSubscription.upsert = async (args) => {
    upsertArgs = args
  }
  const res = createResponse()

  await subscribeToNewsletter({ body: { email: ' Shopper@Example.COM ' } }, res)

  assert.deepEqual(upsertArgs, {
    where: { email: 'shopper@example.com' },
    create: { email: 'shopper@example.com' },
    update: {},
  })
  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.payload, { data: { subscribed: true } })
})

test('invalid newsletter input is rejected before database access', async () => {
  let upsertCalled = false
  fakePrisma.newsletterSubscription.upsert = async () => {
    upsertCalled = true
  }

  await assert.rejects(
    subscribeToNewsletter({ body: { email: null } }, createResponse()),
    { statusCode: 400, code: 'INVALID_NEWSLETTER_EMAIL' },
  )
  assert.equal(upsertCalled, false)
})
