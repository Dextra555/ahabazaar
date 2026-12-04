const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  addWishlistItem,
  getWishlist,
  removeWishlistItem,
} = require('../modules/wishlist/wishlist.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/', getWishlist)
router.post('/items', addWishlistItem)
router.delete('/items/:variantId', removeWishlistItem)

module.exports = router
