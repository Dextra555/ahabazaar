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
      'Refund processing is not available in the admin API yet.',
      'REFUND_PROCESSING_NOT_CONFIGURED',
    )
  }
  if (
    ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(nextStatus) &&
    order.paymentStatus !== 'CAPTURED' &&
    !(order.paymentMethod === 'cash_on_delivery' && order.paymentStatus === 'PENDING')
  ) {
    throw orderStatusError(
      'Payment must be captured before an order can be fulfilled.',
      'PAYMENT_REQUIRED',
    )
  }
  if (!transitions[order.status]?.has(nextStatus)) {
    throw orderStatusError(
      `Order cannot move from ${order.status} to ${nextStatus}.`,
    )
  }
  if (nextStatus === 'CANCELLED' && order.paymentStatus === 'CAPTURED') {
    throw orderStatusError(
      'A captured payment must be refunded or returned before the order can be cancelled.',
      'REFUND_REQUIRED',
    )
  }
}

module.exports = { assertOrderStatusTransition }
