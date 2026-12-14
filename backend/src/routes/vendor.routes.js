const express = require('express')
const requireVendor = require('../middleware/requireVendor')
const {
  authRateLimit,
  getCurrentVendor,
  login,
  logout,
  register,
} = require('../modules/vendor/vendorAuth.controller')
const {
  getVendorProfile,
  updateVendorProfile,
} = require('../modules/vendor/vendorProfile.controller')
const vendorProductRoutes = require('./vendorProducts.routes')

const router = express.Router()

router.post('/auth/register', authRateLimit, register)
router.post('/auth/login', authRateLimit, login)
router.post('/auth/logout', logout)
router.get('/auth/me', (req, res, next) => {
  if (!requireVendor.getVendorToken(req)) {
    return res.status(200).json({ data: null })
  }
  return requireVendor(req, res, next)
}, getCurrentVendor)
router.get('/profile', requireVendor, getVendorProfile)
router.put('/profile', requireVendor, updateVendorProfile)
router.use('/products', requireVendor, vendorProductRoutes)

module.exports = router
