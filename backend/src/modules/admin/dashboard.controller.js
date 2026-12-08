const { Prisma } = require('@prisma/client')
const { prisma } = require('../../config/database')
const { getInventorySummary } = require('./inventory.controller')

const salesPeriods = new Set(['daily', 'weekly', 'monthly'])
const orderStatuses = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
]
const productStatuses = ['DRAFT', 'ACTIVE', 'ARCHIVED']

function invalidQuery(message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'INVALID_DASHBOARD_QUERY'
  return error
}

function parseSalesPeriod(value) {
  if (value === undefined) return 'monthly'
  if (typeof value !== 'string' || !salesPeriods.has(value)) {
    throw invalidQuery('period must be daily, weekly, or monthly.')
  }
  return value
}

function formatBucketLabel(date, period) {
  const options =
    period === 'monthly'
      ? { month: 'short', year: '2-digit', timeZone: 'UTC' }
      : { day: '2-digit', month: 'short', timeZone: 'UTC' }
  const label = new Intl.DateTimeFormat('en-GB', options).format(date)
  return period === 'weekly' ? `Week of ${label}` : label
}

function createBuckets(period, now = new Date()) {
  const currentDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  )
  let dates

  if (period === 'daily') {
    dates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(currentDay)
      date.setUTCDate(date.getUTCDate() - 6 + index)
      return date
    })
  } else if (period === 'weekly') {
    const currentMonday = new Date(currentDay)
    currentMonday.setUTCDate(
      currentMonday.getUTCDate() - ((currentMonday.getUTCDay() + 6) % 7),
    )
    dates = Array.from({ length: 8 }, (_, index) => {
      const date = new Date(currentMonday)
      date.setUTCDate(date.getUTCDate() - 49 + index * 7)
      return date
    })
  } else {
    dates = Array.from({ length: 12 }, (_, index) =>
      new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth() - 11 + index,
          1,
        ),
      ),
    )
  }

  return dates.map((date) => ({
    key: date.toISOString().slice(0, 10),
    label: formatBucketLabel(date, period),
    date,
  }))
}

function bucketExpression(period) {
  if (period === 'daily') {
    return Prisma.sql`DATE_FORMAT(o.createdAt, '%Y-%m-%d')`
  }
  if (period === 'weekly') {
    return Prisma.sql`DATE_FORMAT(DATE_SUB(DATE(o.createdAt), INTERVAL WEEKDAY(o.createdAt) DAY), '%Y-%m-%d')`
  }
  return Prisma.sql`DATE_FORMAT(o.createdAt, '%Y-%m-01')`
}

async function getOrderBuckets(period, startDate) {
  const expression = bucketExpression(period)
  return prisma.$queryRaw(Prisma.sql`
    SELECT
      ${expression} AS bucket,
      COUNT(*) AS orderCount,
      COALESCE(
        SUM(
          CASE
            WHEN o.paymentStatus = 'CAPTURED' AND o.currency = 'GBP'
            THEN o.grandTotal
            ELSE 0
          END
        ),
        0
      ) AS revenue
    FROM \`Order\` o
    WHERE o.createdAt >= ${startDate}
    GROUP BY bucket
    ORDER BY bucket ASC
  `)
}

function mapBucketRows(buckets, rows) {
  const rowsByBucket = new Map(
    rows.map((row) => [String(row.bucket).slice(0, 10), row]),
  )
  return buckets.map((bucket) => {
    const row = rowsByBucket.get(bucket.key)
    return {
      key: bucket.key,
      label: bucket.label,
      orderCount: row ? Number(row.orderCount) : 0,
      revenue: row ? Number(row.revenue.toString()) : 0,
    }
  })
}

function mapStatusCounts(statuses, rows) {
  const counts = new Map(
    rows.map((row) => [row.status, Number(row._count._all)]),
  )
  return statuses.map((status) => ({
    status,
    count: counts.get(status) || 0,
  }))
}

