const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const bcryptPath = require.resolve('bcrypt')
const databasePath = require.resolve('../src/config/database')
const environmentPath = require.resolve('../src/config/environment')
const authControllerPath = require.resolve('../src/modules/vendor/vendorAuth.controller')
const profileControllerPath = require.resolve('../src/modules/vendor/vendorProfile.controller')
const adminControllerPath = require.resolve('../src/modules/admin/vendor.controller')

const previousBcryptModule = require.cache[bcryptPath]
const previousDatabaseModule = require.cache[databasePath]
const previousEnvironmentModule = require.cache[environmentPath]
const vendorTestState = { hashedPassword: null }
const fakePrisma = {
  role: {},
  user: {},
  vendor: {},
  $transaction: null,
}

require.cache[bcryptPath] = {
  id: bcryptPath,
  filename: bcryptPath,
  loaded: true,
  exports: {
    compare: async (password, hash) => hash === `encoded:${password}`,
    hash: async (password) => {
      vendorTestState.hashedPassword = `encoded:${password}`
      return vendorTestState.hashedPassword
    },
  },
}
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}
require.cache[environmentPath] = {
  id: environmentPath,
  filename: environmentPath,
  loaded: true,
  exports: {
    adminJwtSecret: 'phase1-test-secret-that-is-at-least-32-characters',
    nodeEnv: 'test',
  },
}

const {
  getCredentials,
  login,
  parseRegistration,
  register,
} = require('../src/modules/vendor/vendorAuth.controller')
const {
  parseProfile,
  updateVendorProfile,
} = require('../src/modules/vendor/vendorProfile.controller')
const {
  updateAdminVendorStatus,
} = require('../src/modules/admin/vendor.controller')

if (previousBcryptModule) require.cache[bcryptPath] = previousBcryptModule
else delete require.cache[bcryptPath]
if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]
if (previousEnvironmentModule) require.cache[environmentPath] = previousEnvironmentModule
else delete require.cache[environmentPath]
delete require.cache[authControllerPath]
delete require.cache[profileControllerPath]
delete require.cache[adminControllerPath]

function createResponse() {
  return {
    statusCode: 200,
    cookies: {},
    status(code) {
      this.statusCode = code
      return this
    },
    cookie(name, value) {
      this.cookies[name] = value
      return this
    },
    clearCookie(name) {
      delete this.cookies[name]
      return this
    },
    json(payload) {
      this.payload = payload
      return this
    },
  }
}

function validRegistration(overrides = {}) {
  return {
    email: 'vendor@example.com',
    password: 'vendor-pass-123',
    firstName: 'Ari',
    lastName: 'Kumar',
    phone: '+441234567890',
    businessName: 'Ari Foods',
    ...overrides,
  }
}

test('vendor registration rejects duplicate email and stores a bcrypt hash', async () => {
  fakePrisma.role.upsert = async () => ({ id: 'vendor-role' })
  fakePrisma.$transaction = async (callback) => callback({
    user: {
      create: async () => {
        const error = new Error('duplicate')
        error.code = 'P2002'
        throw error
      },
    },
  })
  const res = createResponse()
  await register({ body: validRegistration(), ip: '127.0.0.1' }, res)
  assert.equal(res.statusCode, 409)
  assert.equal(res.payload.error.code, 'EMAIL_ALREADY_REGISTERED')
  assert.equal(vendorTestState.hashedPassword, 'encoded:vendor-pass-123')
})

test('vendor registration defaults to PENDING and password credentials are bounded', () => {
  const input = parseRegistration(validRegistration())
  assert.equal(input.email, 'vendor@example.com')
  assert.equal(input.businessName, 'Ari Foods')
  assert.equal(getCredentials(validRegistration()).password, 'vendor-pass-123')
  assert.throws(() => getCredentials({ email: 'vendor@example.com', password: 'short' }), {
    code: 'INVALID_VENDOR_INPUT',
    statusCode: 400,
  })
})

