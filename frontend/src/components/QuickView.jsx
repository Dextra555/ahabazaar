import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUpRight,
  Heart,
  Package,
  ShoppingBasket,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
import { useStore } from '../store.jsx'

const fmt = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })

export default function QuickView({ product, onClose }) {
  const navigate = useNavigate()
  const { customer, wishlistItems, refreshCartCount, toggleServerWishlist } = useCustomerSession()
  const { addToCart, setCartOpen, toggleWishlist, isWishlisted } = useStore()
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function handleKey(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', handleKey)
    }
  }, [onClose])

  if (!product) return null

  const price = product.salePrice ?? product.priceRange?.min ?? product.price
  const compareAt = product.compareAtPrice ?? product.priceRange?.max
  const discount =
    compareAt && price != null && compareAt > price
      ? Math.round(((compareAt - price) / compareAt) * 100)
      : 0
  const wishlisted =
    wishlistItems.some((item) => item.productId === product.id) ||
    isWishlisted(product.id)

  async function handleAddToBasket() {
    const variant = product.variants?.[0]
    if (!variant?.id) {
      setActionError('This product is not available to order right now.')
      return
    }

    setActionError('')
    if (!customer) {
      addToCart(product)
      setCartOpen(true)
      onClose()
      return
    }

    try {
      await apiRequest('/cart/items', {
        method: 'POST',
        body: { variantId: variant.id, quantity: 1 },
      })
      await refreshCartCount()
      setCartOpen(true)
      onClose()
    } catch (error) {
      if (error.status === 401) {
        addToCart(product)
        setCartOpen(true)
        navigate('/login', { state: { from: { pathname: '/cart' } } })
      } else {
        setActionError(error.message)
      }
    }
  }

  return createPortal(
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view: ${product.name}`}
    >
      <button
        className="modal-backdrop"
        type="button"
        aria-label="Close quick view"
        onClick={onClose}
      />
      <div className="modal-panel">
        <button
          className="modal-close"
          type="button"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="qv-grid">
          <div className="qv-media">
            {product.imageUrl ? (
              <img src={resolveMediaUrl(product.imageUrl)} alt={product.name} />
            ) : (
              <span className="qv-placeholder">
                <Package size={56} strokeWidth={1.2} aria-hidden="true" />
              </span>
            )}
            {discount > 0 && (
              <span className="qv-badge">-{discount}%</span>
            )}
          </div>

          <div className="qv-info">
            {product.category && (
              <p className="qv-category">{product.category}</p>
            )}
            <h2 className="qv-title">{product.name}</h2>

            {product.rating && (
              <div className="qv-rating">
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    size={15}
                    fill={i + 1 <= Math.round(product.rating) ? 'currentColor' : 'none'}
                  />
                ))}
                {product.ratingCount > 0 && (
                  <span>({product.ratingCount} reviews)</span>
                )}
              </div>
            )}

            {product.description && (
              <p className="qv-description">{product.description}</p>
            )}

            <div className="qv-price-row">
              {price != null ? (
                <>
                  <span className="qv-price">{fmt.format(price)}</span>
                  {compareAt && compareAt > price && (
                    <s className="qv-compare">{fmt.format(compareAt)}</s>
                  )}
                </>
              ) : (
                <span className="qv-price-muted">Price unavailable</span>
              )}
            </div>

            <div className="qv-perks">
              <span><Truck size={14} aria-hidden="true" /> Free UK delivery over £50</span>
              <span><ShieldCheck size={14} aria-hidden="true" /> 100% authentic</span>
            </div>

            <div className="qv-actions">
              <button
                className="btn-primary qv-add"
                type="button"
                onClick={handleAddToBasket}
                disabled={product.availableQuantity === 0 || !product.variants?.length}
              >
                <ShoppingBasket size={17} aria-hidden="true" />
                {product.availableQuantity === 0
                  ? 'Out of stock'
                  : !product.variants?.length
                    ? 'Unavailable'
                    : 'Add to basket'}
              </button>
              <button
                className={`qv-wish ${wishlisted ? 'is-wished' : ''}`}
                type="button"
                aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                onClick={async () => {
                  if (!customer) {
                    toggleWishlist(product)
                    return
                  }
                  const variantId = product.variants?.[0]?.id
                  if (!variantId) return
                  try {
                    await toggleServerWishlist(variantId)
                  } catch (error) {
                    setActionError(error.message)
                  }
                }}
              >
                <Heart size={18} fill={wishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>
            {actionError && <p className="store-form-error" role="alert">{actionError}</p>}

            {product.url && (
              <a
                className="qv-full-link"
                href={product.url}
                target="_blank"
                rel="noreferrer"
              >
                View full product <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