async function getAdminDashboard(req, res) {
  const period = parseSalesPeriod(req.query.period)
  const now = new Date()
  const salesBuckets = createBuckets(period, now)
  const revenueBuckets = createBuckets('monthly', now)
  const customerWhere = {
    isActive: true,
    roles: {
      some: { role: { key: 'CUSTOMER' } },
      none: { role: { key: 'ADMIN' } },
    },
  }

  const salesRowsPromise = getOrderBuckets(period, salesBuckets[0].date)
  const revenueRowsPromise =
    period === 'monthly'
      ? salesRowsPromise
      : getOrderBuckets('monthly', revenueBuckets[0].date)

  const [
    totalProducts,
    activeProducts,
    totalCategories,
    totalOrders,
    pendingOrders,
    totalCustomers,
    activeCampaigns,
    inventorySummary,
    revenueAggregate,
    orderStatusRows,
    productStatusRows,
    salesRows,
    revenueRows,
    recentOrders,
    recentProducts,
    topSellingRows,
    recentCustomers,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { status: 'ACTIVE' } }),
    prisma.category.count(),
    prisma.order.count(),
    prisma.order.count({ where: { status: 'PENDING' } }),
    prisma.user.count({ where: customerWhere }),
    prisma.homepageCampaign.count({
      where: {
        enabled: true,
        startsAt: { lte: now },
        endsAt: { gte: now },
      },
    }),
    getInventorySummary(),
    prisma.order.aggregate({
      where: { paymentStatus: 'CAPTURED', currency: 'GBP' },
      _sum: { grandTotal: true },
    }),
    prisma.order.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.product.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    salesRowsPromise,
    revenueRowsPromise,
    prisma.order.findMany({
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        currency: true,
        grandTotal: true,
        customerEmail: true,
        createdAt: true,
        user: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    prisma.product.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        createdAt: true,
        images: {
          where: { variantId: null },
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
          select: { url: true },
        },
        variants: {
          where: { isActive: true },
          orderBy: { price: 'asc' },
          take: 1,
          select: { price: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    prisma.$queryRaw`
      SELECT
        COALESCE(p.id, CONCAT('snapshot:', oi.productName)) AS productId,
        COALESCE(p.name, oi.productName) AS productName,
        SUM(oi.quantity) AS quantity,
        (
          SELECT image.url
          FROM ProductImage image
          WHERE image.productId = p.id AND image.variantId IS NULL
          ORDER BY image.isPrimary DESC, image.sortOrder ASC
          LIMIT 1
        ) AS imageUrl
      FROM OrderItem oi
      INNER JOIN \`Order\` o ON o.id = oi.orderId
      LEFT JOIN ProductVariant v ON v.id = oi.variantId
      LEFT JOIN Product p ON p.id = v.productId
      WHERE o.status NOT IN ('CANCELLED', 'REFUNDED')
      GROUP BY p.id, p.name, oi.productName
      ORDER BY SUM(oi.quantity) DESC, productName ASC
      LIMIT 5
    `,
    prisma.user.findMany({
      where: customerWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
  ])

  return res.json({
    data: {
      generatedAt: now,
      salesPeriod: period,
      stats: {
        totalProducts,
        activeProducts,
        totalCategories,
        totalOrders,
        pendingOrders,
        totalCustomers,
        activeCampaigns,
        lowStockVariants: inventorySummary.lowStockVariants,
        outOfStockVariants: inventorySummary.outOfStockVariants,
        totalRevenue: Number(revenueAggregate._sum.grandTotal?.toString() || 0),
        revenueCurrency: 'GBP',
      },
      salesOverview: mapBucketRows(salesBuckets, salesRows),
      ordersOverview: mapStatusCounts(orderStatuses, orderStatusRows),
      productOverview: mapStatusCounts(productStatuses, productStatusRows),
      revenueAnalytics: mapBucketRows(revenueBuckets, revenueRows).map(
        ({ key, label, revenue }) => ({ key, label, revenue }),
      ),
      recentOrders: recentOrders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        currency: order.currency,
        grandTotal: Number(order.grandTotal.toString()),
        customerEmail: order.customerEmail,
        customerName: [order.user.firstName, order.user.lastName]
          .filter(Boolean)
          .join(' '),
        createdAt: order.createdAt,
      })),
      recentProducts: recentProducts.map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        status: product.status,
        imageUrl: product.images[0]?.url || null,
        price: product.variants[0]
          ? Number(product.variants[0].price.toString())
          : null,
        createdAt: product.createdAt,
      })),
      topSellingProducts: topSellingRows.map((product) => ({
        id: product.productId,
        name: product.productName,
        quantity: Number(product.quantity),
        imageUrl: product.imageUrl,
      })),
      recentCustomers: recentCustomers.map((customer) => ({
        id: customer.id,
        name: [customer.firstName, customer.lastName].filter(Boolean).join(' '),
        email: customer.email,
        createdAt: customer.createdAt,
      })),
    },
  })
}

module.exports = {
  createBuckets,
  getAdminDashboard,
  parseSalesPeriod,
}
