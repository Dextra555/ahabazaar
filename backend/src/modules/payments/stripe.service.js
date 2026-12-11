const Stripe = require('stripe')

let stripeClient
let stripeClientKey

function paymentError(message, statusCode = 503, code = 'STRIPE_NOT_CONFIGURED') {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

function getStripeSecretKey() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key || !key.startsWith('sk_test_')) {
    throw paymentError('Stripe test payments are not configured.')
  }
  return key
}

function getStripeClient() {
  const key = getStripeSecretKey()
  if (!stripeClient || stripeClientKey !== key) {
    stripeClient = new Stripe(key)
    stripeClientKey = key
  }
  return stripeClient
}

function getStripeWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret || !secret.startsWith('whsec_')) {
    throw paymentError('The Stripe webhook is not configured.')
  }
  return secret
}

function getFrontendUrl() {
  const configuredUrl = process.env.FRONTEND_URL
  if (!configuredUrl && process.env.NODE_ENV === 'production') {
    throw paymentError('FRONTEND_URL is required for Stripe checkout.')
  }

  let url
  try {
    url = new URL(configuredUrl || 'http://localhost:5173')
  } catch {
    throw paymentError('FRONTEND_URL must be a valid HTTP or HTTPS URL.')
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw paymentError('FRONTEND_URL must be a valid HTTP or HTTPS URL.')
  }
  return url.origin
}

function isStripeCheckoutConfigured() {
  try {
    getStripeSecretKey()
    getStripeWebhookSecret()
    getFrontendUrl()
    return true
  } catch {
    return false
  }
}

async function expireStripeCheckoutSession(sessionId) {
  const stripe = getStripeClient()
  let session = await stripe.checkout.sessions.retrieve(sessionId)
  if (session.status === 'expired') return session
  if (session.status === 'complete') {
    if (session.payment_status === 'paid') {
      throw paymentError(
        'Payment has already completed and the order cannot be cancelled.',
        409,
        'PAYMENT_ALREADY_COMPLETED',
      )
    }
    throw paymentError(
      'The payment session has already completed and cannot be cancelled.',
      409,
      'PAYMENT_SESSION_ALREADY_COMPLETED',
    )
  }

  try {
    session = await stripe.checkout.sessions.expire(sessionId)
    return session
  } catch (error) {
    const refreshed = await stripe.checkout.sessions.retrieve(sessionId)
    if (refreshed.status === 'complete' && refreshed.payment_status === 'paid') {
      throw paymentError(
        'Payment has already completed and the order cannot be cancelled.',
        409,
        'PAYMENT_ALREADY_COMPLETED',
      )
    }
    throw error
  }
}

module.exports = {
  expireStripeCheckoutSession,
  getFrontendUrl,
  getStripeClient,
  getStripeWebhookSecret,
  isStripeCheckoutConfigured,
  paymentError,
}
