const { prisma } = require('../../config/database')
const { pagination, parseCategoryQuery } = require('../../utils/catalogQuery')

function invalid(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'CUSTOMER_NOT_FOUND' : 'INVALID_CUSTOMER_REQUEST'
  return error
}

function parseCustomerQuery(query) {
  const { page, limit, search } = parseCategoryQuery(query)
  const status = query.status
  if (status !== undefined && !['active', 'blocked'].includes(status)) {
    throw invalid('status must be active or blocked.')
  }
  return { page, limit, search, status }
}

function customerWhere({ search, status }) {
  return {
    roles: {
      some: { role: { key: 'CUSTOMER' } },
      none: { role: { key: 'ADMIN' } },
    },
    ...(status ? { isActive: status === 'active' } : {}),
    ...(search
      ? {
          OR: [
            { email: { contains: search } },
            { firstName: { contains: search } },
            { lastName: { contains: search } },
            { phone: { contains: search } },
          ],
        }
      : {}),
  }
}

function serializeCustomer(customer) {
  const { _count, orders, ...record } = customer
  return {
    ...record,
    orderCount: _count?.orders ?? orders?.length ?? 0,
    ...(orders
      ? {
          orders: orders.map((order) => ({
            ...order,
            grandTotal: Number(order.grandTotal.toString()),
          })),
        }
      : {}),
  }
}

async function listAdminCustomers(req, res) {
  const filters = parseCustomerQuery(req.query)
  const where = customerWhere(filters)
  const [customers, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        isActive: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.user.count({ where }),
  ])
  return res.json({
    data: customers.map(serializeCustomer),
    pagination: pagination(filters.page, filters.limit, total),
  })
}

async function getAdminCustomer(req, res) {
  const customer = await prisma.user.findFirst({
    where: {
      id: req.params.id,
      ...customerWhere({}),
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      createdAt: true,
      addresses: {
        orderBy: [{ isDefaultShipping: 'desc' }, { createdAt: 'desc' }],
      },
      orders: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          currency: true,
          grandTotal: true,
          createdAt: true,
        },
      },
      _count: { select: { orders: true } },
    },
  })
  if (!customer) throw invalid('Customer not found.', 404)
  return res.json({ data: serializeCustomer(customer) })
}

async function updateAdminCustomerStatus(req, res) {
  if (
    !req.body ||
    typeof req.body !== 'object' ||
    Array.isArray(req.body) ||
    typeof req.body.isActive !== 'boolean'
  ) {
    throw invalid('isActive must be a boolean.')
  }

  const where = {
    id: req.params.id,
    ...customerWhere({}),
  }
  const customer = await prisma.user.findFirst({
    where,
    select: { id: true },
  })
  if (!customer) throw invalid('Customer not found.', 404)

  const updated = await prisma.user.update({
    where: { id: customer.id },
    data: { isActive: req.body.isActive },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      createdAt: true,
      _count: { select: { orders: true } },
    },
  })
  return res.json({ data: serializeCustomer(updated) })
}

module.exports = {
  getAdminCustomer,
  listAdminCustomers,
  parseCustomerQuery,
  updateAdminCustomerStatus,
}
