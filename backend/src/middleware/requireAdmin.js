const jwt = require('jsonwebtoken')
const { adminJwtSecret } = require('../config/environment')
const { prisma } = require('../config/database')

function getAdminToken(req) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('aha_admin_session='))

  if (!cookie) return null

  try {
    return decodeURIComponent(cookie.slice('aha_admin_session='.length))
  } catch {
    return null
  }
}

async function requireAdmin(req, res, next) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'ADMIN_AUTH_NOT_CONFIGURED',
        message: 'Admin authentication is not configured.',
      },
    })
  }

  const token = getAdminToken(req)
  if (!token) {
    return res.status(401).json({
      error: { code: 'ADMIN_AUTH_REQUIRED', message: 'Admin sign-in is required.' },
    })
  }

  let claims
  try {
    claims = jwt.verify(token, adminJwtSecret, {
      issuer: 'aha-bazaar-admin',
      audience: 'aha-bazaar-admin-api',
    })
  } catch {
    return res.status(401).json({
      error: { code: 'ADMIN_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  if (typeof claims.sub !== 'string') {
    return res.status(401).json({
      error: { code: 'ADMIN_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  const user = await prisma.user.findFirst({
    where: {
      id: claims.sub,
      isActive: true,
      roles: { some: { role: { key: 'ADMIN' } } },
    },
    select: { id: true, email: true, firstName: true, lastName: true },
  })

  if (!user) {
    return res.status(401).json({
      error: { code: 'ADMIN_SESSION_INVALID', message: 'Please sign in again.' },
    })
  }

  req.admin = user
  return next()
}

module.exports = requireAdmin
