const { randomUUID } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { prisma } = require('../../config/database')
const {
  catalogUploadsDirectory,
  getPublicImageUrl,
  validateImageContent,
} = require('../../utils/imageUploads')

function badRequest(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = statusCode === 400 ? 'INVALID_IMAGE_UPLOAD' : 'IMAGE_UPLOAD_CONFLICT'
  return error
}

async function uploadImages(req, res) {
  const files = req.files || []
  if (!files.length) {
    throw badRequest('Choose at least one image to upload.')
  }

  const formats = files.map((file) => {
    const format = validateImageContent(file.buffer, file.mimetype)
    if (!format) {
      throw badRequest('An uploaded file is not a valid JPG, PNG, or WEBP image.', 415)
    }
    return format
  })

  await fs.mkdir(catalogUploadsDirectory, { recursive: true, mode: 0o750 })
  const savedFiles = []
  try {
    for (const [index, file] of files.entries()) {
      const filename = `${randomUUID()}${formats[index].extension}`
      const filePath = path.join(catalogUploadsDirectory, filename)
      await fs.writeFile(filePath, file.buffer, { flag: 'wx', mode: 0o640 })
      savedFiles.push({ filename, filePath, size: file.size, format: formats[index] })
    }
  } catch (error) {
    const cleanupResults = await Promise.allSettled(
      savedFiles.map(({ filePath }) => fs.unlink(filePath)),
    )
    if (cleanupResults.some((result) => result.status === 'rejected')) {
      console.error('[uploads] Failed to remove a partial image upload.')
    }
    throw error
  }

  return res.status(201).json({
    data: savedFiles.map(({ filename, size, format }) => ({
      url: getPublicImageUrl(filename),
      size,
      contentType: format.mimeType,
    })),
  })
}

async function deleteUploadedImage(req, res) {
  const { filename } = req.params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(filename)) {
    throw badRequest('The uploaded image identifier is invalid.')
  }

  const imageUrl = getPublicImageUrl(filename)
  const [productImageCount, categoryImageCount, campaignCount, homepageBannerCount, deliveryPartnerCount] = await Promise.all([
    prisma.productImage.count({ where: { url: imageUrl } }),
    prisma.category.count({ where: { imageUrl } }),
    prisma.homepageCampaign.count({ where: { heroImageUrl: imageUrl } }),
    prisma.homepageBanner.count({
      where: { OR: [{ imageUrl }, { mobileImageUrl: imageUrl }] },
    }),
    prisma.deliveryPartner.count({ where: { profileImageUrl: imageUrl } }),
  ])
  if (productImageCount || categoryImageCount || campaignCount || homepageBannerCount || deliveryPartnerCount) {
    throw badRequest('The image is still attached to a catalog record, homepage banner, campaign, or delivery partner.', 409)
  }

  try {
    await fs.unlink(path.join(catalogUploadsDirectory, filename))
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw badRequest('The uploaded image was not found.', 404)
    }
    throw error
  }

  return res.json({ data: { deleted: true } })
}

module.exports = { deleteUploadedImage, uploadImages }
