const express = require('express')
const {
  deleteUploadedImage,
  uploadImages,
} = require('../modules/admin/imageUpload.controller')
const { uploadImagesMiddleware } = require('../utils/imageUploads')
const {
  archiveCategory,
  archiveProduct,
  createCategory,
  createProduct,
  getProduct,
  listCategories,
  listProducts,
  updateCategory,
  updateProduct,
} = require('../modules/admin/catalog.controller')

const router = express.Router()

router.post('/images', uploadImagesMiddleware, uploadImages)
router.delete('/images/:filename', deleteUploadedImage)

router.get('/products', listProducts)
router.post('/products', createProduct)
router.get('/products/:id', getProduct)
router.put('/products/:id', updateProduct)
router.delete('/products/:id', archiveProduct)

router.get('/categories', listCategories)
router.post('/categories', createCategory)
router.put('/categories/:id', updateCategory)
router.delete('/categories/:id', archiveCategory)

module.exports = router
