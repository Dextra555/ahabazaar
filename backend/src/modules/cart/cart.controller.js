const { prisma } = require('../../config/database')
const {
  isPublicProduct,
  publicProductWhere,
} = require('../../utils/productVisibility')

function requestError(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'CART_ITEM_NOT_FOUND' : 'INVALID_CART_REQUEST'
  return error
}

function parseVariantId(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 30) {
    throw requestError('variantId is required.')
  }
  return value.trim()
}

function parseQuantity(value, fallback = 1) {
  const quantity = value === undefined ? fallback : value
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    throw requestError('quantity must be an integer between 1 and 99.')
  }
  return quantity
}

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' },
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

function serializeCart(cart) {
  const items = (cart?.items || []).map(({ quantity, variant }) => {
    const price = Number(variant.price.toString())
    const inventory = variant.inventory
    const availableQuantity = inventory
      ? Math.max(inventory.stockOnHand - inventory.reservedQuantity, 0)
      : null
    const available =
      variant.isActive &&
      isPublicProduct(variant.product) &&
      (availableQuantity === null || availableQuantity >= quantity)
    return {
      variantId: variant.id,
      productId: variant.product.id,
      productName: variant.product.name,
      productSlug: variant.product.slug,
      variantName: variant.name,
      sku: variant.sku,
      imageUrl: variant.product.images[0]?.url || null,
      price,
      quantity,
      lineTotal: Number((price * quantity).toFixed(2)),
      availableQuantity,
      available,
    }
  })
  const total = items
    .filter((item) => item.available)
    .reduce((sum, item) => sum + item.lineTotal, 0)
  return {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    total: Number(total.toFixed(2)),
    hasUnavailableItems: items.some((item) => !item.available),
  }
}

async function getCart(req, res) {
  const cart = await prisma.cart.findUnique({
    where: { userId: req.customer.id },
    include: cartInclude,
  })
  return res.json({ data: serializeCart(cart) })
}

async function getPurchasableVariant(transaction, variantId) {
  const variant = await transaction.productVariant.findFirst({
    where: {
      id: variantId,
      isActive: true,
      product: { is: publicProductWhere() },
    },
    include: { inventory: true },
  })
  if (!variant) throw requestError('This product option is no longer available.', 404)
  return variant
}

function ensureStock(variant, quantity) {
  if (!variant.inventory) return
  const available =
    variant.inventory.stockOnHand - variant.inventory.reservedQuantity
  if (quantity > available) {
    throw requestError('There is not enough stock for the requested quantity.', 409)
  }
}

async function addCartItem(req, res) {
  const variantId = parseVariantId(req.body?.variantId)
  const quantity = parseQuantity(req.body?.quantity)
  await prisma.$transaction(async (transaction) => {
    const variant = await getPurchasableVariant(transaction, variantId)
    const cart = await transaction.cart.upsert({
      where: { userId: req.customer.id },
      create: { userId: req.customer.id },
      update: {},
      select: { id: true },
    })
    const key = { cartId_variantId: { cartId: cart.id, variantId } }
    const existing = await transaction.cartItem.findUnique({ where: key })
    const nextQuantity = (existing?.quantity || 0) + quantity
    if (nextQuantity > 99) {
      throw requestError('A cart item quantity cannot exceed 99.')
    }
    ensureStock(variant, nextQuantity)
    await transaction.cartItem.upsert({
      where: key,
      create: { cartId: cart.id, variantId, quantity },
      update: { quantity: nextQuantity },
    })
  })
  return getCart(req, res)
}

async function updateCartItem(req, res) {
  const variantId = parseVariantId(req.params.variantId)
  const quantity = parseQuantity(req.body?.quantity)
  await prisma.$transaction(async (transaction) => {
    const cart = await transaction.cart.findUnique({
      where: { userId: req.customer.id },
      select: { id: true },
    })
    if (!cart) throw requestError('Cart item not found.', 404)
    const item = await transaction.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      select: { variantId: true },
    })
    if (!item) throw requestError('Cart item not found.', 404)
    const variant = await getPurchasableVariant(transaction, variantId)
    ensureStock(variant, quantity)
    await transaction.cartItem.update({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      data: { quantity },
    })
  })
  return getCart(req, res)
}

async function removeCartItem(req, res) {
  const variantId = parseVariantId(req.params.variantId)
  const cart = await prisma.cart.findUnique({
    where: { userId: req.customer.id },
    select: { id: true },
  })
  if (!cart) throw requestError('Cart item not found.', 404)
  const result = await prisma.cartItem.deleteMany({
    where: { cartId: cart.id, variantId },
  })
  if (!result.count) throw requestError('Cart item not found.', 404)
  return getCart(req, res)
}

async function clearCart(req, res) {
  const cart = await prisma.cart.findUnique({
    where: { userId: req.customer.id },
    select: { id: true },
  })
  if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
  return getCart(req, res)
}

async function syncGuestCart(req, res) {
  const items = req.body?.items
  if (!Array.isArray(items) || items.length > 99) {
    throw requestError('items must be an array containing no more than 99 entries.')
  }
  await prisma.$transaction(async (transaction) => {
    const cart = await transaction.cart.upsert({
      where: { userId: req.customer.id },
      create: { userId: req.customer.id },
      update: {},
      select: { id: true },
    })
    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw requestError('Every basket item must be an object.')
      }
      const quantity = parseQuantity(item.quantity)
      let variantId = item.variantId
      if (typeof variantId !== 'string' || !variantId.trim()) {
        if (typeof item.productId !== 'string' || !item.productId.trim()) {
          throw requestError('Each basket item must identify a product option.')
        }
        const product = await transaction.product.findFirst({
          where: {
            AND: [{ id: item.productId }, publicProductWhere()],
          },
          select: {
            variants: {
              where: { isActive: true },
              orderBy: { price: 'asc' },
              take: 1,
              select: { id: true },
            },
          },
        })
        variantId = product?.variants[0]?.id
      }
      if (typeof variantId !== 'string' || !variantId.trim() || variantId.length > 30) {
        throw requestError('A basket product option is no longer available.', 409)
      }
      const variant = await getPurchasableVariant(transaction, variantId.trim())
      ensureStock(variant, quantity)
      await transaction.cartItem.upsert({
        where: {
          cartId_variantId: { cartId: cart.id, variantId: variant.id },
        },
        create: { cartId: cart.id, variantId: variant.id, quantity },
        update: { quantity },
      })
    }
  })
  return getCart(req, res)
}

module.exports = {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  syncGuestCart,
  updateCartItem,
}
