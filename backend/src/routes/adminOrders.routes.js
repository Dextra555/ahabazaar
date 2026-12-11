const express = require('express')
const requireAdmin = require('../middleware/requireAdmin')
const { assignDeliveryPartner } = require('../modules/admin/deliveryPartners.controller')
const {
  getAdminOrder,
  listAdminOrders,
  recordCashOnDeliveryPayment,
  updateAdminOrderStatus,
} = require('../modules/orders/adminOrder.controller')

const router = express.Router()

router.use(requireAdmin)
router.get('/', listAdminOrders)
router.get('/:id', getAdminOrder)
router.post('/:id/cash-payment', recordCashOnDeliveryPayment)
router.post('/:id/delivery-assignment', assignDeliveryPartner)
router.patch('/:id/status', updateAdminOrderStatus)

module.exports = router
