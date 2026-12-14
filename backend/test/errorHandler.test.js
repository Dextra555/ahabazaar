const test = require('node:test')
const assert = require('node:assert/strict')
const errorHandler = require('../src/middleware/errorHandler')

test('500 errors retain safe diagnostic context without logging customer secrets', () => {
  const originalConsoleError = console.error
  const logged = []
  console.error = (...args) => logged.push(args.join(' '))

  const error = new Error(
    'Database failure for diagnostic@example.invalid password=test-password phone=+15551234567 firstName=TestName',
  )
  error.name = 'PrismaClientUnknownRequestError'
  error.code = 'ERR_PRISMA_UNKNOWN'
  error.stack = `${error.name}: ${error.message}\n    at register (D:\\repo\\customerAuth.controller.js:150:20)`

  const res = {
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

  try {
    errorHandler(error, {
      method: 'POST',
      baseUrl: '/api/auth',
      route: { path: '/register' },
      body: {
        email: 'diagnostic@example.invalid',
        password: 'test-password',
        phone: '+15551234567',
        firstName: 'TestName',
      },
    }, res, () => {})
  } finally {
    console.error = originalConsoleError
  }

  assert.equal(res.statusCode, 500)
  assert.deepEqual(res.payload, {
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  })

  const diagnostic = logged.join('\n')
  assert.match(diagnostic, /PrismaClientUnknownRequestError/)
  assert.match(diagnostic, /ERR_PRISMA_UNKNOWN/)
  assert.match(diagnostic, /Database failure/)
  assert.match(diagnostic, /customerAuth\.controller\.js:150:20/)
  assert.match(diagnostic, /\[REDACTED\]/)
  for (const sensitiveValue of [
    'diagnostic@example.invalid',
    'test-password',
    '+15551234567',
    'TestName',
  ]) {
    assert.equal(diagnostic.includes(sensitiveValue), false)
  }
})
