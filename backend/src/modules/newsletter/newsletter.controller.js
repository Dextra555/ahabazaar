const { prisma } = require('../../config/database')

function invalidEmail() {
  const error = new Error('Enter a valid email address.')
  error.statusCode = 400
  error.code = 'INVALID_NEWSLETTER_EMAIL'
  return error
}

function normalizeEmail(value) {
  if (typeof value !== 'string') throw invalidEmail()
  const email = value.trim().toLowerCase()
  if (
    email.length > 191 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw invalidEmail()
  }
  return email
}

async function subscribeToNewsletter(req, res) {
  const email = normalizeEmail(req.body?.email)
  await prisma.newsletterSubscription.upsert({
    where: { email },
    create: { email },
    update: {},
  })
  return res.status(200).json({ data: { subscribed: true } })
}

module.exports = { normalizeEmail, subscribeToNewsletter }
