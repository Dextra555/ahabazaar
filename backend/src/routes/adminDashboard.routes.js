const express = require('express')
const { getAdminDashboard } = require('../modules/admin/dashboard.controller')

const router = express.Router()

router.get('/', getAdminDashboard)

module.exports = router
