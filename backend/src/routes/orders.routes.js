const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  createCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
} = require('../modules/orders/order.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/', listCustomerOrders)
router.post('/', createCustomerOrder)
router.get('/:id', getCustomerOrder)

module.exports = router
