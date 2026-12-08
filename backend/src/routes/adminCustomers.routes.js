const express = require('express')
const {
  getAdminCustomer,
  listAdminCustomers,
  updateAdminCustomerStatus,
} = require('../modules/admin/customer.controller')

const router = express.Router()

router.get('/', listAdminCustomers)
router.get('/:id', getAdminCustomer)
router.patch('/:id/status', updateAdminCustomerStatus)

module.exports = router
