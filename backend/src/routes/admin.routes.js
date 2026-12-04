const express = require('express')
const {
  getCurrentAdmin,
  login,
  loginRateLimit,
  logout,
} = require('../modules/admin/auth.controller')
const requireAdmin = require('../middleware/requireAdmin')
const catalogRoutes = require('./adminCatalog.routes')
const orderRoutes = require('./adminOrders.routes')

const router = express.Router()

router.post('/auth/login', loginRateLimit, login)
router.post('/auth/logout', logout)
router.get('/auth/me', requireAdmin, getCurrentAdmin)
router.use(requireAdmin, catalogRoutes)
router.use('/orders', orderRoutes)

module.exports = router
