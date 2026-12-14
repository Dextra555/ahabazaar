const { prisma } = require('../../config/database')
const { publicProductWhere } = require('../../utils/productVisibility')

function activeCampaignQuery(now) {
  return {
    where: {
      enabled: true,
      startsAt: { lte: now },
      endsAt: { gt: now },
    },
    orderBy: [{ sortOrder: 'asc' }, { startsAt: 'desc' }, { id: 'asc' }],
    include: {
      products: {
        where: { product: { is: publicProductWhere() } },
        orderBy: { sortOrder: 'asc' },
        select: { productId: true },
      },
    },
  }
}

async function findActiveCampaign(now = new Date()) {
  return prisma.homepageCampaign.findFirst(activeCampaignQuery(now))
}

async function findActiveCampaigns(now = new Date()) {
  return prisma.homepageCampaign.findMany(activeCampaignQuery(now))
}

function campaignResponse(campaign) {
  if (!campaign) return null
  const { products, ...record } = campaign
  return { ...record, productIds: products.map(({ productId }) => productId) }
}

async function getActiveCampaign(_req, res) {
  const campaigns = await findActiveCampaigns()
  res.json({ data: campaigns.map(campaignResponse) })
}

module.exports = {
  campaignResponse,
  findActiveCampaign,
  findActiveCampaigns,
  getActiveCampaign,
}
