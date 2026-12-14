const { prisma } = require('../../config/database')
const {
  pagination,
  parseCategoryQuery,
} = require('../../utils/catalogQuery')
const { publicProductWhere } = require('../../utils/productVisibility')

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
          where: { product: { is: publicProductWhere() } },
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

async function getCategoryBySlug(req, res) {
  const category = await prisma.category.findFirst({
    where: { slug: req.params.slug, isActive: true },
    include: {
      products: {
        where: { product: { is: publicProductWhere() } },
        select: { productId: true },
      },
    },
  })

  if (!category) {
    return res.status(404).json({
      error: { code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' },
    })
  }

  const { products, ...record } = category
  res.json({ data: { ...record, productCount: products.length } })
}

module.exports = { getCategories, getCategoryBySlug }
