const { prisma } = require('../../config/database')

async function findActiveCampaign(now = new Date()) {
  return prisma.homepageCampaign.findFirst({
    where: {
      enabled: true,
      startsAt: { lte: now },
      endsAt: { gt: now },
    },
    orderBy: [{ sortOrder: 'asc' }, { startsAt: 'desc' }, { id: 'asc' }],
    include: {
      products: {
        where: { product: { status: 'ACTIVE' } },
        orderBy: { sortOrder: 'asc' },
        select: { productId: true },
      },
    },
  })
}

function campaignResponse(campaign) {
  if (!campaign) return null
  const { products, ...record } = campaign
  return { ...record, productIds: products.map(({ productId }) => productId) }
}

async function getActiveCampaign(_req, res) {
  const campaign = await findActiveCampaign()
  res.json({ data: campaign ? [campaignResponse(campaign)] : [] })
}

module.exports = { campaignResponse, findActiveCampaign, getActiveCampaign }
