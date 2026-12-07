const express = require('express')
const { getCategories } = require('../modules/categories/category.controller')

const router = express.Router()

router.get('/', getCategories)

module.exports = router
