const transitions = {
  PENDING: new Set(['CONFIRMED', 'CANCELLED']),
  CONFIRMED: new Set(['PROCESSING', 'CANCELLED']),
  PROCESSING: new Set(['SHIPPED', 'CANCELLED']),
  SHIPPED: new Set(['DELIVERED']),
  DELIVERED: new Set(),
  CANCELLED: new Set(),
  REFUNDED: new Set(),
}

function orderStatusError(message, code = 'INVALID_ORDER_UPDATE') {
  const error = new Error(message)
  error.statusCode = 409
  error.code = code
  return error
}

function assertOrderStatusTransition(order, nextStatus) {
  if (nextStatus === 'REFUNDED') {
    throw orderStatusError(
      'Refunds cannot be recorded until a payment provider is configured.',
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
    )
  }
  if (!transitions[order.status]?.has(nextStatus)) {
    throw orderStatusError(
      `Order cannot move from ${order.status} to ${nextStatus}.`,
    )
  }
  if (nextStatus === 'CANCELLED' && order.paymentStatus === 'CAPTURED') {
    throw orderStatusError(
      'A captured payment cannot be cancelled without a payment provider refund.',
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
    )
  }
  if (
    ['PROCESSING', 'SHIPPED', 'DELIVERED'].includes(nextStatus) &&
    order.paymentStatus !== 'CAPTURED'
  ) {
    throw orderStatusError(
      'This order cannot be fulfilled until payment has been captured.',
      'PAYMENT_NOT_CAPTURED',
    )
  }
}

module.exports = { assertOrderStatusTransition }
