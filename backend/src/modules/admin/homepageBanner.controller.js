const { prisma } = require('../../config/database')
const { parseHomepageBannerBody } = require('../../utils/homepageBannerValidation')

const bannerOrder = [
  { sortOrder: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' },
]

async function listHomepageBanners(_req, res) {
  const banners = await prisma.homepageBanner.findMany({
    orderBy: bannerOrder,
  })
  res.json({ data: banners })
}

async function listActiveHomepageBanners(_req, res) {
  res.set('Cache-Control', 'no-store')
  const banners = await prisma.homepageBanner.findMany({
    where: { enabled: true },
    orderBy: bannerOrder,
  })
  res.json({ data: banners })
}

async function createHomepageBanner(req, res) {
  const data = parseHomepageBannerBody(req.body)
  const banner = await prisma.homepageBanner.create({ data })
  res.status(201).json({ data: banner })
}

async function updateHomepageBanner(req, res) {
  const data = parseHomepageBannerBody(req.body)
  const banner = await prisma.homepageBanner.update({
    where: { id: req.params.id },
    data,
  })
  res.json({ data: banner })
}

async function deleteHomepageBanner(req, res) {
  await prisma.homepageBanner.delete({ where: { id: req.params.id } })
  res.json({ data: { id: req.params.id } })
}

module.exports = {
  createHomepageBanner,
  deleteHomepageBanner,
  listActiveHomepageBanners,
  listHomepageBanners,
  updateHomepageBanner,
}
