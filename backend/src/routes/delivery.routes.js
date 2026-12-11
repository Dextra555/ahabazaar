const express = require('express')
const requireDeliveryPartner = require('../middleware/requireDeliveryPartner')
const {
  getCurrentPartner,
  getDashboard,
  getPartnerOrder,
  listPartnerOrders,
  login,
  loginRateLimit,
  logout,
  updateAvailability,
  updatePartnerOrderStatus,
} = require('../modules/delivery/delivery.controller')

const router = express.Router()

router.post('/auth/login', loginRateLimit, login)
router.post('/auth/logout', logout)
router.get('/auth/me', requireDeliveryPartner, getCurrentPartner)
router.use(requireDeliveryPartner)
router.get('/dashboard', getDashboard)
router.get('/orders', listPartnerOrders)
router.get('/orders/:id', getPartnerOrder)
router.patch('/orders/:id/status', updatePartnerOrderStatus)
router.patch('/me/availability', updateAvailability)

module.exports = router
