const express = require('express')
const requireCustomer = require('../middleware/requireCustomer')
const {
  authRateLimit,
  changePassword,
  getCurrentCustomer,
  login,
  logout,
  removeAvatar,
  register,
  updateProfile,
  updateAvatar,
} = require('../modules/auth/customerAuth.controller')
const { uploadImagesMiddleware } = require('../utils/imageUploads')

const router = express.Router()

router.post('/register', authRateLimit, register)
router.post('/login', authRateLimit, login)
router.post('/logout', logout)
router.get('/me', (req, res, next) => {
  if (!requireCustomer.getCustomerToken(req)) {
    return res.status(200).json({ data: null })
  }
  return requireCustomer(req, res, next)
}, getCurrentCustomer)
router.put('/profile', requireCustomer, updateProfile)
router.put('/avatar', requireCustomer, uploadImagesMiddleware, updateAvatar)
router.delete('/avatar', requireCustomer, removeAvatar)
router.put('/password', requireCustomer, changePassword)

module.exports = router
