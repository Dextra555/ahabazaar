const jwt = require('jsonwebtoken')
const { adminJwtSecret } = require('../config/environment')
const { prisma } = require('../config/database')

function getDeliveryToken(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('aha_delivery_session='))

  if (!cookie) return null

  try {
    return decodeURIComponent(cookie.slice('aha_delivery_session='.length))
  } catch {
    return null
  }
}

async function requireDeliveryPartner(req, res, next) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'DELIVERY_AUTH_NOT_CONFIGURED',
        message: 'Delivery partner authentication is not configured.',
      },
    })
  }

  const token = getDeliveryToken(req)
  if (!token) {
    return res.status(401).json({
      error: { code: 'DELIVERY_AUTH_REQUIRED', message: 'Delivery partner sign-in is required.' },
    })
  }

  let claims
  try {
    claims = jwt.verify(token, adminJwtSecret, {
      issuer: 'aha-bazaar-delivery',
      audience: 'aha-bazaar-delivery-api',
    })
  } catch {
    return res.status(401).json({
      error: { code: 'DELIVERY_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  if (typeof claims.sub !== 'string') {
    return res.status(401).json({
      error: { code: 'DELIVERY_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  const partner = await prisma.deliveryPartner.findFirst({
    where: { id: claims.sub, accountStatus: 'ACTIVE' },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      profileImageUrl: true,
      address: true,
      vehicleType: true,
      vehicleNumber: true,
      availabilityStatus: true,
    },
  })
  if (!partner) {
    return res.status(401).json({
      error: { code: 'DELIVERY_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  req.deliveryPartner = partner
  return next()
}

module.exports = requireDeliveryPartner
