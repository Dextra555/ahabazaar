const multer = require('multer')
const path = require('node:path')

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024
const MAX_IMAGE_FILES = 10
const uploadRoot = path.resolve(__dirname, '../../uploads')
const catalogUploadsDirectory = path.join(uploadRoot, 'catalog')
const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

function identifyImageFormat(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mimeType: 'image/jpeg', extension: '.jpg' }
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  ) {
    return { mimeType: 'image/png', extension: '.png' }
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: '.webp' }
  }
  return null
}

function validateImageContent(buffer, mimeType) {
  const format = identifyImageFormat(buffer)
  return format && format.mimeType === mimeType ? format : null
}

function unsupportedImageTypeError() {
  const error = new Error('Only JPG, JPEG, PNG, and WEBP images are allowed.')
  error.statusCode = 415
  error.code = 'UNSUPPORTED_IMAGE_TYPE'
  return error
}

const uploadImagesMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_IMAGE_FILES,
  },
  fileFilter(_req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      callback(unsupportedImageTypeError())
      return
    }
    callback(null, true)
  },
}).array('images', MAX_IMAGE_FILES)

function getPublicImageUrl(filename) {
  return `/api/uploads/catalog/${filename}`
}

module.exports = {
  MAX_IMAGE_FILES,
  MAX_IMAGE_SIZE_BYTES,
  catalogUploadsDirectory,
  getPublicImageUrl,
  identifyImageFormat,
  uploadImagesMiddleware,
  validateImageContent,
}
