import { useState } from 'react'
import {
  Check,
  GitCompareArrows,
  Eye,
  Heart,
  Minus,
  Package,
  Plus,
  ShoppingBasket,
  Star,
  Truck,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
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
  const [actionError, setActionError] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [signedInQuantity, setSignedInQuantity] = useState(0)
  const navigate = useNavigate()
  const { customer, cartItems, wishlistItems, refreshCartCount, toggleServerWishlist } = useCustomerSession()
  const {
    addToCart,
    cart,
    setCartOpen,
    setQuantity: setGuestQuantity,
    removeFromCart,
    toggleWishlist,
    isWishlisted,
    trackView,
    comparison,
    toggleComparison,
  } = useStore()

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

  const comparePrice = product.compareAtPrice ?? maxPrice
  const activePrice = showSalePrice ? product.salePrice : minPrice
  const discountPercent =
    comparePrice && activePrice !== null && comparePrice > activePrice
      ? Math.round(((comparePrice - activePrice) / comparePrice) * 100)
      : 0
  const wishlisted =
    wishlistItems.some((item) => item.productId === product.id) ||
    isWishlisted(product.id)
  const isCompared = comparison.some((item) => item.id === product.id)
  const variantId = product.variants?.[0]?.id
  const guestQuantity = cart.find((item) =>
    item.variantId ? item.variantId === variantId : item.productId === product.id,
  )?.quantity || 0
  const serverQuantity = cartItems.find((item) =>
    item.variantId === variantId,
  )?.quantity || 0
  const basketQuantity = customer
    ? Math.max(signedInQuantity, serverQuantity)
    : guestQuantity

  async function handleAddToBasket(event) {
    event.preventDefault()
    setActionError('')
    const variant = product.variants?.[0]
    if (!variant?.id) {
      setActionError('This product is not available to order right now.')
      return
    }
    if (!customer) {
      addToCart(product, quantity)
      setCartOpen(true)
      setAdded(true)
      window.setTimeout(() => setAdded(false), 1600)
      return
    }
    try {
      await apiRequest('/cart/items', {
        method: 'POST',
        body: { variantId: variant.id, quantity },
      })
      await refreshCartCount()
      setSignedInQuantity((current) => current + quantity)
      setCartOpen(true)
      setAdded(true)
      window.setTimeout(() => setAdded(false), 1600)
    } catch (error) {
      if (error.status === 401) {
        addToCart(product, quantity)
        navigate('/login', { state: { from: { pathname: '/cart' } } })
      } else {
        setActionError(error.message)
      }
    }
  }

  function openQuickView() {
    trackView(product)
    setQuickViewOpen(true)
  }

  async function increaseBasketQuantity() {
    if (!customer) {
      if (guestQuantity > 0) {
        setGuestQuantity(
          cart.find((item) =>
            item.variantId ? item.variantId === variantId : item.productId === product.id,
          ).id,
          guestQuantity + 1,
        )
      } else {
        addToCart(product, 1)
      }
      setCartOpen(true)
      return
    }

    if (!variantId) return
    try {
      await apiRequest('/cart/items', {
        method: 'POST',
        body: { variantId, quantity: 1 },
      })
      setSignedInQuantity((current) => current + 1)
      await refreshCartCount()
      setCartOpen(true)
    } catch (error) {
      setActionError(error.message)
    }
  }

  async function decreaseBasketQuantity() {
    if (!customer) {
      const cartItem = cart.find((item) =>
        item.variantId ? item.variantId === variantId : item.productId === product.id,
      )
      if (!cartItem) return
      if (guestQuantity <= 1) removeFromCart(cartItem.id)
      else setGuestQuantity(cartItem.id, guestQuantity - 1)
      setCartOpen(true)
      return
    }

    if (!variantId) return
    try {
      if (basketQuantity <= 1) {
        await apiRequest(`/cart/items/${encodeURIComponent(variantId)}`, {
          method: 'DELETE',
        })
        setSignedInQuantity(0)
      } else {
        await apiRequest(`/cart/items/${encodeURIComponent(variantId)}`, {
          method: 'PUT',
          body: { quantity: basketQuantity - 1 },
        })
        setSignedInQuantity((current) => Math.max(0, current - 1))
      }
      await refreshCartCount()
      setCartOpen(true)
    } catch (error) {
      setActionError(error.message)
    }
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
          onClick={async () => {
            if (!customer) {
              toggleWishlist(product)
              return
            }
            if (!variantId) return
            try {
              await toggleServerWishlist(variantId)
            } catch (error) {
              setActionError(error.message)
            }
          }}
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

        <button
          className={`product-compare ${isCompared ? 'is-compared' : ''}`}
          type="button"
          aria-label={isCompared ? 'Remove from comparison' : 'Compare product'}
          aria-pressed={isCompared}
          onClick={() => toggleComparison(product)}
        >
          <GitCompareArrows size={15} aria-hidden="true" />
          {isCompared ? 'Added' : 'Compare'}
        </button>

        <Link
          to={`/products/${encodeURIComponent(product.id)}`}
          className="product-image-link"
          aria-label={`View ${product.name}`}
          onClick={() => trackView(product)}
        >
          {productImage}
        </Link>
      </div>
      <div className="product-info">
        <h3>
          <Link
            to={`/products/${encodeURIComponent(product.id)}`}
            onClick={() => trackView(product)}
          >
            {product.name}
          </Link>
        </h3>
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
              UK delivery from £4.99 · free over £50
            </p>
          </>
        ) : (
          <p className="product-price product-price-muted">Price unavailable</p>
        )}
        {basketQuantity > 0 ? (
          <div className="product-card-stepper" role="group" aria-label={`Basket quantity for ${product.name}`}>
            <button
              type="button"
              aria-label={`Decrease ${product.name} quantity`}
              onClick={decreaseBasketQuantity}
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <output aria-live="polite">{basketQuantity}</output>
            <button
              type="button"
              aria-label={`Increase ${product.name} quantity`}
              disabled={basketQuantity >= 99}
              onClick={increaseBasketQuantity}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="product-card-add-row">
            <div className="product-quantity-control" role="group" aria-label={`Quantity for ${product.name}`}>
              <button
                type="button"
                aria-label={`Decrease ${product.name} quantity`}
                disabled={quantity <= 1}
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              >
                <Minus size={13} aria-hidden="true" />
              </button>
              <output aria-live="polite">{quantity}</output>
              <button
                type="button"
                aria-label={`Increase ${product.name} quantity`}
                disabled={quantity >= 99}
                onClick={() => setQuantity((current) => Math.min(99, current + 1))}
              >
                <Plus size={13} aria-hidden="true" />
              </button>
            </div>
            <button
              className={`product-add-button ${added ? 'is-added' : ''}`}
              type="button"
              onClick={handleAddToBasket}
              disabled={outOfStock || !product.variants?.length}
            >
              {added ? (
                <>
                  <Check size={15} aria-hidden="true" /> Added
                </>
              ) : (
                <>
                  <ShoppingBasket size={15} aria-hidden="true" />
                  {outOfStock ? 'Out of stock' : !product.variants?.length ? 'Unavailable' : 'Add'}
                </>
              )}
            </button>
          </div>
        )}
        {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
      </div>

      {quickViewOpen && (
        <QuickView product={product} onClose={() => setQuickViewOpen(false)} />
      )}
    </article>
  )
}

export default ProductCard
