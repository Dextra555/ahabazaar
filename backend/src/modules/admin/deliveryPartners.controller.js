const bcrypt = require('bcrypt')
const { prisma } = require('../../config/database')
const {
  activeDeliveryStatuses,
  deliveryError,
} = require('../delivery/deliveryStatus')

const partnerFields = {
  id: true,
  name: true,
  email: true,
  phone: true,
  profileImageUrl: true,
  address: true,
  vehicleType: true,
  vehicleNumber: true,
  accountStatus: true,
  availabilityStatus: true,
  createdAt: true,
  updatedAt: true,
}

function requiredText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw deliveryError(`${field} is required and must be no longer than ${maxLength} characters.`)
  }
  return value.trim()
}

function optionalText(value, field, maxLength) {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    throw deliveryError(`${field} must be no longer than ${maxLength} characters.`)
  }
  return value.trim() || null
}

function validateEmail(value) {
  const email = requiredText(value, 'email', 191).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw deliveryError('Enter a valid email address.')
  }
  return email
}

function validatePhone(value) {
  const phone = requiredText(value, 'phone', 32)
  if (!/^[+()0-9 .-]{5,32}$/.test(phone)) {
    throw deliveryError('Enter a valid phone number.')
  }
  return phone
}

function validateProfileImage(value) {
  const imageUrl = optionalText(value, 'profileImageUrl', 2048)
  if (imageUrl === undefined || imageUrl === null) return imageUrl
  if (!/^\/api\/uploads\/catalog\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(imageUrl)) {
    throw deliveryError('profileImageUrl must reference an uploaded JPG, PNG, or WEBP image.')
  }
  return imageUrl
}

function validateStatus(value, field, values) {
  if (!values.includes(value)) {
    throw deliveryError(`${field} is not valid.`)
  }
  return value
}

function validatePassword(value, required) {
  if (value === undefined && !required) return undefined
  if (typeof value !== 'string' || value.length < 8 || value.length > 200) {
    throw deliveryError('Password must be between 8 and 200 characters.')
  }
  return value
}

function mapPartner(partner) {
  return partner
}

function translateUniqueError(error) {
  if (error?.code === 'P2002') {
    throw deliveryError('A delivery partner with this email already exists.', 409)
  }
  throw error
}

async function listDeliveryPartners(req, res) {
  const availableOnly = req.query.available === 'true'
  const partners = await prisma.deliveryPartner.findMany({
    where: {
      accountStatus: availableOnly ? 'ACTIVE' : { in: ['ACTIVE', 'INACTIVE'] },
      ...(availableOnly ? { availabilityStatus: 'AVAILABLE' } : {}),
    },
    select: partnerFields,
    orderBy: [{ availabilityStatus: 'asc' }, { name: 'asc' }],
    take: 200,
  })
  return res.json({ data: partners.map(mapPartner) })
}

async function getDeliveryPartner(req, res) {
  const partner = await prisma.deliveryPartner.findUnique({
    where: { id: req.params.id },
    select: partnerFields,
  })
  if (!partner) throw deliveryError('Delivery partner not found.', 404)
  return res.json({ data: mapPartner(partner) })
}

async function createDeliveryPartner(req, res) {
  const body = req.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw deliveryError('Request body must be an object.')
  }
  const password = validatePassword(body.password, true)
  const accountStatus = body.accountStatus === undefined
    ? 'ACTIVE'
    : validateStatus(body.accountStatus, 'accountStatus', ['ACTIVE', 'INACTIVE'])
  const availabilityStatus = body.availabilityStatus === undefined
    ? 'AVAILABLE'
    : validateStatus(body.availabilityStatus, 'availabilityStatus', ['AVAILABLE', 'OFFLINE'])
  try {
    const partner = await prisma.deliveryPartner.create({
      data: {
        name: requiredText(body.name, 'name', 150),
        email: validateEmail(body.email),
        phone: validatePhone(body.phone),
        passwordHash: await bcrypt.hash(password, 12),
        profileImageUrl: validateProfileImage(body.profileImageUrl) || null,
        address: optionalText(body.address, 'address', 2000) || null,
        vehicleType: optionalText(body.vehicleType, 'vehicleType', 80) || null,
        vehicleNumber: optionalText(body.vehicleNumber, 'vehicleNumber', 50) || null,
        accountStatus,
        availabilityStatus: accountStatus === 'ACTIVE' ? availabilityStatus : 'OFFLINE',
      },
      select: partnerFields,
    })
    return res.status(201).json({ data: mapPartner(partner) })
  } catch (error) {
    translateUniqueError(error)
  }
}

