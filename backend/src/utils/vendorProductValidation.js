const {
  invalid,
  parseProductBody,
} = require('./adminCatalogValidation')

const protectedFields = new Set([
  'status',
  'isFeatured',
  'vendorId',
  'vendorApprovalStatus',
  'vendorApprovalNote',
  'vendorReviewedByUserId',
  'vendorReviewedAt',
])

function parseVendorProductBody(body, { partial = false, vendorId } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('Product input must be an object.')
  }

  const protectedField = Object.keys(body).find((key) => protectedFields.has(key))
  if (protectedField) {
    throw invalid(`${protectedField} is managed by Aha Bazaar.`)
  }

  const input = parseProductBody(body, { partial })
  if (input.imageUrls) {
    const vendorImagePrefix = `/api/uploads/vendors/${encodeURIComponent(vendorId)}/`
    for (const url of input.imageUrls) {
      const parsed = new URL(url, 'https://aha-bazaar.invalid')
      if (parsed.pathname.startsWith('/api/uploads/')) {
        const ownedImage = /^\/api\/uploads\/vendors\/([a-z0-9_-]{1,30})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i
        const match = ownedImage.exec(parsed.pathname)
        if (
          parsed.origin !== 'https://aha-bazaar.invalid' ||
          parsed.pathname !== url ||
          !url.startsWith(vendorImagePrefix) ||
          !match ||
          match[1] !== vendorId
        ) {
          throw invalid('Uploaded product images must belong to your vendor account.')
        }
      }
    }
  }
  return input
}

module.exports = { parseVendorProductBody }
