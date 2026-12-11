const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
  updateCustomerAddress,
} = require('../modules/customers/address.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/', listCustomerAddresses)
router.post('/', createCustomerAddress)
router.put('/:id', updateCustomerAddress)
router.delete('/:id', deleteCustomerAddress)

module.exports = router
