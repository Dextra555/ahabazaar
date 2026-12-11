const express = require('express')
const createIpRateLimit = require('../middleware/createIpRateLimit')
const { subscribeToNewsletter } = require('../modules/newsletter/newsletter.controller')

const router = express.Router()
const subscriptionRateLimit = createIpRateLimit({
  limit: 5,
  code: 'NEWSLETTER_RATE_LIMITED',
  message: 'Too many subscription attempts. Try again later.',
})

router.post('/', subscriptionRateLimit, subscribeToNewsletter)

module.exports = router