async function updateDeliveryPartner(req, res) {
  const body = req.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw deliveryError('Request body must be an object.')
  }
  const data = {}
  if (body.name !== undefined) data.name = requiredText(body.name, 'name', 150)
  if (body.email !== undefined) data.email = validateEmail(body.email)
  if (body.phone !== undefined) data.phone = validatePhone(body.phone)
  if (body.profileImageUrl !== undefined) data.profileImageUrl = validateProfileImage(body.profileImageUrl)
  if (body.address !== undefined) data.address = optionalText(body.address, 'address', 2000)
  if (body.vehicleType !== undefined) data.vehicleType = optionalText(body.vehicleType, 'vehicleType', 80)
  if (body.vehicleNumber !== undefined) data.vehicleNumber = optionalText(body.vehicleNumber, 'vehicleNumber', 50)
  if (body.accountStatus !== undefined) {
    data.accountStatus = validateStatus(body.accountStatus, 'accountStatus', ['ACTIVE', 'INACTIVE'])
  }
  if (body.availabilityStatus !== undefined) {
    data.availabilityStatus = validateStatus(body.availabilityStatus, 'availabilityStatus', ['AVAILABLE', 'OFFLINE'])
  }
  if (body.password !== undefined) {
    data.passwordHash = await bcrypt.hash(validatePassword(body.password, false), 12)
  }
  if (!Object.keys(data).length) throw deliveryError('Provide at least one field to update.')

  const current = await prisma.deliveryPartner.findUnique({
    where: { id: req.params.id },
    select: { id: true, accountStatus: true },
  })
  if (!current || current.accountStatus === 'DELETED') {
    throw deliveryError('Delivery partner not found.', 404)
  }
  if (
    data.accountStatus === 'INACTIVE' ||
    data.availabilityStatus === 'OFFLINE' ||
    data.availabilityStatus === 'AVAILABLE'
  ) {
    const activeCount = await prisma.deliveryAssignment.count({
      where: {
        deliveryPartnerId: current.id,
        status: { in: activeDeliveryStatuses },
      },
    })
    if (activeCount) {
      throw deliveryError('Availability is managed automatically while the partner has an active order.', 409)
    }
  }
  if (data.accountStatus === 'INACTIVE') data.availabilityStatus = 'OFFLINE'
  try {
    const partner = await prisma.deliveryPartner.update({
      where: { id: current.id },
      data,
      select: partnerFields,
    })
    return res.json({ data: mapPartner(partner) })
  } catch (error) {
    translateUniqueError(error)
  }
}

async function deleteDeliveryPartner(req, res) {
  const partner = await prisma.deliveryPartner.findUnique({
    where: { id: req.params.id },
    select: { id: true, accountStatus: true },
  })
  if (!partner || partner.accountStatus === 'DELETED') {
    throw deliveryError('Delivery partner not found.', 404)
  }
  const activeCount = await prisma.deliveryAssignment.count({
    where: {
      deliveryPartnerId: partner.id,
      status: { in: activeDeliveryStatuses },
    },
  })
  if (activeCount) {
    throw deliveryError('Reassign or complete the partner’s active orders before deleting this account.', 409)
  }
  await prisma.deliveryPartner.update({
    where: { id: partner.id },
    data: { accountStatus: 'DELETED', availabilityStatus: 'OFFLINE', profileImageUrl: null },
  })
  return res.json({ data: { deleted: true } })
}

