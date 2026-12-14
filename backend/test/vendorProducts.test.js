const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const databasePath = require.resolve('../src/config/database')
const previousDatabaseModule = require.cache[databasePath]
const fakePrisma = {}

require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { prisma: fakePrisma },
}

const vendorControllerPath = require.resolve('../src/modules/vendor/vendorProduct.controller')
const adminControllerPath = require.resolve('../src/modules/admin/vendorProduct.controller')
const {
  createVendorProduct,
  submitVendorProduct,
  updateVendorProduct,
} = require('../src/modules/vendor/vendorProduct.controller')
const {
  parseReviewBody,
  reviewVendorProduct,
} = require('../src/modules/admin/vendorProduct.controller')
const { parseVendorProductBody } = require('../src/utils/vendorProductValidation')
const { isPublicProduct, publicProductWhere } = require('../src/utils/productVisibility')

if (previousDatabaseModule) require.cache[databasePath] = previousDatabaseModule
else delete require.cache[databasePath]
delete require.cache[vendorControllerPath]
delete require.cache[adminControllerPath]

function response() {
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

function productRecord(overrides = {}) {
  return {
    id: 'vendor-product',
    vendorId: 'vendor-one',
    name: 'Tea',
    slug: 'tea',
    description: 'Tea product',
    brand: 'Ari Foods',
    status: 'DRAFT',
    vendorApprovalStatus: 'DRAFT',
    vendorApprovalNote: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    images: [],
    categories: [],
    variants: [{
      id: 'variant-one',
      name: 'Box',
      sku: 'TEA-BOX',
      price: 10,
      compareAtPrice: null,
      weightGrams: null,
      isActive: true,
      inventory: null,
    }],
    ...overrides,
  }
}

function productBody(overrides = {}) {
  return {
    name: 'Tea',
    slug: 'tea',
    variants: [{ name: 'Box', sku: 'TEA-BOX', price: 10 }],
    ...overrides,
  }
}

test('vendor product input rejects ownership and moderation fields', () => {
  for (const key of [
    'vendorId',
    'status',
    'isFeatured',
    'vendorApprovalStatus',
    'vendorApprovalNote',
    'vendorReviewedByUserId',
    'vendorReviewedAt',
  ]) {
    assert.throws(
      () => parseVendorProductBody(productBody({ [key]: 'spoofed' }), {
        vendorId: 'vendor-one',
      }),
      { code: 'INVALID_CATALOG_INPUT', statusCode: 400 },
      `${key} must remain server-controlled`,
    )
  }
})

test('vendor product image URLs cannot point at another vendor upload directory', () => {
  assert.throws(
    () => parseVendorProductBody(productBody({
      imageUrls: ['/api/uploads/vendors/vendor-two/123e4567-e89b-12d3-a456-426614174000.jpg'],
    }), { vendorId: 'vendor-one' }),
    { code: 'INVALID_CATALOG_INPUT', statusCode: 400 },
  )
  assert.throws(
    () => parseVendorProductBody(productBody({
      imageUrls: ['/api/uploads/vendors/vendor-one/../vendor-two/123e4567-e89b-12d3-a456-426614174000.jpg'],
    }), { vendorId: 'vendor-one' }),
    { code: 'INVALID_CATALOG_INPUT', statusCode: 400 },
  )
  assert.deepEqual(
    parseVendorProductBody(productBody({
      imageUrls: ['/api/uploads/vendors/vendor-one/123e4567-e89b-12d3-a456-426614174000.jpg'],
    }), { vendorId: 'vendor-one' }).imageUrls,
    ['/api/uploads/vendors/vendor-one/123e4567-e89b-12d3-a456-426614174000.jpg'],
  )
})

test('vendor create derives ownership and starts both product states as DRAFT', async () => {
  let createdData
  let createdVariant
  fakePrisma.$transaction = (callback) => callback(fakePrisma)
  fakePrisma.category = { findMany: async () => [] }
  fakePrisma.productCategory = { createMany: async () => {} }
  fakePrisma.productImage = { deleteMany: async () => {}, createMany: async () => {} }
  fakePrisma.productVariant = { create: async (args) => { createdVariant = args } }
  fakePrisma.product = {
    create: async ({ data }) => {
      createdData = data
      return { id: 'vendor-product' }
    },
    findFirst: async () => productRecord(),
  }

  const res = response()
  await createVendorProduct({
    vendorProfile: { id: 'vendor-one' },
    body: productBody(),
  }, res)

  assert.equal(createdData.vendorId, 'vendor-one')
  assert.equal(createdData.status, 'DRAFT')
  assert.equal(createdData.vendorApprovalStatus, 'DRAFT')
  assert.equal(createdData.isFeatured, false)
  assert.equal(createdVariant.data.productId, 'vendor-product')
  assert.equal(res.statusCode, 201)
})

test('vendor update scopes by session owner and sends approved listings back to PENDING', async () => {
  let updateArgs
  let findCount = 0
  fakePrisma.$transaction = (callback) => callback(fakePrisma)
  fakePrisma.product = {
    findFirst: async (args) => {
      findCount += 1
      if (findCount === 1) {
        assert.deepEqual(args.where, { id: 'vendor-product', vendorId: 'vendor-one' })
        return {
          id: 'vendor-product',
          status: 'ACTIVE',
          vendorApprovalStatus: 'APPROVED',
        }
      }
      return productRecord({
        status: 'ACTIVE',
        vendorApprovalStatus: 'PENDING',
        name: 'Updated tea',
      })
    },
    updateMany: async (args) => {
      updateArgs = args
      return { count: 1 }
    },
  }
  const res = response()
  await updateVendorProduct({
    params: { id: 'vendor-product' },
    vendorProfile: { id: 'vendor-one' },
    body: { name: 'Updated tea' },
  }, res)

  assert.equal(updateArgs.where.vendorId, 'vendor-one')
  assert.equal(updateArgs.data.vendorApprovalStatus, 'PENDING')
  assert.equal(updateArgs.data.vendorReviewedByUserId, null)
  assert.equal(res.payload.data.approvalStatus, 'PENDING')
})

test('vendor cannot edit a product not owned by the authenticated vendor', async () => {
  fakePrisma.$transaction = (callback) => callback(fakePrisma)
  fakePrisma.product = {
    findFirst: async () => null,
    updateMany: async () => {
      assert.fail('No update should happen for a foreign product.')
    },
  }
  await assert.rejects(
    updateVendorProduct({
      params: { id: 'other-vendor-product' },
      vendorProfile: { id: 'vendor-one' },
      body: { name: 'Hijacked' },
    }, response()),
    { code: 'PRODUCT_NOT_FOUND', statusCode: 404 },
  )
})

test('vendor submission transitions only owned drafts to PENDING', async () => {
  let updateArgs
  let findCount = 0
  fakePrisma.product = {
    findFirst: async () => {
      findCount += 1
      return findCount === 1
        ? { id: 'vendor-product', status: 'DRAFT', vendorApprovalStatus: 'DRAFT' }
        : productRecord({ vendorApprovalStatus: 'PENDING' })
    },
    updateMany: async (args) => {
      updateArgs = args
      return { count: 1 }
    },
  }
  fakePrisma.productVariant = { count: async () => 1 }
  const res = response()
  await submitVendorProduct({
    params: { id: 'vendor-product' },
    vendorProfile: { id: 'vendor-one' },
  }, res)

  assert.equal(updateArgs.where.vendorId, 'vendor-one')
  assert.equal(updateArgs.data.vendorApprovalStatus, 'PENDING')
  assert.equal(res.payload.data.approvalStatus, 'PENDING')
})

test('only pending vendor products can be approved and reviewer comes from the admin session', async () => {
  let updateArgs
  const approved = productRecord({
    status: 'ACTIVE',
    vendorApprovalStatus: 'APPROVED',
    vendor: { id: 'vendor-one', businessName: 'Ari Foods', status: 'APPROVED', user: { email: 'vendor@example.com' } },
  })
  fakePrisma.$transaction = (callback) => callback(fakePrisma)
  fakePrisma.product = {
    findFirst: async () => ({ id: 'vendor-product' }),
    updateMany: async (args) => {
      updateArgs = args
      return { count: 1 }
    },
    findUnique: async () => approved,
  }
  fakePrisma.productVariant = { count: async () => 1 }
  const res = response()
  await assert.rejects(
    reviewVendorProduct({
      params: { id: 'vendor-product' },
      admin: { id: 'admin-session-user' },
      body: { decision: 'APPROVED', vendorReviewedByUserId: 'spoofed' },
    }, res),
    { code: 'INVALID_VENDOR_PRODUCT_REVIEW', statusCode: 400 },
  )
  assert.throws(
    () => parseReviewBody({ decision: 'APPROVED', vendorReviewedByUserId: 'spoofed' }),
    { code: 'INVALID_VENDOR_PRODUCT_REVIEW', statusCode: 400 },
  )
  await reviewVendorProduct({
    params: { id: 'vendor-product' },
    admin: { id: 'admin-session-user' },
    body: { decision: 'APPROVED' },
  }, res)
  assert.equal(updateArgs.where.vendorApprovalStatus, 'PENDING')
  assert.equal(updateArgs.data.vendorReviewedByUserId, 'admin-session-user')
  assert.equal(updateArgs.data.status, 'ACTIVE')
  assert.equal(res.payload.data.approvalStatus, 'APPROVED')
})

test('rejected or suspended vendor products are never public; platform products remain public', () => {
  const platformProduct = { vendorId: null, status: 'ACTIVE' }
  const approvedVendorProduct = {
    vendorId: 'vendor-one',
    vendorApprovalStatus: 'APPROVED',
    status: 'ACTIVE',
    vendor: { status: 'APPROVED', user: { isActive: true } },
  }
  const rejectedProduct = {
    ...approvedVendorProduct,
    vendorApprovalStatus: 'REJECTED',
  }
  const suspendedVendorProduct = {
    ...approvedVendorProduct,
    vendor: { status: 'SUSPENDED', user: { isActive: true } },
  }

  assert.equal(isPublicProduct(platformProduct), true)
  assert.equal(isPublicProduct(approvedVendorProduct), true)
  assert.equal(isPublicProduct(rejectedProduct), false)
  assert.equal(isPublicProduct(suspendedVendorProduct), false)
  assert.equal(publicProductWhere().AND[0].OR[1].vendorApprovalStatus, 'APPROVED')
})

test('admin vendor-product review API is mounted behind existing admin authorization', () => {
  const routes = fs.readFileSync(require.resolve('../src/routes/admin.routes'), 'utf8')
  assert.match(routes, /router\.use\('\/vendor-products', requireAdmin, vendorProductRoutes\)/)
  const vendorRoutes = fs.readFileSync(require.resolve('../src/routes/vendor.routes'), 'utf8')
  assert.match(vendorRoutes, /router\.use\('\/products', requireVendor, vendorProductRoutes\)/)
})
