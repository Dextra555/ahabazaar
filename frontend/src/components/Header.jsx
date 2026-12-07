import { useEffect, useRef, useState } from 'react'
import {
  Heart,
  MapPin,
  Menu,
  Moon,
  Search,
  ShoppingBasket,
  Sun,
  UserRound,
  X,
} from 'lucide-react'
import { apiGet } from '../services/api.js'
import { useStore } from '../store.jsx'

const currencyFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})

const announcements = [
  'Free delivery over £50 across the UK, including the Channel Islands',
  'New festive arrivals — shop Christmas gifts today',
  'Rated 4.69 / 5 by 1,355+ happy customers',
]

function SearchSuggestions({ query, onApply, onClose }) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setProducts([])
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const result = await apiGet(
          `/products?search=${encodeURIComponent(query.trim())}&limit=6`,
          { signal: controller.signal },
        )
        setProducts(result.data || [])
      } catch {
        if (controller.signal.aborted) return
        setProducts([])
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 280)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="search-suggestions" role="listbox" aria-label="Search suggestions">
      {loading && <p className="suggestion-hint">Searching…</p>}
      {!loading && products.length === 0 && (
        <p className="suggestion-hint">No matches yet — press Enter to search everything.</p>
      )}
      {!loading &&
        products.map((product) => (
          <button
            type="button"
            className="suggestion-item"
            key={product.id}
            role="option"
            aria-selected="false"
            onClick={() => {
              onApply(product.name)
              onClose()
            }}
          >
            {product.imageUrl ? (
              <img src={product.imageUrl} alt="" loading="lazy" />
            ) : (
              <span className="suggestion-thumb" aria-hidden="true">
                <Search size={15} />
              </span>
            )}
            <span className="suggestion-name">{product.name}</span>
            {product.price != null && (
              <span className="suggestion-price">
                {currencyFormatter.format(product.price)}
              </span>
            )}
          </button>
        ))}
      {!loading && products.length > 0 && (
        <p className="suggestion-hint suggestion-footer">
          Press Enter to see all results
        </p>
      )}
    </div>
  )
}

function Header({ onSearch, searchQuery, onSearchQueryChange }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [announcementIndex, setAnnouncementIndex] = useState(0)
  const searchWrapRef = useRef(null)
  const { cartCount, cartTotal, setCartOpen, wishlist, theme, toggleTheme } = useStore()

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAnnouncementIndex((current) => (current + 1) % announcements.length)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    function handleOutsideClick(event) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setSuggestionsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  function submitSearch(event) {
    event.preventDefault()
    onSearch(searchQuery)
    setSuggestionsOpen(false)
    setMenuOpen(false)
  }

  function applySuggestion(value) {
    onSearchQueryChange(value)
    onSearch(value)
  }

  return (
    <header className="site-header">
      <div className="announcement-bar">
        <span key={announcementIndex} className="announcement-text">
          {announcements[announcementIndex]}
        </span>
      </div>

      <div className="header-main">
        <button
          className="icon-button mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>

        <a className="brand" href="/" aria-label="Aha Bazaar home">
          <img
            src="/images/Aha-Bazaar-1536x1099.webp"
            alt="Aha Bazaar — Bringing home closer"
          />
        </a>

        <a className="deliver-to" href="#top-categories" aria-label="Delivery location">
          <MapPin size={17} aria-hidden="true" />
          <span>
            <span className="deliver-top">Deliver to</span>
            <strong className="deliver-location">United Kingdom</strong>
          </span>
        </a>

        <div className="header-search-wrap" ref={searchWrapRef}>
          <form className="site-search" role="search" onSubmit={submitSearch}>
            <label className="visually-hidden" htmlFor="site-search-input">
              Search products
            </label>
            <input
              id="site-search-input"
              type="search"
              placeholder="Search for groceries, brands and more"
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
              onFocus={() => setSuggestionsOpen(true)}
              autoComplete="off"
            />
            <button type="submit" aria-label="Search">
              <Search size={19} aria-hidden="true" />
            </button>
          </form>
          {suggestionsOpen && searchQuery && searchQuery.trim().length >= 2 && (
            <SearchSuggestions
              query={searchQuery}
              onApply={applySuggestion}
              onClose={() => setSuggestionsOpen(false)}
            />
          )}
        </div>

        <div className="header-actions">
          <button
            className="header-action header-action-button"
            type="button"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          <button
            className="header-action header-action-button"
            type="button"
            aria-label={`Wishlist, ${wishlist.length} saved items`}
            onClick={() =>
              document.getElementById('wishlist-drawer-slot')?.scrollIntoView({ behavior: 'smooth' })
            }
          >
            <span className="basket-icon-wrap">
              <Heart size={20} aria-hidden="true" />
              {wishlist.length > 0 && (
                <span className="basket-count basket-count-wish">
                  {wishlist.length}
                </span>
              )}
            </span>
          </button>

          <a
            className="header-action"
            href="https://www.ahabazaar.co.uk/my-account/"
            target="_blank"
            rel="noreferrer"
            aria-label="Sign in to Aha Bazaar"
          >
            <UserRound size={20} aria-hidden="true" />
            <span>Account</span>
          </a>

          <button
            className="header-action basket-action header-action-button"
            type="button"
            aria-label={`Open basket, ${cartCount} items, subtotal`}
            onClick={() => setCartOpen(true)}
          >
            <span className="basket-icon-wrap">
              <ShoppingBasket size={20} aria-hidden="true" />
              <span className="basket-count" aria-hidden="true">{cartCount}</span>
            </span>
            <span className="basket-total-label">
              {cartCount > 0 ? currencyFormatter.format(cartTotal) : 'Basket'}
            </span>
          </button>
        </div>
      </div>

      <div className={`mobile-search-wrap ${menuOpen ? 'is-visible' : ''}`}>
        <form className="site-search" role="search" onSubmit={submitSearch}>
          <label className="visually-hidden" htmlFor="mobile-search-input">
            Search products
          </label>
          <input
            id="mobile-search-input"
            type="search"
            placeholder="Search groceries and more"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
          />
          <button type="submit" aria-label="Search">
            <Search size={19} aria-hidden="true" />
          </button>
        </form>
      </div>

      <div className="mobile-menu-slot" data-open={menuOpen}>
        {menuOpen && (
          <nav className="mobile-quick-links" aria-label="Quick links">
            <a href="#top-categories" onClick={() => setMenuOpen(false)}>
              Shop categories
            </a>
            <a href="#sale" onClick={() => setMenuOpen(false)}>
              Offers
            </a>
            <a href="#daily-essentials" onClick={() => setMenuOpen(false)}>
              Daily essentials
            </a>
            <a href="#vegetables" onClick={() => setMenuOpen(false)}>
              Vegetables
            </a>
          </nav>
        )}
      </div>
    </header>
  )
}

export default Header
