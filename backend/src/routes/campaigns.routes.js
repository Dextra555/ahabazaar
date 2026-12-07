const express = require('express')
const { getActiveCampaign } = require('../modules/campaigns/campaign.controller')
const { getActiveCampaignProducts } = require('../modules/products/product.controller')

const router = express.Router()

router.get('/active', getActiveCampaign)
router.get('/active/products', getActiveCampaignProducts)

module.exports = router
