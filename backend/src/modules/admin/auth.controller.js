const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { adminJwtSecret, nodeEnv } = require('../../config/environment')
const createIpRateLimit = require('../../middleware/createIpRateLimit')
const { prisma } = require('../../config/database')

const sessionCookie = 'aha_admin_session'
const sessionMaxAge = 8 * 60 * 60 * 1000
const loginRateLimit = createIpRateLimit({
  code: 'LOGIN_RATE_LIMITED',
  message: 'Too many sign-in attempts. Try again later.',
})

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

  loginRateLimit.reset(req.ip)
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
