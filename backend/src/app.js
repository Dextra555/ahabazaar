const express = require('express')
const path = require('node:path')
const cors = require('cors')
const { corsOrigins } = require('./config/environment')
const healthRoutes = require('./routes/health.routes')
const authRoutes = require('./routes/auth.routes')
const cartRoutes = require('./routes/cart.routes')
const addressRoutes = require('./routes/addresses.routes')
const productRoutes = require('./routes/products.routes')
const categoryRoutes = require('./routes/categories.routes')
const campaignRoutes = require('./routes/campaigns.routes')
const homepageBannerRoutes = require('./routes/homepageBanners.routes')
const orderRoutes = require('./routes/orders.routes')
const adminOrderRoutes = require('./routes/adminOrders.routes')
const wishlistRoutes = require('./routes/wishlist.routes')
const newsletterRoutes = require('./routes/newsletter.routes')
const paymentRoutes = require('./routes/payments.routes')
const deliveryRoutes = require('./routes/delivery.routes')
const vendorRoutes = require('./routes/vendor.routes')
const { handleStripeWebhook } = require('./modules/payments/payment.controller')
const notFound = require('./middleware/notFound')
const errorHandler = require('./middleware/errorHandler')

const app = express()

app.use(cors({ origin: corsOrigins, credentials: true }))
app.post(
  '/api/payments/stripe/webhook',
  express.raw({ type: 'application/json' }),
  handleStripeWebhook,
)
app.use(express.json({ limit: '1mb' }))
app.use(
  '/api/uploads',
  express.static(path.resolve(__dirname, '../uploads'), {
    immutable: true,
    maxAge: '1y',
  }),
)
app.use('/api', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/cart', cartRoutes)
app.use('/api/addresses', addressRoutes)
app.use('/api/products', productRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/campaigns', campaignRoutes)
app.use('/api/homepage-banners', homepageBannerRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/wishlist', wishlistRoutes)
app.use('/api/newsletter', newsletterRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/delivery', deliveryRoutes)
app.use('/api/vendor', vendorRoutes)
app.use('/api/admin/orders', adminOrderRoutes)
app.use('/api/admin', require('./routes/admin.routes'))
app.use(notFound)
app.use(errorHandler)

module.exports = app
