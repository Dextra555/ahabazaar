import { useState } from 'react'
import { Package } from 'lucide-react'
import { Link } from 'react-router-dom'
import { resolveMediaUrl } from '../services/api.js'

const currencyFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})

function ProductCard({ product }) {
  const [failedImageUrl, setFailedImageUrl] = useState(null)

  const productImage =
    product.imageUrl && failedImageUrl !== product.imageUrl ? (
      <img
        src={resolveMediaUrl(product.imageUrl)}
        alt={product.name}
        loading="lazy"
        onError={() => setFailedImageUrl(product.imageUrl)}
      />
    ) : (
      <span className={`product-placeholder ${product.tone || ''}`}>
        <Package size={39} strokeWidth={1.35} aria-hidden="true" />
      </span>
    )
  const minPrice = product.priceRange?.min ?? product.price
  const maxPrice = product.priceRange?.max
  const hasPriceRange =
    minPrice !== null && maxPrice !== null && minPrice !== maxPrice
  const showSalePrice =
    product.salePrice !== null && product.salePrice !== undefined
  const outOfStock =
    product.stockQuantity !== null &&
    product.stockQuantity !== undefined &&
    product.availableQuantity === 0

  return (
    <Link className="product-card" to={`/products/${product.slug || product.id}`}>
      <div className="product-visual">
        {product.isFeatured && <span className="product-badge">Featured</span>}
        {!product.isFeatured && product.isOnSale && (
          <span className="product-badge">Sale</span>
        )}
        {outOfStock && <span className="product-stock-badge">Out of stock</span>}
        <div className="product-image-link">{productImage}</div>
      </div>
      <div className="product-info">
        <h3>{product.name}</h3>
        {product.description && (
          <p className="product-description">{product.description}</p>
        )}
        {minPrice !== null && minPrice !== undefined ? (
          <p className="product-price">
            {hasPriceRange && !showSalePrice && 'From '}
            {currencyFormatter.format(showSalePrice ? product.salePrice : minPrice)}
            {showSalePrice && product.compareAtPrice !== null && (
              <s>{currencyFormatter.format(product.compareAtPrice)}</s>
            )}
            {hasPriceRange && showSalePrice && '+'}
          </p>
        ) : (
          <p className="product-price product-price-muted">Price unavailable</p>
        )}
      </div>
    </Link>
  )
}

export default ProductCard
