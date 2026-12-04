const express = require('express')
const { getHealth } = require('../modules/health/health.controller')

const router = express.Router()

router.get('/health', getHealth)

module.exports = router
