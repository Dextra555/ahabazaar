const express = require('express')
const {
  getVendorProduct,
  listVendorProducts,
  reviewVendorProduct,
} = require('../modules/admin/vendorProduct.controller')

const router = express.Router()

router.get('/', listVendorProducts)
router.get('/:id', getVendorProduct)
router.patch('/:id/review', reviewVendorProduct)

module.exports = router
