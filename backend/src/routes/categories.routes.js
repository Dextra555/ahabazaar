const express = require('express')
const {
  getCategories,
  getCategoryBySlug,
} = require('../modules/categories/category.controller')
const { getCategoryProducts } = require('../modules/products/product.controller')

const router = express.Router()

router.get('/', getCategories)
router.get('/:slug/products', getCategoryProducts)
router.get('/:slug', getCategoryBySlug)

module.exports = router
