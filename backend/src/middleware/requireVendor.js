const jwt = require('jsonwebtoken')
const { adminJwtSecret } = require('../config/environment')
const { prisma } = require('../config/database')

function getVendorToken(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('aha_vendor_session='))
  if (!cookie) return null

  try {
    return decodeURIComponent(cookie.slice('aha_vendor_session='.length))
  } catch {
    return null
  }
}

async function requireVendor(req, res, next) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'VENDOR_AUTH_NOT_CONFIGURED',
        message: 'Vendor authentication is not configured.',
      },
    })
  }

  const token = getVendorToken(req)
  if (!token) {
    return res.status(401).json({
      error: { code: 'VENDOR_AUTH_REQUIRED', message: 'Vendor sign-in is required.' },
    })
  }

  let claims
  try {
    claims = jwt.verify(token, adminJwtSecret, {
      issuer: 'aha-bazaar-vendor',
      audience: 'aha-bazaar-vendor-api',
    })
  } catch {
    return res.status(401).json({
      error: { code: 'VENDOR_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }
  if (typeof claims.sub !== 'string') {
    return res.status(401).json({
      error: { code: 'VENDOR_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  const user = await prisma.user.findFirst({
    where: {
      id: claims.sub,
      isActive: true,
      roles: { some: { role: { key: 'VENDOR' } } },
      vendorProfile: { is: { status: 'APPROVED' } },
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      createdAt: true,
      vendorProfile: true,
    },
  })
  if (!user) {
    return res.status(401).json({
      error: {
        code: 'VENDOR_ACCESS_NOT_APPROVED',
        message: 'Your vendor account is not approved or active.',
      },
    })
  }

  req.vendor = user
  req.vendorProfile = user.vendorProfile
  return next()
}

module.exports = requireVendor
module.exports.getVendorToken = getVendorToken
