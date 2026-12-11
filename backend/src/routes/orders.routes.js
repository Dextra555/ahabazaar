const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  cancelCustomerOrder,
  createCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
} = require('../modules/orders/order.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/', listCustomerOrders)
router.post('/', createCustomerOrder)
router.post('/:id/cancel', cancelCustomerOrder)
router.get('/:id', getCustomerOrder)

module.exports = router
