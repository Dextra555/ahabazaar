import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Heart, Minus, Plus, ShoppingBasket, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'
import { apiRequest, resolveMediaUrl } from '../services/api.js'

const fmt = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })
const freeDeliveryThreshold = 50

export default function CartDrawer() {
  const { customer, wishlistItems, refreshCartCount, toggleServerWishlist } = useCustomerSession()
  const {
    cart,
    cartTotal,
    cartOpen,
    setCartOpen,
    removeFromCart,
    setQuantity,
    isWishlisted,
    toggleWishlist,
  } = useStore()
  const panelRef = useRef(null)
  const [serverCart, setServerCart] = useState(null)
  const [drawerError, setDrawerError] = useState('')

  useEffect(() => {
    if (!cartOpen || !customer) {
      setServerCart(null)
      setDrawerError('')
      return undefined
    }

    let active = true
    apiRequest('/cart')
      .then(({ data }) => {
        if (active) {
          setServerCart(data)
          setDrawerError('')
        }
      })
      .catch((error) => {
        if (active) {
          setServerCart({ items: [], total: 0, hasUnavailableItems: false })
          setDrawerError(error instanceof Error ? error.message : 'Your basket could not be refreshed.')
        }
      })
    return () => {
      active = false
    }
  }, [cartOpen, customer])

  const displayCart = customer
    ? (serverCart?.items || []).map((item) => ({
        id: item.variantId,
        productId: item.productId,
        variantId: item.variantId,
        productSlug: item.productSlug,
        name: item.productName,
        variantName: item.variantName,
        price: item.price,
        imageUrl: item.imageUrl,
        quantity: item.quantity,
      }))
    : cart
  const displayTotal = customer
    ? displayCart.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0)
    : cartTotal

  async function updateServerQuantity(item, quantity) {
    setDrawerError('')
    try {
      if (quantity <= 0) {
        await apiRequest(`/cart/items/${encodeURIComponent(item.variantId)}`, {
          method: 'DELETE',
        })
      } else {
        await apiRequest(`/cart/items/${encodeURIComponent(item.variantId)}`, {
          method: 'PUT',
          body: { quantity },
        })
      }
      await refreshCartCount()
      const { data } = await apiRequest('/cart')
      setServerCart(data)
    } catch (error) {
      setDrawerError(error instanceof Error ? error.message : 'Your basket could not be updated.')
    }
  }

  useEffect(() => {
    if (!cartOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => { document.body.style.overflow = prev }
  }, [cartOpen])

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape') setCartOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [setCartOpen])

  if (!cartOpen) return null

  return (
    <div className="drawer-overlay" role="dialog" aria-modal="true" aria-label="Your basket">
      <button
        className="drawer-backdrop"
        type="button"
        aria-label="Close basket"
        onClick={() => setCartOpen(false)}
      />
      <div className="drawer-panel" ref={panelRef} tabIndex={-1}>
        <div className="drawer-header">
          <span className="drawer-title">
            <ShoppingBasket size={20} aria-hidden="true" />
            Your basket
          </span>
          <button
            className="drawer-close"
            type="button"
            aria-label="Close basket"
            onClick={() => setCartOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {drawerError && (
            <p className="drawer-error" role="alert">{drawerError}</p>
          )}
          {displayCart.length === 0 ? (
            <div className="drawer-empty">
              <ShoppingBasket size={48} strokeWidth={1.2} aria-hidden="true" />
              <p>Your basket is empty</p>
              <button
                className="btn-primary"
                type="button"
                onClick={() => setCartOpen(false)}
              >
                Continue shopping
              </button>
            </div>
          ) : (
            <ul className="cart-list">
              {displayCart.map((item) => {
                const isSaved =
                  wishlistItems.some((savedItem) => savedItem.productId === (item.productId || item.id)) ||
                  isWishlisted(item.productId || item.id)
                return (
                  <li className="cart-item" key={item.id}>
                    <Link
                      className="cart-item-thumb"
                      to={`/products/${encodeURIComponent(item.productSlug || item.productId || item.id)}`}
                      onClick={() => setCartOpen(false)}
                    >
                      {item.imageUrl ? (
                        <img src={resolveMediaUrl(item.imageUrl)} alt={item.name} loading="lazy" />
                      ) : (
                        <ShoppingBasket size={22} aria-hidden="true" />
                      )}
                    </Link>
                    <div className="cart-item-info">
                      <Link
                        className="cart-item-name"
                        to={`/products/${encodeURIComponent(item.productSlug || item.productId || item.id)}`}
                        onClick={() => setCartOpen(false)}
                      >
                        {item.name}
                      </Link>
                      <p className="cart-item-price">
                        {item.price != null ? fmt.format(item.price) : 'Price unavailable'}
                      </p>
                      <div className="cart-qty">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => customer
                            ? updateServerQuantity(item, item.quantity - 1)
                            : setQuantity(item.id, item.quantity - 1)}
                        >
                          <Minus size={12} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => customer
                            ? updateServerQuantity(item, item.quantity + 1)
                            : setQuantity(item.id, item.quantity + 1)}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button
                        className={`cart-item-save ${isSaved ? 'is-saved' : ''}`}
                        type="button"
                        aria-label={
                          isSaved
                            ? `Remove ${item.name} from wishlist`
                            : `Save ${item.name} for later`
                        }
                        aria-pressed={isSaved}
                        onClick={async () => {
                          if (!customer) {
                            toggleWishlist({ ...item, id: item.productId || item.id })
                            return
                          }
                          try {
                            await toggleServerWishlist(item.variantId)
                          } catch (error) {
                            setDrawerError(error.message)
                          }
                        }}
                      >
                        <Heart size={14} fill={isSaved ? 'currentColor' : 'none'} />
                        {isSaved ? 'Saved' : 'Save for later'}
                      </button>
                    </div>
                    <button
                      className="cart-remove"
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => customer
                        ? updateServerQuantity(item, 0)
                        : removeFromCart(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {displayCart.length > 0 && (
          <div className="drawer-footer">
            <div className="drawer-total">
              <span>Subtotal</span>
              <strong>{fmt.format(displayTotal)}</strong>
            </div>
            <p className="drawer-free-delivery" role="status">
              {displayTotal >= freeDeliveryThreshold
                ? 'Your basket qualifies for free UK delivery.'
                : `You’re ${fmt.format(freeDeliveryThreshold - displayTotal)} away from free UK delivery.`}
            </p>
            <div
              className="drawer-free-bar"
              role="progressbar"
              aria-label="Free delivery progress"
              aria-valuemin={0}
              aria-valuemax={freeDeliveryThreshold}
              aria-valuenow={Math.min(displayTotal, freeDeliveryThreshold)}
            >
              <div
                className="drawer-free-fill"
                style={{ width: `${Math.min((displayTotal / freeDeliveryThreshold) * 100, 100)}%` }}
              />
            </div>
            <Link
              className="btn-primary btn-checkout"
              to="/checkout"
              onClick={() => setCartOpen(false)}
            >
              Checkout <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
