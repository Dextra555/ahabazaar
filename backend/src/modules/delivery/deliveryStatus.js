const activeDeliveryStatuses = ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY']

const partnerTransitions = {
  ASSIGNED: ['ACCEPTED', 'FAILED'],
  ACCEPTED: ['PICKED_UP', 'FAILED'],
  PICKED_UP: ['OUT_FOR_DELIVERY', 'FAILED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED'],
  DELIVERED: [],
  FAILED: [],
  CANCELLED: [],
}

function deliveryError(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 404 ? 'DELIVERY_NOT_FOUND' : 'INVALID_DELIVERY_REQUEST'
  return error
}

function assertPartnerTransition(currentStatus, nextStatus) {
  if (!partnerTransitions[currentStatus]?.includes(nextStatus)) {
    throw deliveryError(`Delivery status cannot move from ${currentStatus} to ${nextStatus}.`, 409)
  }
}

module.exports = {
  activeDeliveryStatuses,
  assertPartnerTransition,
  deliveryError,
  partnerTransitions,
}
