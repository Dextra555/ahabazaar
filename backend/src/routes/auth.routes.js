const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  authRateLimit,
  getCurrentCustomer,
  login,
  logout,
  register,
  updateProfile,
} = require('../modules/auth/customerAuth.controller')

const router = express.Router()

router.post('/register', authRateLimit, register)
router.post('/login', authRateLimit, login)
router.post('/logout', logout)
router.get('/me', requireCustomer, getCurrentCustomer)
router.put('/profile', requireCustomer, updateProfile)

module.exports = router
