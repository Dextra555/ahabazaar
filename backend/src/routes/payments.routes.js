const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  createOrderCheckoutSession,
  getPaymentConfiguration,
} = require('../modules/payments/payment.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/config', getPaymentConfiguration)
router.post('/orders/:id/checkout-session', createOrderCheckoutSession)

module.exports = router
