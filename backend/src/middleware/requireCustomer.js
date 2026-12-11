const jwt = require('jsonwebtoken')
const { adminJwtSecret } = require('../config/environment')
const { prisma } = require('../config/database')

function getCustomerToken(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('aha_customer_session='))
  if (!cookie) return null

  try {
    return decodeURIComponent(cookie.slice('aha_customer_session='.length))
  } catch {
    return null
  }
}

async function requireCustomer(req, res, next) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'CUSTOMER_AUTH_NOT_CONFIGURED',
        message: 'Customer authentication is not configured.',
      },
    })
  }

  const token = getCustomerToken(req)
  if (!token) {
    return res.status(401).json({
      error: { code: 'CUSTOMER_AUTH_REQUIRED', message: 'Sign in to continue.' },
    })
  }

  let claims
  try {
    claims = jwt.verify(token, adminJwtSecret, {
      issuer: 'aha-bazaar-customer',
      audience: 'aha-bazaar-customer-api',
    })
  } catch {
    return res.status(401).json({
      error: { code: 'CUSTOMER_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }
  if (typeof claims.sub !== 'string') {
    return res.status(401).json({
      error: { code: 'CUSTOMER_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  const customer = await prisma.user.findFirst({
    where: {
      id: claims.sub,
      isActive: true,
      roles: {
        some: { role: { key: 'CUSTOMER' } },
        none: { role: { key: 'ADMIN' } },
      },
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      avatarUrl: true,
      createdAt: true,
    },
  })
  if (!customer) {
    return res.status(401).json({
      error: { code: 'CUSTOMER_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }
  req.customer = customer
  return next()
}

module.exports = requireCustomer
module.exports.getCustomerToken = getCustomerToken
