const express = require('express')
const {
  createCampaign,
  deleteCampaign,
  listCampaigns,
  updateCampaign,
} = require('../modules/admin/campaign.controller')

const router = express.Router()

router.get('/', listCampaigns)
router.post('/', createCampaign)
router.put('/:id', updateCampaign)
router.delete('/:id', deleteCampaign)

module.exports = router
