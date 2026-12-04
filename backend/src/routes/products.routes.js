const express = require('express')
const {
  getBestSellingProducts,
  getFeaturedProducts,
  getNewArrivals,
  getProductById,
  getProducts,
} = require('../modules/products/product.controller')

const router = express.Router()

router.get('/featured', getFeaturedProducts)
router.get('/best-selling', getBestSellingProducts)
router.get('/new-arrivals', getNewArrivals)
router.get('/:id', getProductById)
router.get('/', getProducts)

module.exports = router
