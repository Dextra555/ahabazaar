import { useState } from 'react'
import {
  Check,
  Eye,
  Heart,
  Package,
  ShoppingBasket,
  Star,
  Truck,
} from 'lucide-react'
import { useStore } from '../store.jsx'
import QuickView from './QuickView.jsx'

const currencyFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})

function Stars({ rating, count }) {
  if (!rating) return null

  return (
    <span className="product-rating" aria-label={`Rated ${rating} out of 5`}>
      <span className="rating-stars" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <Star
            key={index}
            size={13}
            fill={index + 1 <= Math.round(rating) ? 'currentColor' : 'none'}
          />
        ))}
      </span>
      {count !== undefined && count !== null && count > 0 && (
        <span className="rating-count">({count})</span>
      )}
    </span>
  )
}

function ProductCard({ product }) {
  const [failedImageUrl, setFailedImageUrl] = useState(null)
  const [added, setAdded] = useState(false)
  const [quickViewOpen, setQuickViewOpen] = useState(false)
  const { addToCart, toggleWishlist, isWishlisted, trackView } = useStore()

  const productImage =
    product.imageUrl && failedImageUrl !== product.imageUrl ? (
      <img
        src={product.imageUrl}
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

  const comparePrice = product.compareAtPrice ?? maxPrice
  const activePrice = showSalePrice ? product.salePrice : minPrice
  const discountPercent =
    comparePrice && activePrice !== null && comparePrice > activePrice
      ? Math.round(((comparePrice - activePrice) / comparePrice) * 100)
      : 0
  const wishlisted = isWishlisted(product.id)

  function handleAddToBasket(event) {
    event.preventDefault()
    addToCart(product)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1600)
  }

  function openQuickView() {
    trackView(product)
    setQuickViewOpen(true)
  }

  return (
    <article className="product-card">
      <div className="product-visual">
        {discountPercent > 0 && (
          <span className="product-badge product-badge-deal">
            -{discountPercent}%
          </span>
        )}
        {product.isFeatured && <span className="product-badge">Featured</span>}
        {!product.isFeatured && product.isOnSale && discountPercent === 0 && (
          <span className="product-badge">Sale</span>
        )}
        {outOfStock && <span className="product-stock-badge">Out of stock</span>}

        <button
          className={`product-wish ${wishlisted ? 'is-wished' : ''}`}
          type="button"
          aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          onClick={() => toggleWishlist(product)}
        >
          <Heart size={16} fill={wishlisted ? 'currentColor' : 'none'} />
        </button>

        <button
          className="product-quick-view"
          type="button"
          aria-label={`Quick view ${product.name}`}
          onClick={openQuickView}
        >
          <Eye size={16} aria-hidden="true" />
          Quick view
        </button>

        <div
          className="product-image-link"
          role="button"
          tabIndex={0}
          aria-label={`View ${product.name}`}
          onClick={openQuickView}
          onKeyDown={(event) => {
            if (event.key === 'Enter') openQuickView()
          }}
        >
          {productImage}
        </div>
      </div>
      <div className="product-info">
        <h3>{product.name}</h3>
        <Stars rating={product.rating} count={product.ratingCount ?? product.reviewCount} />
        {product.description && (
          <p className="product-description">{product.description}</p>
        )}
        {minPrice !== null && minPrice !== undefined ? (
          <>
            <p className="product-price">
              {hasPriceRange && !showSalePrice && 'From '}
              {currencyFormatter.format(activePrice)}
              {showSalePrice && comparePrice !== null && (
                <s>{currencyFormatter.format(comparePrice)}</s>
              )}
              {hasPriceRange && showSalePrice && '+'}
            </p>
            <p className="product-delivery">
              <Truck size={13} aria-hidden="true" />
              FREE delivery · 2–4 days
            </p>
          </>
        ) : (
          <p className="product-price product-price-muted">Price unavailable</p>
        )}
        <button
          className={`product-add-button ${added ? 'is-added' : ''}`}
          type="button"
          onClick={handleAddToBasket}
          disabled={outOfStock}
        >
          {added ? (
            <>
              <Check size={15} aria-hidden="true" /> Added
            </>
          ) : (
            <>
              <ShoppingBasket size={15} aria-hidden="true" />
              {outOfStock ? 'Out of stock' : 'Add to basket'}
            </>
          )}
        </button>
      </div>

      {quickViewOpen && (
        <QuickView product={product} onClose={() => setQuickViewOpen(false)} />
      )}
    </article>
  )
}

export default ProductCard
