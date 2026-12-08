export default function getCategoryArtwork(category, productImages) {
  if (category.imageUrl) return category.imageUrl

  return productImages?.get(category.slug) || null
}
