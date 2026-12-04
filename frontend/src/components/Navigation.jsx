import { useState } from 'react'
import { ChevronDown, LayoutGrid } from 'lucide-react'
import useApiResource from '../hooks/useApiResource.js'

const links = [
  { label: 'Indian groceries', href: '#daily-essentials' },
  { label: 'Vegetables', href: '#vegetables' },
  { label: 'Snacks & sweets', href: '#top-categories' },
  { label: 'Puja essentials', href: '#top-categories' },
  { label: 'Kitchenware', href: '#top-categories' },
  { label: 'New arrivals', href: '#latest-arrivals' },
  { label: 'Sale', href: '#sale', featured: true },
]

function Navigation({ onCategorySelect }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { data: categories, loading } = useApiResource('/categories?limit=12')

  return (
    <nav className="desktop-navigation" aria-label="Main navigation">
      <div className="navigation-inner">
        <div className="nav-all-wrap">
          <button
            className="nav-all-button"
            type="button"
            aria-expanded={menuOpen}
            aria-label="Browse all categories"
            onClick={() => setMenuOpen((open) => !open)}
            onMouseEnter={() => setMenuOpen(true)}
          >
            <LayoutGrid size={15} aria-hidden="true" />
            All categories
            <ChevronDown size={13} aria-hidden="true" />
          </button>

          {menuOpen && (
            <>
              <button
                className="nav-all-backdrop"
                type="button"
                aria-label="Close categories menu"
                onClick={() => setMenuOpen(false)}
              />
              <div className="nav-mega-menu">
                <p className="mega-heading">Shop by department</p>
                {loading ? (
                  <div className="mega-grid" aria-busy="true">
                    {Array.from({ length: 8 }, (_, index) => (
                      <span className="mega-skeleton" key={index} />
                    ))}
                  </div>
                ) : (
                  <div className="mega-grid">
                    {categories.map((category) => (
                      <a
                        href="#top-categories"
                        key={category.id}
                        onClick={(event) => {
                          if (onCategorySelect) {
                            event.preventDefault()
                            onCategorySelect(category)
                            setMenuOpen(false)
                          }
                        }}
                      >
                        {category.imageUrl && (
                          <img src={category.imageUrl} alt="" loading="lazy" />
                        )}
                        <span>{category.name}</span>
                      </a>
                    ))}
                  </div>
                )}
                <a
                  className="mega-footer-link"
                  href="#top-categories"
                  onClick={() => setMenuOpen(false)}
                >
                  View all categories
                </a>
              </div>
            </>
          )}
        </div>

        {links.map((link) => (
          <a
            className={link.featured ? 'navigation-sale' : ''}
            href={link.href}
            key={link.label}
          >
            {link.label}
          </a>
        ))}
      </div>
    </nav>
  )
}

export default Navigation
