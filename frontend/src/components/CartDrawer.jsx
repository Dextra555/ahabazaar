import { useEffect, useRef } from 'react'
import { ArrowRight, Heart, Minus, Plus, ShoppingBasket, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStore } from '../store.jsx'

const fmt = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })
const freeDeliveryThreshold = 50

export default function CartDrawer() {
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
          {cart.length === 0 ? (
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
              {cart.map((item) => {
                const isSaved = isWishlisted(item.productId || item.id)
                return (
                  <li className="cart-item" key={item.id}>
                    <Link
                      className="cart-item-thumb"
                      to={`/products/${encodeURIComponent(item.productSlug || item.productId || item.id)}`}
                      onClick={() => setCartOpen(false)}
                    >
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} loading="lazy" />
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
                          onClick={() => setQuantity(item.id, item.quantity - 1)}
                        >
                          <Minus size={12} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => setQuantity(item.id, item.quantity + 1)}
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
                        onClick={() => toggleWishlist({ ...item, id: item.productId || item.id })}
                      >
                        <Heart size={14} fill={isSaved ? 'currentColor' : 'none'} />
                        {isSaved ? 'Saved' : 'Save for later'}
                      </button>
                    </div>
                    <button
                      className="cart-remove"
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeFromCart(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="drawer-footer">
            <div className="drawer-total">
              <span>Subtotal</span>
              <strong>{fmt.format(cartTotal)}</strong>
            </div>
            <p className="drawer-free-delivery" role="status">
              {cartTotal >= freeDeliveryThreshold
                ? 'Your basket qualifies for free UK delivery.'
                : `You’re ${fmt.format(freeDeliveryThreshold - cartTotal)} away from free UK delivery.`}
            </p>
            <div
              className="drawer-free-bar"
              role="progressbar"
              aria-label="Free delivery progress"
              aria-valuemin={0}
              aria-valuemax={freeDeliveryThreshold}
              aria-valuenow={Math.min(cartTotal, freeDeliveryThreshold)}
            >
              <div
                className="drawer-free-fill"
                style={{ width: `${Math.min((cartTotal / freeDeliveryThreshold) * 100, 100)}%` }}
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