async function assignDeliveryPartner(req, res) {
  const body = req.body
  const partnerId = requiredText(body?.partnerId, 'partnerId', 30)
  const earningsInput = body?.earningsAmount
  const earningsText = typeof earningsInput === 'number' ? String(earningsInput) : earningsInput
  const earnings = Number(earningsText)
  if (
    typeof earningsText !== 'string' ||
    !/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(earningsText) ||
    !Number.isFinite(earnings) ||
    earnings > 9999999.99
  ) {
    throw deliveryError('earningsAmount must be a non-negative amount with at most two decimal places.')
  }
  try {
    const assignment = await prisma.$transaction(async (transaction) => {
      const [order, partner] = await Promise.all([
        transaction.order.findUnique({
          where: { id: req.params.id },
          include: { payments: { select: { provider: true } } },
        }),
        transaction.deliveryPartner.findFirst({
          where: { id: partnerId, accountStatus: 'ACTIVE' },
        }),
      ])
      if (!order) throw deliveryError('Order not found.', 404)
      if (!partner) throw deliveryError('Active delivery partner not found.', 404)
      if (!['PROCESSING', 'SHIPPED'].includes(order.status)) {
        throw deliveryError('Only processing or shipped orders can be assigned for delivery.', 409)
      }
      const isCod = order.payments.some((payment) => payment.provider === 'cash_on_delivery')
      if (order.paymentStatus !== 'CAPTURED' && !(isCod && order.paymentStatus === 'PENDING')) {
        throw deliveryError('Payment must be captured before assigning this order.', 409)
      }

      const existing = await transaction.deliveryAssignment.findUnique({
        where: { orderId: order.id },
      })
      if (existing && ['DELIVERED', 'CANCELLED'].includes(existing.status)) {
        throw deliveryError('A completed or cancelled delivery cannot be reassigned.', 409)
      }
      if (existing?.deliveryPartnerId === partner.id && existing.status !== 'FAILED') {
        throw deliveryError('This order is already assigned to that delivery partner.', 409)
      }
      if (
        partner.availabilityStatus !== 'AVAILABLE' &&
        existing?.deliveryPartnerId !== partner.id
      ) {
        throw deliveryError('Choose an available delivery partner.', 409)
      }

      const partnerAvailability = await transaction.deliveryPartner.updateMany({
        where: {
          id: partner.id,
          accountStatus: 'ACTIVE',
          availabilityStatus: 'AVAILABLE',
        },
        data: { availabilityStatus: 'BUSY' },
      })
      if (partnerAvailability.count !== 1) {
        throw deliveryError('This delivery partner is no longer available. Reload and choose another.', 409)
      }

      const now = new Date()
      let savedAssignment
      if (existing) {
        const update = await transaction.deliveryAssignment.updateMany({
          where: {
            id: existing.id,
            deliveryPartnerId: existing.deliveryPartnerId,
            status: existing.status,
          },
          data: {
            deliveryPartnerId: partner.id,
            assignedByAdminId: req.admin.id,
            status: 'ASSIGNED',
            earningsAmount: earnings.toFixed(2),
            assignedAt: now,
            acceptedAt: null,
            pickedUpAt: null,
            outForDeliveryAt: null,
            deliveredAt: null,
            failedAt: null,
            failureReason: null,
          },
        })
        if (!update.count) {
          throw deliveryError('This order assignment changed while being saved. Reload and try again.', 409)
        }
        await transaction.deliveryStatusHistory.create({
          data: {
            assignmentId: existing.id,
            orderId: order.id,
            deliveryPartnerId: partner.id,
            changedByAdminId: req.admin.id,
            fromStatus: existing.status,
            toStatus: 'ASSIGNED',
            reason: 'Reassigned by administrator.',
          },
        })
        if (existing.deliveryPartnerId !== partner.id) {
          const previousActive = await transaction.deliveryAssignment.count({
            where: {
              id: { not: existing.id },
              deliveryPartnerId: existing.deliveryPartnerId,
              status: { in: activeDeliveryStatuses },
            },
          })
          await transaction.deliveryPartner.update({
            where: { id: existing.deliveryPartnerId },
            data: { availabilityStatus: previousActive ? 'BUSY' : 'AVAILABLE' },
          })
        }
        savedAssignment = await transaction.deliveryAssignment.findUnique({
          where: { id: existing.id },
        })
      } else {
        savedAssignment = await transaction.deliveryAssignment.create({
          data: {
            orderId: order.id,
            deliveryPartnerId: partner.id,
            assignedByAdminId: req.admin.id,
            status: 'ASSIGNED',
            earningsAmount: earnings.toFixed(2),
            assignedAt: now,
          },
        })
        await transaction.deliveryStatusHistory.create({
          data: {
            assignmentId: savedAssignment.id,
            orderId: order.id,
            deliveryPartnerId: partner.id,
            changedByAdminId: req.admin.id,
            toStatus: 'ASSIGNED',
          },
        })
      }
      return transaction.deliveryAssignment.findUnique({
        where: { id: savedAssignment.id },
        include: {
          deliveryPartner: { select: { id: true, name: true, phone: true } },
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      })
    })
    return res.json({ data: assignment })
  } catch (error) {
    if (error?.code === 'P2002') {
      throw deliveryError('This order already has a delivery assignment. Reload and try again.', 409)
    }
    throw error
  }
}

module.exports = {
  assignDeliveryPartner,
  createDeliveryPartner,
  deleteDeliveryPartner,
  getDeliveryPartner,
  listDeliveryPartners,
  updateDeliveryPartner,
}
