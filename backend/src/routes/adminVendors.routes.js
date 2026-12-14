const express = require('express')
const {
  getAdminVendor,
  listAdminVendors,
  updateAdminVendorStatus,
} = require('../modules/admin/vendor.controller')

const router = express.Router()

router.get('/', listAdminVendors)
router.get('/:id', getAdminVendor)
router.patch('/:id/status', updateAdminVendorStatus)

module.exports = router
