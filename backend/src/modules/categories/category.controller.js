const { prisma } = require('../../config/database')
const {
  invalidQuery,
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

async function getCategoryById(req, res) {
  const id = req.params.id.trim()
  if (!id || id.length > 191) {
    throw invalidQuery('Category id or slug must contain between 1 and 191 characters.')
  }

  const category = await prisma.category.findFirst({
    where: { isActive: true, OR: [{ id }, { slug: id }] },
    include: {
      _count: {
        select: { products: { where: { product: { status: 'ACTIVE' } } } },
      },
    },
  })
  if (!category) {
    return res.status(404).json({
      error: { code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' },
    })
  }
  const { _count, ...data } = category
  return res.json({
    data: { ...data, productCount: _count.products },
  })
}

module.exports = { getCategories, getCategoryById }
