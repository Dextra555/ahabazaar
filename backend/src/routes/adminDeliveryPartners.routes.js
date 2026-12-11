const express = require('express')
const requireAdmin = require('../middleware/requireAdmin')
const {
  createDeliveryPartner,
  deleteDeliveryPartner,
  getDeliveryPartner,
  listDeliveryPartners,
  updateDeliveryPartner,
} = require('../modules/admin/deliveryPartners.controller')

const router = express.Router()

router.use(requireAdmin)
router.get('/', listDeliveryPartners)
router.post('/', createDeliveryPartner)
router.get('/:id', getDeliveryPartner)
router.put('/:id', updateDeliveryPartner)
router.delete('/:id', deleteDeliveryPartner)

module.exports = router
