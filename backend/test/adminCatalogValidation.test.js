const test = require('node:test')
const assert = require('node:assert/strict')
const {
  parseCategoryBody,
  parseProductBody,
} = require('../src/utils/adminCatalogValidation')

test('category slugs are generated from the entered public category name', () => {
  const category = parseCategoryBody({ name: 'Spices & Cooking Essentials' })

  assert.equal(category.slug, 'spices-cooking-essentials')
  assert.equal(category.isActive, undefined)
})

test('product input preserves actual prices and optional stock', () => {
  const product = parseProductBody({
    name: 'Public catalog product',
    categoryIds: ['category-1'],
    variants: [
      {
        name: 'Standard',
        sku: 'PUBLIC-1',
        price: '3.25',
        compareAtPrice: null,
        stockOnHand: null,
      },
    ],
  })

  assert.equal(product.slug, 'public-catalog-product')
  assert.equal(product.variants[0].price, '3.25')
  assert.equal(product.variants[0].stockOnHand, null)
})

test('product input rejects invalid sale prices and duplicate SKUs', () => {
  assert.throws(
    () =>
      parseProductBody({
        name: 'Invalid sale',
        variants: [
          {
            name: 'Standard',
            sku: 'INVALID-1',
            price: 4,
            compareAtPrice: 3,
          },
        ],
      }),
    /compareAtPrice must not be less/,
  )

  assert.throws(
    () =>
      parseProductBody({
        name: 'Duplicate sku',
        variants: [
          { name: 'One', sku: 'DUPLICATE', price: 4 },
          { name: 'Two', sku: 'duplicate', price: 5 },
        ],
      }),
    /must not contain duplicate SKUs/,
  )
})

test('category and image relationships reject invalid input', () => {
  assert.throws(
    () =>
      parseProductBody({
        name: 'Invalid category links',
        categoryIds: ['category-1', 'category-1'],
        variants: [{ name: 'Standard', sku: 'VALID-1', price: 4 }],
      }),
    /must not contain duplicate ids/,
  )

  assert.throws(
    () =>
      parseCategoryBody({
        name: 'Unsafe image',
        imageUrl: 'javascript:alert(1)',
      }),
    /valid HTTP or HTTPS URL/,
  )
})
