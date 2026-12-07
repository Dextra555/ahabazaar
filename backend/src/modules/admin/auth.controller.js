const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { adminJwtSecret, nodeEnv } = require('../../config/environment')
const { prisma } = require('../../config/database')

const sessionCookie = 'aha_admin_session'
const sessionMaxAge = 8 * 60 * 60 * 1000
const loginAttempts = new Map()
const attemptLimit = 8
const attemptWindow = 15 * 60 * 1000

function loginRateLimit(req, res, next) {
  const now = Date.now()
  for (const [ip, entry] of loginAttempts) {
    if (entry.expiresAt <= now) loginAttempts.delete(ip)
  }

  const key = req.ip || 'unknown'
  const current = loginAttempts.get(key)
  if (current && current.count >= attemptLimit) {
    return res.status(429).json({
      error: {
        code: 'LOGIN_RATE_LIMITED',
        message: 'Too many sign-in attempts. Try again later.',
      },
    })
  }

  const entry =
    current && current.expiresAt > now
      ? current
      : { count: 0, expiresAt: now + attemptWindow }
  entry.count += 1
  loginAttempts.set(key, entry)
  return next()
}

function setSessionCookie(res, token) {
  res.cookie(sessionCookie, token, {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'strict',
    path: '/api',
    maxAge: sessionMaxAge,
  })
}

async function login(req, res) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'ADMIN_AUTH_NOT_CONFIGURED',
        message: 'Admin authentication is not configured.',
      },
    })
  }

  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  if (!email || email.length > 191 || password.length > 200) {
    return res.status(400).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Enter a valid email and password.' },
    })
  }

  const user = await prisma.user.findFirst({
    where: {
      email,
      isActive: true,
      roles: { some: { role: { key: 'ADMIN' } } },
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      passwordHash: true,
    },
  })

  const passwordMatches = user
    ? await bcrypt.compare(password, user.passwordHash)
    : false

  if (!user || !passwordMatches) {
    return res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    })
  }

  loginAttempts.delete(req.ip || 'unknown')
  const token = jwt.sign({}, adminJwtSecret, {
    subject: user.id,
    issuer: 'aha-bazaar-admin',
    audience: 'aha-bazaar-admin-api',
    expiresIn: '8h',
  })

  setSessionCookie(res, token)
  return res.json({
    data: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    },
  })
}

function logout(_req, res) {
  res.clearCookie(sessionCookie, {
    httpOnly: true,
    secure: nodeEnv === 'production',
    sameSite: 'strict',
    path: '/api',
  })
  return res.json({ data: { signedOut: true } })
}

function getCurrentAdmin(req, res) {
  return res.json({ data: req.admin })
}

module.exports = {
  getCurrentAdmin,
  login,
  loginRateLimit,
  logout,
}
