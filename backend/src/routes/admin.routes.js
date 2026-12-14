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
const customerRoutes = require('./adminCustomers.routes')
const inventoryRoutes = require('./adminInventory.routes')
const homepageBannerRoutes = require('./adminHomepageBanners.routes')
const deliveryPartnerRoutes = require('./adminDeliveryPartners.routes')
const vendorRoutes = require('./adminVendors.routes')
const vendorProductRoutes = require('./adminVendorProducts.routes')

const router = express.Router()

router.post('/auth/login', loginRateLimit, login)
router.post('/auth/logout', logout)
router.get('/auth/me', requireAdmin, getCurrentAdmin)
router.use('/dashboard', requireAdmin, dashboardRoutes)
router.use('/campaigns', requireAdmin, campaignRoutes)
router.use('/homepage-banners', requireAdmin, homepageBannerRoutes)
router.use('/delivery-partners', deliveryPartnerRoutes)
router.use('/customers', requireAdmin, customerRoutes)
router.use('/inventory', requireAdmin, inventoryRoutes)
router.use('/vendors', requireAdmin, vendorRoutes)
router.use('/vendor-products', requireAdmin, vendorProductRoutes)
router.use(requireAdmin, catalogRoutes)

module.exports = router
