const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  createCustomerAddress,
  listCustomerAddresses,
} = require('../modules/customers/address.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/', listCustomerAddresses)
router.post('/', createCustomerAddress)

module.exports = router
