const test = require('node:test')
const assert = require('node:assert/strict')
const {
  getPublicImageUrl,
  identifyImageFormat,
  validateImageContent,
} = require('../src/utils/imageUploads')

test('uploaded images use the proxied API path', () => {
  assert.equal(
    getPublicImageUrl('campaign-banner.webp'),
    '/api/uploads/catalog/campaign-banner.webp',
  )
})

test('image uploads recognize JPEG, PNG, and WEBP content signatures', () => {
  assert.deepEqual(
    identifyImageFormat(Buffer.from([0xff, 0xd8, 0xff, 0x00])),
    { mimeType: 'image/jpeg', extension: '.jpg' },
  )
  assert.deepEqual(
    identifyImageFormat(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ),
    { mimeType: 'image/png', extension: '.png' },
  )
  assert.deepEqual(
    identifyImageFormat(Buffer.from('RIFF0000WEBP', 'ascii')),
    { mimeType: 'image/webp', extension: '.webp' },
  )
})

test('image upload content must match its declared MIME type', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00])

  assert.equal(validateImageContent(jpeg, 'image/jpeg')?.extension, '.jpg')
  assert.equal(validateImageContent(jpeg, 'image/png'), null)
  assert.equal(identifyImageFormat(Buffer.from('not an image')), null)
})
