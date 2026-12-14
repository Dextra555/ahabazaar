function publicProductWhere() {
  return {
    status: 'ACTIVE',
    AND: [
      {
        OR: [
          { vendorId: null },
          {
            vendorApprovalStatus: 'APPROVED',
            vendor: {
              is: {
                status: 'APPROVED',
                user: { is: { isActive: true } },
              },
            },
          },
        ],
      },
    ],
  }
}

function isPublicProduct(product) {
  if (!product || product.status !== 'ACTIVE') return false
  if (product.vendorId === null || product.vendorId === undefined) return true
  return Boolean(
    product.vendorId &&
    product.vendorApprovalStatus === 'APPROVED' &&
    product.vendor?.status === 'APPROVED' &&
    product.vendor?.user?.isActive === true,
  )
}

module.exports = { isPublicProduct, publicProductWhere }
