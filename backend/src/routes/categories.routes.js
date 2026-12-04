const express = require('express')
const {
  getCategories,
  getCategoryById,
} = require('../modules/categories/category.controller')
const { getCategoryProducts } = require('../modules/products/product.controller')

const router = express.Router()

router.get('/', getCategories)
router.get('/:id/products', getCategoryProducts)
router.get('/:id', getCategoryById)

module.exports = router
