const express = require('express')
const cors = require('cors')
const { catalogUploadsDirectory } = require('./utils/imageUploads')
const { corsOrigins } = require('./config/environment')
const healthRoutes = require('./routes/health.routes')
const productRoutes = require('./routes/products.routes')
const categoryRoutes = require('./routes/categories.routes')
const notFound = require('./middleware/notFound')
const errorHandler = require('./middleware/errorHandler')

const app = express()

app.use(cors({ origin: corsOrigins, credentials: true }))
app.use(
  '/uploads/catalog',
  express.static(catalogUploadsDirectory, {
    dotfiles: 'deny',
    index: false,
    immutable: true,
    maxAge: '1y',
    setHeaders(res) {
      res.setHeader('X-Content-Type-Options', 'nosniff')
    },
  }),
)
app.use(express.json({ limit: '1mb' }))
app.use('/api', healthRoutes)
app.use('/api/products', productRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/auth', require('./routes/auth.routes'))
app.use('/api/cart', require('./routes/cart.routes'))
app.use('/api/wishlist', require('./routes/wishlist.routes'))
app.use('/api/orders', require('./routes/orders.routes'))
app.use('/api/admin', require('./routes/admin.routes'))
app.use(notFound)
app.use(errorHandler)

module.exports = app