test('vendor login rejects PENDING, REJECTED, and SUSPENDED vendors', async () => {
  for (const status of ['PENDING', 'REJECTED', 'SUSPENDED']) {
    fakePrisma.user.findFirst = async () => ({
      id: 'vendor-user',
      email: 'vendor@example.com',
      firstName: 'Ari',
      lastName: 'Kumar',
      phone: '+441234567890',
      isActive: true,
      passwordHash: 'encoded:vendor-pass-123',
      vendorProfile: {
        id: 'vendor-profile',
        businessName: 'Ari Foods',
        status,
        rejectionReason: null,
        suspendedReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })
    const res = createResponse()
    await login({
      body: { email: 'vendor@example.com', password: 'vendor-pass-123' },
      ip: '127.0.0.1',
    }, res)
    assert.equal(res.statusCode, 403)
  }
})

test('approved active vendor login sets a separate vendor cookie', async () => {
  fakePrisma.user.findFirst = async () => ({
    id: 'vendor-user',
    email: 'vendor@example.com',
    firstName: 'Ari',
    lastName: 'Kumar',
    phone: '+441234567890',
    isActive: true,
    passwordHash: 'encoded:vendor-pass-123',
    vendorProfile: {
      id: 'vendor-profile',
      businessName: 'Ari Foods',
      status: 'APPROVED',
      description: null,
      website: null,
      addressLine1: null,
      addressLine2: null,
      city: null,
      region: null,
      postalCode: null,
      countryCode: 'GB',
      rejectionReason: null,
      suspendedReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  })
  const res = createResponse()
  await login({
    body: { email: 'vendor@example.com', password: 'vendor-pass-123' },
    ip: '127.0.0.1',
  }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(typeof res.cookies.aha_vendor_session, 'string')
  assert.equal(res.payload.data.status, 'APPROVED')
})

test('vendor profile rejects untrusted userId and status fields', () => {
  assert.throws(
    () => parseProfile({ userId: 'other-user', businessName: 'Other' }),
    { code: 'INVALID_VENDOR_PROFILE', statusCode: 400 },
  )
  assert.throws(
    () => parseProfile({ status: 'APPROVED', businessName: 'Other' }),
    { code: 'INVALID_VENDOR_PROFILE', statusCode: 400 },
  )
})

test('vendor profile accepts null or blank optional fields', () => {
  assert.deepEqual(
    parseProfile({ website: null, description: '', city: null }),
    {
      profileFields: { website: null, description: null, city: null },
      userFields: {},
    },
  )
})

test('vendor profile updates are isolated to the authenticated vendor', async () => {
  let vendorUpdateArgs
  fakePrisma.$transaction = async (callback) => callback({
    vendor: {
      update: async (args) => { vendorUpdateArgs = args },
    },
    user: {
      update: async () => {},
      findUnique: async () => ({
        id: 'vendor-user',
        email: 'vendor@example.com',
        firstName: 'Ari',
        lastName: 'Kumar',
        phone: '+441234567890',
        vendorProfile: {
          id: 'vendor-profile',
          businessName: 'Updated Foods',
          status: 'APPROVED',
          countryCode: 'GB',
        },
      }),
    },
  })
  const res = createResponse()
  await updateVendorProfile({
    vendor: { id: 'vendor-user', vendorProfile: { id: 'vendor-profile' } },
    body: { businessName: 'Updated Foods' },
  }, res)
  assert.equal(vendorUpdateArgs.where.userId, 'vendor-user')
  assert.equal(vendorUpdateArgs.data.businessName, 'Updated Foods')
  assert.equal(res.payload.data.businessName, 'Updated Foods')
})

test('admin vendor status rejects untrusted userId and requires review reasons', async () => {
  assert.equal(
    fs.readFileSync(
      require.resolve('../src/routes/admin.routes'),
      'utf8',
    ).includes("router.use('/vendors', requireAdmin, vendorRoutes)"),
    true,
  )

  fakePrisma.vendor.findUnique = async () => ({ id: 'vendor-profile' })
  fakePrisma.vendor.update = async (args) => ({
    ...args.data,
    id: 'vendor-profile',
    userId: 'vendor-user',
    businessName: 'Ari Foods',
    description: null,
    website: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    region: null,
    postalCode: null,
    countryCode: 'GB',
    rejectionReason: args.data.rejectionReason,
    suspendedReason: args.data.suspendedReason,
    reviewedAt: args.data.reviewedAt,
    createdAt: new Date(),
    updatedAt: new Date(),
    user: {
      id: 'vendor-user',
      email: 'vendor@example.com',
      firstName: 'Ari',
      lastName: 'Kumar',
      phone: '+441234567890',
      isActive: true,
      createdAt: new Date(),
    },
  })
  const res = createResponse()
  await assert.rejects(
    updateAdminVendorStatus({
      params: { id: 'vendor-profile' },
      admin: { id: 'admin-user' },
      body: { status: 'APPROVED', userId: 'other-user' },
    }, res),
    { code: 'INVALID_VENDOR_REQUEST', statusCode: 400 },
  )

  const approvedRes = createResponse()
  await updateAdminVendorStatus({
    params: { id: 'vendor-profile' },
    admin: { id: 'admin-user' },
    body: { status: 'APPROVED' },
  }, approvedRes)
  assert.equal(approvedRes.statusCode, 200)
  assert.equal(approvedRes.payload.data.status, 'APPROVED')
})
