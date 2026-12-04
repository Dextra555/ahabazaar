import { useState } from 'react'
import {
  Heart,
  Menu,
  Search,
  ShoppingBasket,
  UserRound,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'

function Header({ onSearch, searchQuery, onSearchQueryChange }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { customer, cartCount } = useCustomerSession()

  function submitSearch(event) {
    event.preventDefault()
    onSearch(searchQuery)
    setMenuOpen(false)
  }

  return (
    <header className="site-header">
      <div className="announcement-bar">
        <span>
          Free delivery over £50 across the UK, including the Channel Islands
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

        <Link className="brand" to="/" aria-label="Aha Bazaar home">
          <img
            src="/images/Aha-Bazaar-1536x1099.webp"
            alt="Aha Bazaar — Bringing home closer"
          />
        </Link>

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
          />
          <button type="submit" aria-label="Search">
            <Search size={19} aria-hidden="true" />
          </button>
        </form>

        <div className="header-actions">
          <Link
            className="header-action"
            to={customer ? '/account' : '/login'}
            aria-label="Sign in to Aha Bazaar"
          >
            <UserRound size={21} aria-hidden="true" />
            <span>Account</span>
          </Link>
          <Link
            className="header-action"
            to="/wishlist"
            aria-label="View wishlist"
          >
            <Heart size={21} aria-hidden="true" />
            <span>Wishlist</span>
          </Link>
          <Link
            className="header-action basket-action"
            to="/cart"
            aria-label={`View basket${cartCount ? `, ${cartCount} items` : ''}`}
          >
            <ShoppingBasket size={21} aria-hidden="true" />
            <span>Basket{cartCount > 0 ? ` (${cartCount})` : ''}</span>
          </Link>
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
            <Link to="/categories" onClick={() => setMenuOpen(false)}>
              Shop categories
            </Link>
            <Link to="/products?onSale=true" onClick={() => setMenuOpen(false)}>
              Offers
            </Link>
            <Link to="/products?category=daily-essentials" onClick={() => setMenuOpen(false)}>
              Daily essentials
            </Link>
            <Link to="/products?category=vegetables" onClick={() => setMenuOpen(false)}>
              Vegetables
            </Link>
          </nav>
        )}
      </div>
    </header>
  )
}

export default Header
