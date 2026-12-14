const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { adminJwtSecret, nodeEnv } = require('../../config/environment')
const createIpRateLimit = require('../../middleware/createIpRateLimit')
const { prisma } = require('../../config/database')

const sessionCookie = 'aha_vendor_session'
const sessionMaxAge = 8 * 60 * 60 * 1000
const authRateLimit = createIpRateLimit({
  message: 'Too many vendor sign-in attempts. Try again later.',
})

function invalid(message, code = 'INVALID_VENDOR_INPUT') {
  const error = new Error(message)
  error.statusCode = 400
  error.code = code
  return error
}

function getCredentials(body) {
  const email =
    typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  if (!email || email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw invalid('Enter a valid email address.')
  }
  if (password.length < 8 || password.length > 200) {
    throw invalid('Password must contain between 8 and 200 characters.')
  }
  return { email, password }
}

function optionalText(body, key, maximumLength) {
  if (body[key] === undefined || body[key] === null || body[key] === '') return null
  if (typeof body[key] !== 'string' || body[key].trim().length > maximumLength) {
    throw invalid(`${key} must be a string no longer than ${maximumLength} characters.`)
  }
  return body[key].trim() || null
}

function parseRegistration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('Registration input must be an object.')
  }
  const { email, password } = getCredentials(body)
  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : ''
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  const businessName =
    typeof body.businessName === 'string' ? body.businessName.trim() : ''

  if (!firstName || firstName.length > 100) {
    throw invalid('firstName is required and must be no longer than 100 characters.')
  }
  if (!lastName || lastName.length > 100) {
    throw invalid('lastName is required and must be no longer than 100 characters.')
  }
  if (!phone || phone.length > 32) {
    throw invalid('phone is required and must be no longer than 32 characters.')
  }
  if (!businessName || businessName.length > 191) {
    throw invalid('businessName is required and must be no longer than 191 characters.')
  }

  const countryCode =
    body.countryCode === undefined || body.countryCode === '' ? 'GB' : body.countryCode
  if (typeof countryCode !== 'string' || !/^[A-Za-z]{2}$/.test(countryCode)) {
    throw invalid('countryCode must contain two letters.')
  }

  return {
    email,
    password,
    firstName,
    lastName,
    phone,
    businessName,
    description: optionalText(body, 'description', 5000),
    website: optionalText(body, 'website', 2048),
    addressLine1: optionalText(body, 'addressLine1', 255),
    addressLine2: optionalText(body, 'addressLine2', 255),
    city: optionalText(body, 'city', 100),
    region: optionalText(body, 'region', 100),
    postalCode: optionalText(body, 'postalCode', 24),
    countryCode: countryCode.toUpperCase(),
  }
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

function createSessionToken(userId) {
  if (!adminJwtSecret) return null
  return jwt.sign({}, adminJwtSecret, {
    subject: userId,
    issuer: 'aha-bazaar-vendor',
    audience: 'aha-bazaar-vendor-api',
    expiresIn: '8h',
  })
}

function publicVendor(user) {
  return {
    id: user.vendorProfile.id,
    userId: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    businessName: user.vendorProfile.businessName,
    description: user.vendorProfile.description,
    website: user.vendorProfile.website,
    addressLine1: user.vendorProfile.addressLine1,
    addressLine2: user.vendorProfile.addressLine2,
    city: user.vendorProfile.city,
    region: user.vendorProfile.region,
    postalCode: user.vendorProfile.postalCode,
    countryCode: user.vendorProfile.countryCode,
    status: user.vendorProfile.status,
    rejectionReason: user.vendorProfile.rejectionReason,
    suspendedReason: user.vendorProfile.suspendedReason,
    createdAt: user.vendorProfile.createdAt,
    updatedAt: user.vendorProfile.updatedAt,
  }
}

async function register(req, res) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'VENDOR_AUTH_NOT_CONFIGURED',
        message: 'Vendor authentication is not configured.',
      },
    })
  }
  const input = parseRegistration(req.body)
  const passwordHash = await bcrypt.hash(input.password, 12)
  const role = await prisma.role.upsert({
    where: { key: 'VENDOR' },
    create: { key: 'VENDOR', name: 'Vendor' },
    update: {},
    select: { id: true },
  })

  let user
  try {
    user = await prisma.$transaction(async (transaction) => {
      const created = await transaction.user.create({
        data: {
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
          phone: input.phone,
          roles: { create: [{ role: { connect: { id: role.id } } }] },
          vendorProfile: {
            create: {
              businessName: input.businessName,
              description: input.description,
              website: input.website,
              addressLine1: input.addressLine1,
              addressLine2: input.addressLine2,
              city: input.city,
              region: input.region,
              postalCode: input.postalCode,
              countryCode: input.countryCode,
              status: 'PENDING',
            },
          },
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          vendorProfile: true,
        },
      })
      return created
    })
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: {
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email address already exists.',
        },
      })
    }
    throw error
  }

  authRateLimit.reset(req.ip)
  return res.status(201).json({
    data: {
      ...publicVendor(user),
      status: 'PENDING',
    },
  })
}

async function login(req, res) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'VENDOR_AUTH_NOT_CONFIGURED',
        message: 'Vendor authentication is not configured.',
      },
    })
  }
  const { email, password } = getCredentials(req.body)
  const user = await prisma.user.findFirst({
    where: {
      email,
      roles: { some: { role: { key: 'VENDOR' } } },
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      passwordHash: true,
      vendorProfile: true,
    },
  })

  if (!user) {
    return res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    })
  }
  const passwordMatches = await bcrypt.compare(password, user.passwordHash)
  if (!passwordMatches) {
    return res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    })
  }
  if (!user.isActive) {
    return res.status(403).json({
      error: { code: 'VENDOR_ACCOUNT_INACTIVE', message: 'This vendor account is inactive.' },
    })
  }
  if (!user.vendorProfile) {
    return res.status(403).json({
      error: { code: 'VENDOR_PROFILE_NOT_FOUND', message: 'Vendor profile not found.' },
    })
  }
  if (user.vendorProfile.status === 'PENDING') {
    return res.status(403).json({
      error: { code: 'VENDOR_PENDING_APPROVAL', message: 'Your vendor account is awaiting approval.' },
    })
  }
  if (user.vendorProfile.status === 'REJECTED') {
    return res.status(403).json({
      error: { code: 'VENDOR_APPLICATION_REJECTED', message: 'Your vendor application was rejected.' },
    })
  }
  if (user.vendorProfile.status === 'SUSPENDED') {
    return res.status(403).json({
      error: { code: 'VENDOR_ACCOUNT_SUSPENDED', message: 'Your vendor account is suspended.' },
    })
  }

  authRateLimit.reset(req.ip)
  setSessionCookie(res, createSessionToken(user.id))
  return res.json({ data: publicVendor(user) })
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

function getCurrentVendor(req, res) {
  return res.json({ data: publicVendor(req.vendor) })
}

module.exports = {
  authRateLimit,
  getCredentials,
  getCurrentVendor,
  login,
  logout,
  parseRegistration,
  publicVendor,
  register,
}
