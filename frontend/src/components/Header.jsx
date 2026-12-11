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
import { apiGet, resolveMediaUrl } from '../services/api.js'
import { Link } from 'react-router-dom'
import useApiResource from '../hooks/useApiResource.js'
import { useStore } from '../store.jsx'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'

const currencyFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})

const recentSearchesStorageKey = 'aha-recent-searches'

function readRecentSearches() {
  try {
    const stored = JSON.parse(localStorage.getItem(recentSearchesStorageKey) || '[]')
    return Array.isArray(stored)
      ? stored.filter((search) => typeof search === 'string').slice(0, 6)
      : []
  } catch {
    return []
  }
}

function SearchSuggestions({ query, category, recentSearches, onApply, onClearRecent, onClose }) {
  const [resultState, setResultState] = useState({ key: '', products: [], error: '' })
  const [loadingKey, setLoadingKey] = useState('')
  const searchKey = `${query}\u0000${category}`
  const products = resultState.key === searchKey ? resultState.products : []
  const error = resultState.key === searchKey ? resultState.error : ''
  const loading = loadingKey === searchKey && query.trim().length >= 2

  useEffect(() => {
    if (!query || query.trim().length < 2) {
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoadingKey(searchKey)
      try {
        const params = new URLSearchParams({
          search: query.trim(),
          limit: '6',
        })
        if (category) params.set('category', category)
        const result = await apiGet(
          `/products?${params.toString()}`,
          { signal: controller.signal },
        )
        setResultState({
          key: searchKey,
          products: result.data || [],
          error: '',
        })
      } catch (requestError) {
        if (controller.signal.aborted) return
        setResultState({
          key: searchKey,
          products: [],
          error: requestError instanceof Error
            ? requestError.message
            : 'Search suggestions could not be loaded.',
        })
      } finally {
        if (!controller.signal.aborted) setLoadingKey('')
      }
    }, 280)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [category, query, searchKey])

  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="search-suggestions" role="listbox" aria-label="Search suggestions">
      {!query.trim() && recentSearches.length > 0 && (
        <>
          <p className="suggestion-hint">Recent searches on this device</p>
          {recentSearches.map((search) => (
            <button
              type="button"
              className="suggestion-item search-history-item"
              key={search}
              role="option"
              aria-selected="false"
              onClick={() => {
                onApply(search)
                onClose()
              }}
            >
              <span className="suggestion-thumb" aria-hidden="true"><Search size={15} /></span>
              <span className="suggestion-name">{search}</span>
            </button>
          ))}
          <button className="suggestion-hint search-history-clear" type="button" onClick={onClearRecent}>
            Clear recent searches
          </button>
        </>
      )}
      {loading && <p className="suggestion-hint">Searching…</p>}
      {error && <p className="suggestion-hint" role="alert">{error}</p>}
      {!loading && !error && query.trim().length >= 2 && products.length === 0 && (
        <p className="suggestion-hint">No matches yet — press Enter to search everything.</p>
      )}
      {!loading && !error &&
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
              <img src={resolveMediaUrl(product.imageUrl)} alt="" loading="lazy" />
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
      {!loading && !error && products.length > 0 && (
        <p className="suggestion-hint suggestion-footer">
          Press Enter to see all results
        </p>
      )}
    </div>
  )
}

