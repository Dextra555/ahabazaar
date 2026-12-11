const test = require('node:test')
const assert = require('node:assert/strict')
const { buildProductWhere } = require('../src/modules/products/product.controller')

test('product search matches name, description, brand, active SKU, and category name', () => {
  const where = buildProductWhere({ search: 'turmeric' })

  assert.equal(where.status, 'ACTIVE')
  assert.deepEqual(where.OR, [
    { name: { contains: 'turmeric' } },
    { description: { contains: 'turmeric' } },
    { brand: { contains: 'turmeric' } },
    {
      variants: {
        some: { isActive: true, sku: { contains: 'turmeric' } },
      },
    },
    {
      categories: {
        some: {
          category: {
            isActive: true,
            name: { contains: 'turmeric' },
          },
        },
      },
    },
  ])
})

test('product search filters can combine search text with a selected category', () => {
  const where = buildProductWhere({
    search: 'rice',
    category: 'basmati-rice',
  })

  assert.equal(where.OR.length, 5)
  assert.deepEqual(where.categories, {
    some: {
      category: {
        isActive: true,
        OR: [{ slug: 'basmati-rice' }, { id: 'basmati-rice' }],
      },
    },
  })
})
