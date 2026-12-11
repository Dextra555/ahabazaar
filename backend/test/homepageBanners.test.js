const test = require('node:test')
const assert = require('node:assert/strict')
const { prisma } = require('../src/config/database')
const { listActiveHomepageBanners } = require('../src/modules/admin/homepageBanner.controller')
const { parseHomepageBannerBody } = require('../src/utils/homepageBannerValidation')

function validBanner(overrides = {}) {
  return {
    name: 'Diwali homepage banner',
    imageUrl: '/api/uploads/catalog/diwali-banner.png',
    mobileImageUrl: '',
    altText: 'Festival offers at Aha Bazaar',
    linkUrl: '/products',
    enabled: true,
    sortOrder: 2,
    ...overrides,
  }
}

test('homepage banner input trims values and accepts an optional mobile image', () => {
  const banner = parseHomepageBannerBody(validBanner({
    name: '  Pongal banner ',
    mobileImageUrl: 'https://cdn.example.com/pongal-mobile.webp',
    linkUrl: '#top-categories',
    sortOrder: '4',
  }))

  assert.equal(banner.name, 'Pongal banner')
  assert.equal(banner.mobileImageUrl, 'https://cdn.example.com/pongal-mobile.webp')
  assert.equal(banner.linkUrl, '#top-categories')
  assert.equal(banner.sortOrder, 4)
})

test('homepage banner validation rejects unsafe URLs and invalid display settings', () => {
  assert.throws(
    () => parseHomepageBannerBody(validBanner({ imageUrl: 'javascript:alert(1)' })),
    /HTTP, HTTPS, site-relative/,
  )
  assert.throws(
    () => parseHomepageBannerBody(validBanner({ linkUrl: '//outside.example/path' })),
    /HTTP, HTTPS, site-relative/,
  )
  assert.throws(
    () => parseHomepageBannerBody(validBanner({ sortOrder: -1 })),
    /between 0 and 100000/,
  )
  assert.throws(
    () => parseHomepageBannerBody(validBanner({ enabled: 'true' })),
    /Enabled must be a boolean/,
  )
})

test('public homepage banner query returns only enabled banners in display order', async () => {
  const banners = [{ id: 'banner-a' }]
  const originalFindMany = prisma.homepageBanner.findMany
  let query
  let response
  let cacheControl
  prisma.homepageBanner.findMany = async (value) => {
    query = value
    return banners
  }

  try {
    await listActiveHomepageBanners({}, {
      set(name, value) {
        if (name === 'Cache-Control') cacheControl = value
      },
      json(value) {
        response = value
      },
    })
  } finally {
    prisma.homepageBanner.findMany = originalFindMany
  }

  assert.deepEqual(query.where, { enabled: true })
  assert.equal(cacheControl, 'no-store')
  assert.deepEqual(query.orderBy, [
    { sortOrder: 'asc' },
    { createdAt: 'asc' },
    { id: 'asc' },
  ])
  assert.deepEqual(response.data, banners)
})
