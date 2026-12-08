const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  syncGuestCart,
  updateCartItem,
} = require('../modules/cart/cart.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/', getCart)
router.post('/guest-sync', syncGuestCart)
router.post('/items', addCartItem)
router.put('/items/:variantId', updateCartItem)
router.delete('/items/:variantId', removeCartItem)
router.delete('/', clearCart)

module.exports = router
