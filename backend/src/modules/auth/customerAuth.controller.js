const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { adminJwtSecret, nodeEnv } = require('../../config/environment')
const createIpRateLimit = require('../../middleware/createIpRateLimit')
const { prisma } = require('../../config/database')
const {
  catalogUploadsDirectory,
  getPublicImageUrl,
  validateImageContent,
} = require('../../utils/imageUploads')

const sessionCookie = 'aha_customer_session'
const sessionMaxAge = 8 * 60 * 60 * 1000
const authRateLimit = createIpRateLimit({
  message: 'Too many sign-in attempts. Try again later.',
})

function invalid(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_CUSTOMER_INPUT'
  return error
}

function getCredentials(body) {
  const email =
    typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  if (
    !email ||
    email.length > 191 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw invalid('Enter a valid email address.')
  }
  if (password.length < 8 || password.length > 200) {
    throw invalid('Password must contain between 8 and 200 characters.')
  }
  return { email, password }
}

function getProfileFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('Profile input must be an object.')
  }
  const fields = {}
  for (const [key, maximumLength] of [
    ['firstName', 100],
    ['lastName', 100],
    ['phone', 32],
  ]) {
    if (body[key] === undefined) continue
    if (typeof body[key] !== 'string' || body[key].trim().length > maximumLength) {
      throw invalid(`${key} must be a string no longer than ${maximumLength} characters.`)
    }
    fields[key] = body[key].trim() || null
  }
  if (!Object.keys(fields).length) throw invalid('Provide at least one profile field.')
  return fields
}

function getPasswordChangeFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('Password input must be an object.')
  }
  const { currentPassword, newPassword } = body
  if (typeof currentPassword !== 'string' || currentPassword.length < 8 || currentPassword.length > 200) {
    throw invalid('Current password must contain between 8 and 200 characters.')
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 200) {
    throw invalid('New password must contain between 8 and 200 characters.')
  }
  if (currentPassword === newPassword) {
    throw invalid('Choose a new password that differs from your current password.')
  }
  return { currentPassword, newPassword }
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
    issuer: 'aha-bazaar-customer',
    audience: 'aha-bazaar-customer-api',
    expiresIn: '8h',
  })
}

function publicCustomer(user) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  }
}

async function register(req, res) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw invalid('Registration input must be an object.')
  }
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'CUSTOMER_AUTH_NOT_CONFIGURED',
        message: 'Customer authentication is not configured.',
      },
    })
  }
  const { email, password } = getCredentials(req.body)
  const firstName =
    typeof req.body.firstName === 'string' ? req.body.firstName.trim() : ''
  const lastName =
    typeof req.body.lastName === 'string' ? req.body.lastName.trim() : ''
  if (!firstName || firstName.length > 100) {
    throw invalid('firstName is required and must be no longer than 100 characters.')
  }
  if (!lastName || lastName.length > 100) {
    throw invalid('lastName is required and must be no longer than 100 characters.')
  }
  if (
    typeof req.body.phone !== 'string' ||
    !req.body.phone.trim() ||
    req.body.phone.trim().length > 32
  ) {
    throw invalid('phone is required and must be no longer than 32 characters.')
  }
  const phone = req.body.phone.trim()

  const passwordHash = await bcrypt.hash(password, 12)
  const role = await prisma.role.upsert({
    where: { key: 'CUSTOMER' },
    create: { key: 'CUSTOMER', name: 'Customer' },
    update: {},
    select: { id: true },
  })
  let user
  try {
    user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        phone,
        roles: { create: [{ role: { connect: { id: role.id } } }] },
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
  setSessionCookie(res, createSessionToken(user.id))
  return res.status(201).json({ data: publicCustomer(user) })
}

async function login(req, res) {
  if (!adminJwtSecret) {
    return res.status(503).json({
      error: {
        code: 'CUSTOMER_AUTH_NOT_CONFIGURED',
        message: 'Customer authentication is not configured.',
      },
    })
  }
  const { email, password } = getCredentials(req.body)
  const user = await prisma.user.findFirst({
    where: {
      email,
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
      passwordHash: true,
      createdAt: true,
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

  authRateLimit.reset(req.ip)
  setSessionCookie(res, createSessionToken(user.id))
  return res.json({ data: publicCustomer(user) })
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

function getCurrentCustomer(req, res) {
  return res.json({ data: req.customer })
}

async function updateProfile(req, res) {
  const data = await prisma.user.update({
    where: { id: req.customer.id },
    data: getProfileFields(req.body),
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
  return res.json({ data: publicCustomer(data) })
}

async function updateAvatar(req, res) {
  const file = req.files?.[0]
  if (!file) {
    const error = new Error('Choose a profile image to upload.')
    error.statusCode = 400
    error.code = 'INVALID_PROFILE_IMAGE'
    throw error
  }
  const format = validateImageContent(file.buffer, file.mimetype)
  if (!format) {
    const error = new Error('The uploaded file is not a valid JPG, PNG, or WEBP image.')
    error.statusCode = 415
    error.code = 'INVALID_PROFILE_IMAGE'
    throw error
  }

  await fs.mkdir(catalogUploadsDirectory, { recursive: true, mode: 0o750 })
  const filename = `${randomUUID()}${format.extension}`
  const filePath = path.join(catalogUploadsDirectory, filename)
  await fs.writeFile(filePath, file.buffer, { flag: 'wx', mode: 0o640 })

  const previousUrl = req.customer.avatarUrl
  let data
  try {
    data = await prisma.user.update({
      where: { id: req.customer.id },
      data: { avatarUrl: getPublicImageUrl(filename) },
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
  } catch (error) {
    await fs.unlink(filePath).catch(() => {})
    throw error
  }

  if (previousUrl && previousUrl !== data.avatarUrl) {
    const previousMatch =
      /^\/api\/uploads\/catalog\/([0-9a-f-]+\.(?:jpg|png|webp))$/i.exec(previousUrl)
    if (previousMatch) {
      await fs.unlink(path.join(catalogUploadsDirectory, previousMatch[1])).catch(() => {})
    }
  }
  return res.status(201).json({ data: publicCustomer(data) })
}

async function removeAvatar(req, res) {
  const previousUrl = req.customer.avatarUrl
  const data = await prisma.user.update({
    where: { id: req.customer.id },
    data: { avatarUrl: null },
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

  if (previousUrl) {
    const previousMatch =
      /^\/api\/uploads\/catalog\/([0-9a-f-]+\.(?:jpg|png|webp))$/i.exec(previousUrl)
    if (previousMatch) {
      await fs.unlink(path.join(catalogUploadsDirectory, previousMatch[1])).catch(() => {})
    }
  }
  return res.json({ data: publicCustomer(data) })
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = getPasswordChangeFields(req.body)
  const user = await prisma.user.findUnique({
    where: { id: req.customer.id },
    select: { passwordHash: true },
  })
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    return res.status(401).json({
      error: {
        code: 'CURRENT_PASSWORD_INVALID',
        message: 'Your current password is incorrect.',
      },
    })
  }

  const passwordHash = await bcrypt.hash(newPassword, 12)
  await prisma.user.update({
    where: { id: req.customer.id },
    data: { passwordHash },
  })
  return res.json({ data: { passwordChanged: true } })
}

module.exports = {
  authRateLimit,
  changePassword,
  getCurrentCustomer,
  getPasswordChangeFields,
  login,
  logout,
  register,
  removeAvatar,
  updateProfile,
  updateAvatar,
}
