const artworkByCategory = [
  [/christmas/i, '/images/Christmas-1.webp'],
  [/diwali/i, '/images/Diwali-1.webp'],
  [/pongal/i, '/images/Pongal_1-e1794566683924.webp'],
  [/onam/i, '/images/Onam-1.webp'],
  [/(navratri|varlakshmi|karthigai)/i, '/images/Navratri-1.webp'],
  [/(festival|celebration|decor)/i, '/images/AHA_Festivals_1.webp'],
  [/(rice|atta|flour|grain)/i, '/images/Rice-Flour-300x300.jpg'],
  [/(aroma|attar|perfume|incense|sandal)/i, '/images/Puja-items.webp'],
  [/(puja|pooja|ayyappan|bell|shankh|lamp|diya|worship)/i, '/images/Puja-items.webp'],
  [/(ayurved|powder|spice|masala|herb)/i, '/images/Food-grains-oil-masalas.webp'],
  [/(baking|sweet|dessert|snack)/i, '/images/Sweets-Surprise-Banner-scaled.webp'],
  [/(kitchen|appliance|cookware)/i, '/images/kitchenware-collection-banner.svg'],
  [/(ready|instant|meal|food)/i, '/images/Ready-to-eat.webp'],
  [/(coffee|tea|beverage)/i, '/images/coffee-1.webp'],
  [/(vegetable|fruit)/i, '/images/Vegetables.svg'],
]

export default function getCategoryArtwork(category, productImages) {
  if (category.imageUrl) return category.imageUrl

  const productImage = productImages?.get(category.slug)
  if (productImage) return productImage

  const label = `${category.slug || ''} ${category.name || ''}`
  return artworkByCategory.find(([pattern]) => pattern.test(label))?.[1] || null
}
