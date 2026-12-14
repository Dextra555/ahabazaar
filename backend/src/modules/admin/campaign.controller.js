const { prisma } = require('../../config/database')
const { parseCampaignBody } = require('../../utils/campaignValidation')
const { publicProductWhere } = require('../../utils/productVisibility')

const campaignRelations = {
  products: {
    orderBy: { sortOrder: 'asc' },
    include: {
      product: { select: { id: true, name: true, brand: true, status: true } },
    },
  },
}

function mapCampaign(campaign) {
  const { products, ...record } = campaign
  return {
    ...record,
    productIds: products.map(({ productId }) => productId),
    selectedProducts: products.map(({ product }) => product),
  }
}

function productLinks(productIds) {
  return productIds.map((productId, sortOrder) => ({ productId, sortOrder }))
}

async function validateSelectedProducts(transaction, productIds) {
  if (!productIds.length) return
  const count = await transaction.product.count({
    where: { AND: [{ id: { in: productIds } }, publicProductWhere()] },
  })
  if (count !== productIds.length) {
    const error = new Error('Every selected product must exist and be active.')
    error.statusCode = 400
    error.code = 'INVALID_CAMPAIGN_PRODUCTS'
    throw error
  }
}

async function listCampaigns(_req, res) {
  const campaigns = await prisma.homepageCampaign.findMany({
    orderBy: [{ startsAt: 'desc' }, { sortOrder: 'asc' }],
    include: campaignRelations,
  })
  res.json({ data: campaigns.map(mapCampaign) })
}

async function createCampaign(req, res) {
  const { productIds, ...campaignData } = parseCampaignBody(req.body)
  const campaign = await prisma.$transaction(async (transaction) => {
    await validateSelectedProducts(transaction, productIds)
    return transaction.homepageCampaign.create({
      data: {
        ...campaignData,
        products: { create: productLinks(productIds) },
      },
      include: campaignRelations,
    })
  })
  res.status(201).json({ data: mapCampaign(campaign) })
}

async function updateCampaign(req, res) {
  const { productIds, ...campaignData } = parseCampaignBody(req.body)
  const campaign = await prisma.$transaction(async (transaction) => {
    await validateSelectedProducts(transaction, productIds)
    return transaction.homepageCampaign.update({
      where: { id: req.params.id },
      data: {
        ...campaignData,
        products: {
          deleteMany: {},
          create: productLinks(productIds),
        },
      },
      include: campaignRelations,
    })
  })
  res.json({ data: mapCampaign(campaign) })
}

async function deleteCampaign(req, res) {
  await prisma.homepageCampaign.delete({ where: { id: req.params.id } })
  res.json({ data: { id: req.params.id } })
}

module.exports = { listCampaigns, createCampaign, updateCampaign, deleteCampaign }
