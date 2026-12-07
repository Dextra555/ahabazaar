const test = require('node:test')
const assert = require('node:assert/strict')
const { parseCampaignBody } = require('../src/utils/campaignValidation')

function validCampaign(overrides = {}) {
  return {
    name: 'Diwali at Aha Bazaar',
    slug: 'diwali-at-aha-bazaar',
    themeKey: 'diwali',
    startsAt: '2026-10-10T00:00:00.000Z',
    endsAt: '2026-10-25T23:59:59.000Z',
    enabled: true,
    sortOrder: 1,
    primaryColor: '#17352b',
    accentColor: '#b59a62',
    backgroundColor: '#f7f5ef',
    heroTitle: 'A festive table, beautifully gathered',
    heroSubtitle: 'Celebrate together.',
    heroImageUrl: '/images/diwali-banner.webp',
    heroCtaLabel: 'Shop the festive edit',
    offerLabel: 'Festive offers',
    collectionCategorySlug: 'sweets-and-snacks',
    animationEnabled: true,
    ...overrides,
  }
}

test('campaign input normalizes theme colors and parses scheduled dates', () => {
  const campaign = parseCampaignBody(validCampaign({ primaryColor: '#ABCDEF' }))

  assert.equal(campaign.primaryColor, '#abcdef')
  assert.equal(campaign.startsAt.toISOString(), '2026-10-10T00:00:00.000Z')
  assert.equal(campaign.collectionCategorySlug, 'sweets-and-snacks')
})

test('campaign schedule requires a later end date', () => {
  assert.throws(
    () => parseCampaignBody(validCampaign({
      startsAt: '2026-10-25T23:59:59.000Z',
      endsAt: '2026-10-10T00:00:00.000Z',
    })),
    /end must be later/,
  )
})

test('campaign colors, image protocols, and activation flags are validated', () => {
  assert.throws(
    () => parseCampaignBody(validCampaign({ accentColor: 'red' })),
    /six-digit hex color/,
  )
  assert.throws(
    () => parseCampaignBody(validCampaign({ heroImageUrl: 'javascript:alert(1)' })),
    /HTTP, HTTPS, or site-relative URL/,
  )
  assert.throws(
    () => parseCampaignBody(validCampaign({ enabled: 'true' })),
    /Enabled must be a boolean/,
  )
})

test('campaigns accept custom regions, time zones, discounts, and product mappings', () => {
  const campaign = parseCampaignBody(validCampaign({
    festivalCategory: 'Harvest celebration',
    region: 'Tamil Nadu',
    timeZone: 'Asia/Kolkata',
    discountPercent: '15.5',
    discountCode: 'PONGAL15',
    productIds: ['product-a', 'product-b'],
  }))

  assert.equal(campaign.festivalCategory, 'Harvest celebration')
  assert.equal(campaign.region, 'Tamil Nadu')
  assert.equal(campaign.timeZone, 'Asia/Kolkata')
  assert.equal(campaign.discountPercent, 15.5)
  assert.deepEqual(campaign.productIds, ['product-a', 'product-b'])
})

test('campaign time zones, discounts, and product mappings reject invalid values', () => {
  assert.throws(
    () => parseCampaignBody(validCampaign({ timeZone: 'Mars/Olympus' })),
    /supported IANA time-zone/,
  )
  assert.throws(
    () => parseCampaignBody(validCampaign({ discountPercent: 101 })),
    /Discount percent/,
  )
  assert.throws(
    () => parseCampaignBody(validCampaign({ productIds: ['product-a', 'product-a'] })),
    /only be selected once/,
  )
})
