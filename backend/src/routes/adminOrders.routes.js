const express = require('express')
const requireAdmin = require('../middleware/requireAdmin')
const {
  getAdminOrder,
  listAdminOrders,
  updateAdminOrderStatus,
} = require('../modules/orders/adminOrder.controller')

const router = express.Router()

router.use(requireAdmin)
router.get('/', listAdminOrders)
router.get('/:id', getAdminOrder)
router.patch('/:id/status', updateAdminOrderStatus)

module.exports = router
