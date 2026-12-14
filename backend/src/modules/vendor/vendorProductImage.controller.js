const { randomUUID } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const {
  validateImageContent,
} = require('../../utils/imageUploads')

const vendorUploadsRoot = path.resolve(__dirname, '../../../uploads/vendors')

function badRequest(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = 'INVALID_VENDOR_IMAGE_UPLOAD'
  return error
}

async function uploadVendorImages(req, res) {
  const files = req.files || []
  if (!files.length) throw badRequest('Choose at least one image to upload.')

  const vendorId = req.vendorProfile.id
  if (!/^[a-z0-9_-]{1,30}$/i.test(vendorId)) {
    throw badRequest('The vendor image destination is invalid.', 500)
  }
  const formats = files.map((file) => {
    const format = validateImageContent(file.buffer, file.mimetype)
    if (!format) {
      throw badRequest('An uploaded file is not a valid JPG, PNG, or WEBP image.', 415)
    }
    return format
  })

  const directory = path.join(vendorUploadsRoot, vendorId)
  await fs.mkdir(directory, { recursive: true, mode: 0o750 })
  const saved = []
  try {
    for (const [index, file] of files.entries()) {
      const filename = `${randomUUID()}${formats[index].extension}`
      const filePath = path.join(directory, filename)
      await fs.writeFile(filePath, file.buffer, { flag: 'wx', mode: 0o640 })
      saved.push({ filename, filePath, size: file.size, format: formats[index] })
    }
  } catch (error) {
    const cleanup = await Promise.allSettled(
      saved.map(({ filePath }) => fs.unlink(filePath)),
    )
    if (cleanup.some((result) => result.status === 'rejected')) {
      console.error('[vendor-uploads] Failed to remove a partial image upload.')
    }
    throw error
  }

  return res.status(201).json({
    data: saved.map(({ filename, size, format }) => ({
      url: `/api/uploads/vendors/${encodeURIComponent(vendorId)}/${filename}`,
      size,
      contentType: format.mimeType,
    })),
  })
}

module.exports = { uploadVendorImages }
