const { prisma } = require('../../config/database')

function invalid(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_ADDRESS'
  return error
}

function text(value, field, maximumLength, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) throw invalid(`${field} is required.`)
    return null
  }
  if (typeof value !== 'string' || value.trim().length > maximumLength) {
    throw invalid(`${field} must be a string no longer than ${maximumLength} characters.`)
  }
  const result = value.trim()
  if (required && !result) throw invalid(`${field} is required.`)
  return result || null
}

function parseAddress(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('Address input must be an object.')
  }
  const countryCode = text(body.countryCode || 'GB', 'countryCode', 2, true)
  if (!/^[A-Za-z]{2}$/.test(countryCode)) {
    throw invalid('countryCode must contain two letters.')
  }
  if (body.isDefaultShipping !== undefined && typeof body.isDefaultShipping !== 'boolean') {
    throw invalid('isDefaultShipping must be a boolean.')
  }
  return {
    label: text(body.label, 'label', 100),
    recipientName: text(body.recipientName, 'recipientName', 150, true),
    phone: text(body.phone, 'phone', 32),
    line1: text(body.line1, 'line1', 255, true),
    line2: text(body.line2, 'line2', 255),
    city: text(body.city, 'city', 100, true),
    region: text(body.region, 'region', 100),
    postalCode: text(body.postalCode, 'postalCode', 24, true),
    countryCode: countryCode.toUpperCase(),
    isDefaultShipping: body.isDefaultShipping === true,
  }
}

async function listCustomerAddresses(req, res) {
  const addresses = await prisma.address.findMany({
    where: { userId: req.customer.id },
    orderBy: [{ isDefaultShipping: 'desc' }, { createdAt: 'desc' }],
  })
  return res.json({ data: addresses })
}

async function createCustomerAddress(req, res) {
  const data = parseAddress(req.body)
  const address = await prisma.$transaction(async (transaction) => {
    if (data.isDefaultShipping) {
      await transaction.address.updateMany({
        where: { userId: req.customer.id, isDefaultShipping: true },
        data: { isDefaultShipping: false },
      })
    }
    return transaction.address.create({
      data: { ...data, userId: req.customer.id },
    })
  })
  return res.status(201).json({ data: address })
}

async function updateCustomerAddress(req, res) {
  const data = parseAddress(req.body)
  const address = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.address.findFirst({
      where: { id: req.params.id, userId: req.customer.id },
      select: { id: true },
    })
    if (!existing) {
      const error = new Error('Address not found.')
      error.statusCode = 404
      error.code = 'ADDRESS_NOT_FOUND'
      throw error
    }
    if (data.isDefaultShipping) {
      await transaction.address.updateMany({
        where: {
          userId: req.customer.id,
          isDefaultShipping: true,
          id: { not: existing.id },
        },
        data: { isDefaultShipping: false },
      })
    }
    return transaction.address.update({
      where: { id: existing.id },
      data,
    })
  })
  return res.json({ data: address })
}

async function deleteCustomerAddress(req, res) {
  const deleted = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.address.findFirst({
      where: { id: req.params.id, userId: req.customer.id },
      select: { id: true, isDefaultShipping: true },
    })
    if (!existing) {
      const error = new Error('Address not found.')
      error.statusCode = 404
      error.code = 'ADDRESS_NOT_FOUND'
      throw error
    }
    await transaction.address.delete({ where: { id: existing.id } })
    if (existing.isDefaultShipping) {
      const nextAddress = await transaction.address.findFirst({
        where: { userId: req.customer.id },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      })
      if (nextAddress) {
        await transaction.address.update({
          where: { id: nextAddress.id },
          data: { isDefaultShipping: true },
        })
      }
    }
    return existing
  })
  return res.json({ data: { id: deleted.id, deleted: true } })
}

module.exports = {
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
  parseAddress,
  updateCustomerAddress,
}
