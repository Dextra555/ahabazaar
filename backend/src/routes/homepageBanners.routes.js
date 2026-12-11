const express = require('express')
const { listActiveHomepageBanners } = require('../modules/admin/homepageBanner.controller')

const router = express.Router()

router.get('/active', listActiveHomepageBanners)

module.exports = router
