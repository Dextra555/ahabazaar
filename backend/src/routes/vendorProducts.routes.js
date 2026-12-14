const express = require('express')
const {
  archiveVendorProduct,
  createVendorProduct,
  getVendorProduct,
  listVendorProducts,
  submitVendorProduct,
  updateVendorProduct,
} = require('../modules/vendor/vendorProduct.controller')
const { uploadVendorImages } = require('../modules/vendor/vendorProductImage.controller')
const { uploadImagesMiddleware } = require('../utils/imageUploads')

const router = express.Router()

router.post('/images', uploadImagesMiddleware, uploadVendorImages)
router.get('/', listVendorProducts)
router.post('/', createVendorProduct)
router.get('/:id', getVendorProduct)
router.put('/:id', updateVendorProduct)
router.delete('/:id', archiveVendorProduct)
router.post('/:id/submit', submitVendorProduct)

module.exports = router