function Header({
  onSearch,
  searchQuery,
  onSearchQueryChange,
  campaign,
  searchCategorySlug,
  onSearchCategoryChange,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [recentSearches, setRecentSearches] = useState(readRecentSearches)
  const [announcementIndex, setAnnouncementIndex] = useState(0)
  const searchWrapRef = useRef(null)
  const mobileSearchWrapRef = useRef(null)
  const [localSearchCategory, setLocalSearchCategory] = useState('')
  const searchCategory = searchCategorySlug ?? localSearchCategory
  const { cartCount: guestCartCount, cartTotal: guestCartTotal, setCartOpen, wishlist, theme, toggleTheme } = useStore()
  const { customer, cartCount, cartSyncError, wishlistItems } = useCustomerSession()
  const displayedCartCount = customer && !cartSyncError ? cartCount : guestCartCount
  const wishlistCount = customer ? wishlistItems.length : wishlist.length
  const showSearchSuggestions =
    suggestionsOpen &&
    (searchQuery.trim().length === 0 || searchQuery.trim().length >= 2)
  const { data: searchCategories } = useApiResource('/categories?limit=100')
  const announcements = campaign
    ? [
        `${campaign.name} is on now${campaign.offerLabel ? ` — ${campaign.offerLabel}` : ''}`,
        'Free UK delivery over £50',
        'Rated 4.69 / 5 by 1,355+ happy customers',
      ]
    : [
        'Free delivery over £50 across the UK, including the Channel Islands',
        'Discover seasonal collections and new arrivals',
        'Rated 4.69 / 5 by 1,355+ happy customers',
      ]

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAnnouncementIndex((current) => (current + 1) % 3)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        !searchWrapRef.current?.contains(event.target) &&
        !mobileSearchWrapRef.current?.contains(event.target)
      ) {
        setSuggestionsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  function submitSearch(event) {
    event.preventDefault()
    saveRecentSearch(searchQuery)
    onSearch(searchQuery, searchCategory)
    setSuggestionsOpen(false)
    setMenuOpen(false)
  }

  function applySuggestion(value) {
    onSearchQueryChange(value)
    saveRecentSearch(value)
    onSearch(value, searchCategory)
  }

  function saveRecentSearch(value) {
    const search = value.trim()
    if (search.length < 2) return
    const next = [
      search,
      ...recentSearches.filter((entry) => entry.toLowerCase() !== search.toLowerCase()),
    ].slice(0, 6)
    setRecentSearches(next)
    try {
      localStorage.setItem(recentSearchesStorageKey, JSON.stringify(next))
    } catch {
      setRecentSearches(next)
    }
  }

  function clearRecentSearches() {
    setRecentSearches([])
    try {
      localStorage.removeItem(recentSearchesStorageKey)
    } catch {
      setRecentSearches([])
    }
  }

  function updateSearchCategory(value) {
    if (onSearchCategoryChange) {
      onSearchCategoryChange(value)
    } else {
      setLocalSearchCategory(value)
    }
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

        <div className="deliver-to" aria-label="Delivery available across the United Kingdom">
          <MapPin size={17} aria-hidden="true" />
          <span>
            <span className="deliver-top">Deliver to</span>
            <strong className="deliver-location">United Kingdom</strong>
          </span>
        </div>

        <div className="header-search-wrap" ref={searchWrapRef}>
          <form className="site-search" role="search" onSubmit={submitSearch}>
            <label className="visually-hidden" htmlFor="site-search-category">
              Search category
            </label>
            <select
              id="site-search-category"
              aria-label="Search category"
              value={searchCategory}
              onChange={(event) => updateSearchCategory(event.target.value)}
            >
              <option value="">All departments</option>
              {searchCategories.map((category) => (
                <option key={category.id} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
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
          {showSearchSuggestions && (
            <SearchSuggestions
              query={searchQuery}
              category={searchCategory}
              recentSearches={recentSearches}
              onApply={applySuggestion}
              onClearRecent={clearRecentSearches}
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

          <Link
            className="header-action header-action-button"
            to="/wishlist"
            aria-label={`Wishlist, ${wishlistCount} saved items`}
          >
            <span className="basket-icon-wrap">
              <Heart size={20} aria-hidden="true" />
              {wishlistCount > 0 && (
                <span className="basket-count basket-count-wish">
                  {wishlistCount}
                </span>
              )}
            </span>
          </Link>

          <Link
            className="header-action header-account-action"
            to="/account"
            aria-label={customer ? 'Your account' : 'Sign in to Aha Bazaar'}
          >
            {customer?.avatarUrl ? (
              <img
                className="header-avatar"
                src={resolveMediaUrl(customer.avatarUrl)}
                alt=""
              />
            ) : (
              <UserRound size={20} aria-hidden="true" />
            )}
            <span>Account</span>
          </Link>

          <button
            className="header-action basket-action header-action-button"
            type="button"
            aria-label={`Open basket, ${displayedCartCount} items, subtotal`}
            onClick={() => setCartOpen(true)}
          >
            <span className="basket-icon-wrap">
              <ShoppingBasket size={20} aria-hidden="true" />
              <span className="basket-count" aria-hidden="true">{displayedCartCount}</span>
            </span>
            <span className="basket-total-label">
              {displayedCartCount > 0
                ? customer && !cartSyncError ? 'View basket' : currencyFormatter.format(guestCartTotal)
                : 'Basket'}
            </span>
          </button>
        </div>
      </div>

      <div
        className={`mobile-search-wrap ${menuOpen ? 'is-visible' : ''}`}
        ref={mobileSearchWrapRef}
      >
        <form className="site-search" role="search" onSubmit={submitSearch}>
          <label className="visually-hidden" htmlFor="mobile-search-category">
            Search category
          </label>
          <select
            id="mobile-search-category"
            aria-label="Search category"
            value={searchCategory}
            onChange={(event) => updateSearchCategory(event.target.value)}
          >
            <option value="">All</option>
            {searchCategories.map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
          <label className="visually-hidden" htmlFor="mobile-search-input">
            Search products
          </label>
          <input
            id="mobile-search-input"
            type="search"
            placeholder="Search groceries and more"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            onFocus={() => setSuggestionsOpen(true)}
          />
          <button type="submit" aria-label="Search">
            <Search size={19} aria-hidden="true" />
          </button>
        </form>
        {showSearchSuggestions && (
          <SearchSuggestions
            query={searchQuery}
            category={searchCategory}
            recentSearches={recentSearches}
            onApply={applySuggestion}
            onClearRecent={clearRecentSearches}
            onClose={() => setSuggestionsOpen(false)}
          />
        )}
      </div>

      <div className="mobile-menu-slot" data-open={menuOpen}>
        {menuOpen && (
          <nav className="mobile-quick-links" aria-label="Quick links">
            <Link to="/categories" onClick={() => setMenuOpen(false)}>
              All categories
            </Link>
            <Link to="/products?onSale=true" onClick={() => setMenuOpen(false)}>
              Featured offers
            </Link>
            <Link to="/#seasonal-edit" onClick={() => setMenuOpen(false)}>
              Seasonal edit
            </Link>
            <Link to="/products/new-arrivals" onClick={() => setMenuOpen(false)}>
              New arrivals
            </Link>
            {searchCategories.slice(0, 4).map((category) => (
              <Link
                key={category.id}
                to={`/categories/${encodeURIComponent(category.slug)}`}
                onClick={() => setMenuOpen(false)}
              >
                {category.name}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  )
}

export default Header
