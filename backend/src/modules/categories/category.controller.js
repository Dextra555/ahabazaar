const { prisma } = require('../../config/database')
const {
  pagination,
  parseCategoryQuery,
} = require('../../utils/catalogQuery')

async function getCategories(req, res) {
  const { page, limit, search } = parseCategoryQuery(req.query)
  const where = { isActive: true }

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { description: { contains: search } },
    ]
  }

  const skip = (page - 1) * limit
  const [records, total] = await Promise.all([
    prisma.category.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      skip,
      take: limit,
      include: {
        products: {
          where: { product: { status: 'ACTIVE' } },
          select: { productId: true },
        },
      },
    }),
    prisma.category.count({ where }),
  ])

  const categories = records.map(({ products, ...category }) => ({
    ...category,
    productCount: products.length,
  }))

  res.json({
    data: categories,
    pagination: pagination(page, limit, total),
  })
}

module.exports = { getCategories }
