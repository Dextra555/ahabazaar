const { prisma } = require('../../config/database')
const { pagination, parseCategoryQuery } = require('../../utils/catalogQuery')

function invalid(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'VENDOR_NOT_FOUND' : 'INVALID_VENDOR_REQUEST'
  return error
}

function parseVendorQuery(query) {
  const { page, limit, search } = parseCategoryQuery(query)
  if (query.status !== undefined && !['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(query.status)) {
    throw invalid('status must be PENDING, APPROVED, REJECTED, or SUSPENDED.')
  }
  return { page, limit, search, status: query.status }
}

function serializeVendor(vendor) {
  return {
    id: vendor.id,
    userId: vendor.userId,
    businessName: vendor.businessName,
    description: vendor.description,
    website: vendor.website,
    addressLine1: vendor.addressLine1,
    addressLine2: vendor.addressLine2,
    city: vendor.city,
    region: vendor.region,
    postalCode: vendor.postalCode,
    countryCode: vendor.countryCode,
    status: vendor.status,
    rejectionReason: vendor.rejectionReason,
    suspendedReason: vendor.suspendedReason,
    reviewedAt: vendor.reviewedAt,
    createdAt: vendor.createdAt,
    updatedAt: vendor.updatedAt,
    user: vendor.user
      ? {
          id: vendor.user.id,
          email: vendor.user.email,
          firstName: vendor.user.firstName,
          lastName: vendor.user.lastName,
          phone: vendor.user.phone,
          isActive: vendor.user.isActive,
          createdAt: vendor.user.createdAt,
        }
      : null,
  }
}

async function listAdminVendors(req, res) {
  const filters = parseVendorQuery(req.query)
  const where = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.search
      ? {
          OR: [
            { businessName: { contains: filters.search } },
            { user: { is: { email: { contains: filters.search } } } },
            { user: { is: { firstName: { contains: filters.search } } } },
            { user: { is: { lastName: { contains: filters.search } } } },
            { user: { is: { phone: { contains: filters.search } } } },
          ],
        }
      : {}),
  }
  const [vendors, total] = await prisma.$transaction([
    prisma.vendor.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            isActive: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.vendor.count({ where }),
  ])
  return res.json({
    data: vendors.map(serializeVendor),
    pagination: pagination(filters.page, filters.limit, total),
  })
}

async function getAdminVendor(req, res) {
  const vendor = await prisma.vendor.findUnique({
    where: { id: req.params.id },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      },
    },
  })
  if (!vendor) throw invalid('Vendor not found.', 404)
  return res.json({ data: serializeVendor(vendor) })
}

async function updateAdminVendorStatus(req, res) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw invalid('Request body must be an object.')
  }
  if ('userId' in req.body) {
    throw invalid('userId cannot be changed.')
  }
  const status = req.body.status
  if (!['APPROVED', 'REJECTED', 'SUSPENDED'].includes(status)) {
    throw invalid('status must be APPROVED, REJECTED, or SUSPENDED.')
  }
  const rejectionReason =
    status === 'REJECTED'
      ? typeof req.body.rejectionReason === 'string'
        ? req.body.rejectionReason.trim()
        : ''
      : null
  const suspendedReason =
    status === 'SUSPENDED'
      ? typeof req.body.suspendedReason === 'string'
        ? req.body.suspendedReason.trim()
        : ''
      : null
  if (status === 'REJECTED' && (!rejectionReason || rejectionReason.length > 1000)) {
    throw invalid('rejectionReason is required and must be no longer than 1000 characters.')
  }
  if (status === 'SUSPENDED' && (!suspendedReason || suspendedReason.length > 1000)) {
    throw invalid('suspendedReason is required and must be no longer than 1000 characters.')
  }

  const vendor = await prisma.vendor.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  })
  if (!vendor) throw invalid('Vendor not found.', 404)

  const updated = await prisma.vendor.update({
    where: { id: vendor.id },
    data: {
      status,
      rejectionReason:
        status === 'APPROVED' ? null : status === 'REJECTED' ? rejectionReason : null,
      suspendedReason:
        status === 'APPROVED' ? null : status === 'SUSPENDED' ? suspendedReason : null,
      reviewedByUserId: req.admin.id,
      reviewedAt: new Date(),
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      },
    },
  })
  return res.json({ data: serializeVendor(updated) })
}

module.exports = {
  getAdminVendor,
  listAdminVendors,
  parseVendorQuery,
  updateAdminVendorStatus,
}
