const { prisma } = require('../../config/database')
const {
  isPublicProduct,
  publicProductWhere,
} = require('../../utils/productVisibility')

function invalid(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'WISHLIST_ITEM_NOT_FOUND' : 'INVALID_WISHLIST_REQUEST'
  return error
}

function parseVariantId(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 30) {
    throw invalid('variantId is required.')
  }
  return value.trim()
}

const wishlistInclude = {
  items: {
    orderBy: { createdAt: 'desc' },
    include: {
      variant: {
        include: {
          inventory: true,
          product: {
            include: {
              vendor: {
                select: {
                  status: true,
                  user: { select: { isActive: true } },
                },
              },
              images: {
                orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
                take: 1,
              },
            },
          },
        },
      },
    },
  },
}

function serializeWishlist(wishlist) {
  return {
    items: (wishlist?.items || [])
      .filter(({ variant }) => variant.isActive && isPublicProduct(variant.product))
      .map(({ variant, createdAt }) => ({
        variantId: variant.id,
        productId: variant.product.id,
        productName: variant.product.name,
        productSlug: variant.product.slug,
        variantName: variant.name,
        price: Number(variant.price.toString()),
        availableQuantity: variant.inventory
          ? Math.max(variant.inventory.stockOnHand - variant.inventory.reservedQuantity, 0)
          : null,
        imageUrl: variant.product.images[0]?.url || null,
        addedAt: createdAt,
      })),
  }
}

async function getWishlist(req, res) {
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: req.customer.id },
    include: wishlistInclude,
  })
  return res.json({ data: serializeWishlist(wishlist) })
}

async function addWishlistItem(req, res) {
  const variantId = parseVariantId(req.body?.variantId)
  const variant = await prisma.productVariant.findFirst({
    where: {
      id: variantId,
      isActive: true,
      product: { is: publicProductWhere() },
    },
    select: { id: true },
  })
  if (!variant) throw invalid('This product option is no longer available.', 404)

  const wishlist = await prisma.wishlist.upsert({
    where: { userId: req.customer.id },
    create: { userId: req.customer.id },
    update: {},
    select: { id: true },
  })
  await prisma.wishlistItem.upsert({
    where: {
      wishlistId_variantId: { wishlistId: wishlist.id, variantId },
    },
    create: { wishlistId: wishlist.id, variantId },
    update: {},
  })
  return getWishlist(req, res)
}

async function removeWishlistItem(req, res) {
  const variantId = parseVariantId(req.params.variantId)
  const wishlist = await prisma.wishlist.findUnique({
    where: { userId: req.customer.id },
    select: { id: true },
  })
  if (!wishlist) throw invalid('Wishlist item not found.', 404)
  const result = await prisma.wishlistItem.deleteMany({
    where: { wishlistId: wishlist.id, variantId },
  })
  if (!result.count) throw invalid('Wishlist item not found.', 404)
  return getWishlist(req, res)
}

module.exports = { addWishlistItem, getWishlist, removeWishlistItem }
