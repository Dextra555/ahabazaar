const express = require('express')
const {
  listAdminInventoryHistory,
  listAdminInventory,
  updateAdminInventory,
} = require('../modules/admin/inventory.controller')

const router = express.Router()

router.get('/', listAdminInventory)
router.get('/history', listAdminInventoryHistory)
router.patch('/:variantId', updateAdminInventory)

module.exports = router
