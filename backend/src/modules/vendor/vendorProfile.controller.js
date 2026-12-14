const { prisma } = require('../../config/database')
const { publicVendor } = require('./vendorAuth.controller')

function invalid(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_VENDOR_PROFILE'
  return error
}

function parseProfile(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('Profile input must be an object.')
  }
  if ('userId' in body || 'status' in body || 'approvedAt' in body) {
    throw invalid('userId and vendor status cannot be changed through profile updates.')
  }

  const profileFields = {}
  const userFields = {}
  for (const [key, maximumLength] of [
    ['businessName', 191],
    ['description', 5000],
    ['website', 2048],
    ['addressLine1', 255],
    ['addressLine2', 255],
    ['city', 100],
    ['region', 100],
    ['postalCode', 24],
  ]) {
    if (body[key] === undefined) continue
    if (body[key] === null) {
      if (key === 'businessName') {
        throw invalid('businessName is required.')
      }
      profileFields[key] = null
      continue
    }
    if (typeof body[key] !== 'string' || body[key].length > maximumLength) {
      throw invalid(`${key} must be a string no longer than ${maximumLength} characters.`)
    }
    profileFields[key] = body[key].trim() || null
  }

  if (body.countryCode !== undefined) {
    if (typeof body.countryCode !== 'string' || !/^[A-Za-z]{2}$/.test(body.countryCode)) {
      throw invalid('countryCode must contain two letters.')
    }
    profileFields.countryCode = body.countryCode.toUpperCase()
  }
  for (const [key, maximumLength] of [
    ['firstName', 100],
    ['lastName', 100],
    ['phone', 32],
  ]) {
    if (body[key] === undefined) continue
    if (typeof body[key] !== 'string' || body[key].length > maximumLength) {
      throw invalid(`${key} must be a string no longer than ${maximumLength} characters.`)
    }
    userFields[key] = body[key].trim() || null
  }
  if (!Object.keys(profileFields).length && !Object.keys(userFields).length) {
    throw invalid('Provide at least one profile field.')
  }
  if (profileFields.businessName === null) {
    throw invalid('businessName is required.')
  }
  return { profileFields, userFields }
}

async function getVendorProfile(req, res) {
  return res.json({ data: publicVendor(req.vendor) })
}

async function updateVendorProfile(req, res) {
  const { profileFields, userFields } = parseProfile(req.body)
  const user = await prisma.$transaction(async (transaction) => {
    await transaction.vendor.update({
      where: { userId: req.vendor.id },
      data: profileFields,
    })
    if (Object.keys(userFields).length) {
      await transaction.user.update({
        where: { id: req.vendor.id },
        data: userFields,
      })
    }
    return transaction.user.findUnique({
      where: { id: req.vendor.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        vendorProfile: true,
      },
    })
  })
  return res.json({ data: publicVendor(user) })
}

module.exports = {
  getVendorProfile,
  parseProfile,
  updateVendorProfile,
}
