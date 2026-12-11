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
  const countryCode = text(
    body.countryCode === undefined ? 'GB' : body.countryCode,
    'countryCode',
    2,
    true,
  )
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

async function lockCustomerAddresses(transaction, userId) {
  await transaction.$queryRaw`
    SELECT id FROM \`User\` WHERE id = ${userId} FOR UPDATE
  `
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
    await lockCustomerAddresses(transaction, req.customer.id)
    const addressCount = await transaction.address.count({
      where: { userId: req.customer.id },
    })
    const isDefaultShipping = data.isDefaultShipping || addressCount === 0
    if (isDefaultShipping) {
      await transaction.address.updateMany({
        where: { userId: req.customer.id, isDefaultShipping: true },
        data: { isDefaultShipping: false },
      })
    }
    return transaction.address.create({
      data: { ...data, isDefaultShipping, userId: req.customer.id },
    })
  })
  return res.status(201).json({ data: address })
}

async function updateCustomerAddress(req, res) {
  const data = parseAddress(req.body)
  const address = await prisma.$transaction(async (transaction) => {
<<<<<<< HEAD
    await lockCustomerAddresses(transaction, req.customer.id)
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
    if (data.isDefaultShipping) {
      await transaction.address.updateMany({
        where: { userId: req.customer.id, isDefaultShipping: true },
        data: { isDefaultShipping: false },
      })
    }
    let updated = await transaction.address.update({
      where: { id: existing.id },
      data,
    })
    if (existing.isDefaultShipping && !data.isDefaultShipping) {
      const replacement = await transaction.address.findFirst({
        where: { userId: req.customer.id, id: { not: existing.id } },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      })
      if (replacement) {
        await transaction.address.update({
          where: { id: replacement.id },
          data: { isDefaultShipping: true },
        })
      } else {
        updated = await transaction.address.update({
          where: { id: existing.id },
          data: { isDefaultShipping: true },
        })
      }
    } else if (!data.isDefaultShipping) {
      const defaultCount = await transaction.address.count({
        where: { userId: req.customer.id, isDefaultShipping: true },
      })
      if (!defaultCount) {
        return transaction.address.update({
          where: { id: existing.id },
          data: { isDefaultShipping: true },
        })
      }
    }
    return updated
  })
  return res.json({ data: address })
}

async function setDefaultCustomerAddress(req, res) {
  const address = await prisma.$transaction(async (transaction) => {
    await lockCustomerAddresses(transaction, req.customer.id)
=======
>>>>>>> origin/logi-work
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
<<<<<<< HEAD
    await transaction.address.updateMany({
      where: { userId: req.customer.id, isDefaultShipping: true },
      data: { isDefaultShipping: false },
    })
    return transaction.address.update({
      where: { id: existing.id },
      data: { isDefaultShipping: true },
=======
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
>>>>>>> origin/logi-work
    })
  })
  return res.json({ data: address })
}

async function deleteCustomerAddress(req, res) {
<<<<<<< HEAD
  const result = await prisma.$transaction(async (transaction) => {
    await lockCustomerAddresses(transaction, req.customer.id)
=======
  const deleted = await prisma.$transaction(async (transaction) => {
>>>>>>> origin/logi-work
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
<<<<<<< HEAD
        orderBy: { createdAt: 'asc' },
=======
        orderBy: { createdAt: 'desc' },
>>>>>>> origin/logi-work
        select: { id: true },
      })
      if (nextAddress) {
        await transaction.address.update({
          where: { id: nextAddress.id },
          data: { isDefaultShipping: true },
        })
      }
    }
<<<<<<< HEAD
    return { deleted: true, id: existing.id }
  })
  return res.json({ data: result })
=======
    return existing
  })
  return res.json({ data: { id: deleted.id, deleted: true } })
>>>>>>> origin/logi-work
}

module.exports = {
  createCustomerAddress,
  deleteCustomerAddress,
<<<<<<< HEAD
  lockCustomerAddresses,
  listCustomerAddresses,
  parseAddress,
  setDefaultCustomerAddress,
=======
  listCustomerAddresses,
  parseAddress,
>>>>>>> origin/logi-work
  updateCustomerAddress,
}
