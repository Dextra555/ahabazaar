const express = require('express')
const {
  createHomepageBanner,
  deleteHomepageBanner,
  listHomepageBanners,
  updateHomepageBanner,
} = require('../modules/admin/homepageBanner.controller')

const router = express.Router()

router.get('/', listHomepageBanners)
router.post('/', createHomepageBanner)
router.put('/:id', updateHomepageBanner)
router.delete('/:id', deleteHomepageBanner)

module.exports = router
