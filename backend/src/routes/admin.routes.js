const express = require('express')
const {
  getCurrentAdmin,
  login,
  loginRateLimit,
  logout,
} = require('../modules/admin/auth.controller')
const requireAdmin = require('../middleware/requireAdmin')
const catalogRoutes = require('./adminCatalog.routes')
const campaignRoutes = require('./adminCampaigns.routes')
const dashboardRoutes = require('./adminDashboard.routes')

const router = express.Router()

router.post('/auth/login', loginRateLimit, login)
router.post('/auth/logout', logout)
router.get('/auth/me', requireAdmin, getCurrentAdmin)
router.use('/dashboard', requireAdmin, dashboardRoutes)
router.use('/campaigns', requireAdmin, campaignRoutes)
router.use(requireAdmin, catalogRoutes)

module.exports = router
