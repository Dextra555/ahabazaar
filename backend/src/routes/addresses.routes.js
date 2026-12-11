const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
<<<<<<< HEAD
  setDefaultCustomerAddress,
=======
>>>>>>> origin/logi-work
  updateCustomerAddress,
} = require('../modules/customers/address.controller')

const router = express.Router()

router.use(requireCustomer)
router.get('/', listCustomerAddresses)
router.post('/', createCustomerAddress)
router.put('/:id', updateCustomerAddress)
<<<<<<< HEAD
router.patch('/:id/default', setDefaultCustomerAddress)
=======
>>>>>>> origin/logi-work
router.delete('/:id', deleteCustomerAddress)

module.exports = router
