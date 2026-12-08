const test = require('node:test')
const assert = require('node:assert/strict')
const { prisma } = require('../src/config/database')
const { getActiveCampaign } = require('../src/modules/campaigns/campaign.controller')

test('active campaign API returns every scheduled campaign in display order', async () => {
  const campaigns = [
    { id: 'campaign-a', products: [{ productId: 'product-a' }] },
    { id: 'campaign-b', products: [] },
  ]
  const originalFindMany = prisma.homepageCampaign.findMany
  let query
  let response

  prisma.homepageCampaign.findMany = async (value) => {
    query = value
    return campaigns
  }

  try {
    await getActiveCampaign({}, {
      json(value) {
        response = value
      },
    })
  } finally {
    prisma.homepageCampaign.findMany = originalFindMany
  }

  assert.equal(query.where.enabled, true)
  assert.ok(query.where.startsAt.lte instanceof Date)
  assert.ok(query.where.endsAt.gt instanceof Date)
  assert.deepEqual(query.orderBy, [
    { sortOrder: 'asc' },
    { startsAt: 'desc' },
    { id: 'asc' },
  ])
  assert.deepEqual(response.data.map(({ id, productIds }) => ({ id, productIds })), [
    { id: 'campaign-a', productIds: ['product-a'] },
    { id: 'campaign-b', productIds: [] },
  ])
})
