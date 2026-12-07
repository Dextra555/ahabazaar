import { useState } from 'react'
import { ArrowRight, ChevronDown, LayoutGrid } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import useApiResource from '../hooks/useApiResource.js'
import getCategoryArtwork from '../utils/categoryArtwork.js'

const links = [
  { label: 'Seasonal edit', href: '#seasonal-edit', route: '/products/new-arrivals' },
  { label: "Today's deals", href: '#sale', route: '/products?onSale=true', featured: true },
  { label: 'New arrivals', href: '#latest-arrivals', route: '/products/new-arrivals' },
]

function Navigation({ onCategorySelect, campaign, categoryImages }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const isHomePage = pathname === '/' && Boolean(onCategorySelect)
  const { data: categories, loading } = useApiResource('/categories?limit=12')
  const getCategoryImage = (category) => getCategoryArtwork(category, categoryImages)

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
                  <div className="mega-menu-layout">
                    <div className="mega-grid">
                      {categories.map((category) => (
                        isHomePage ? (
                          <a
                            href="#top-categories"
                            key={category.id}
                            onClick={(event) => {
                              event.preventDefault()
                              onCategorySelect(category)
                              setMenuOpen(false)
                            }}
                          >
                            {getCategoryImage(category) && (
                              <img src={getCategoryImage(category)} alt="" loading="lazy" />
                            )}
                            <span>{category.name}</span>
                          </a>
                        ) : (
                          <Link
                            to={`/categories/${encodeURIComponent(category.slug)}`}
                            key={category.id}
                            onClick={() => setMenuOpen(false)}
                          >
                            {getCategoryImage(category) && (
                              <img src={getCategoryImage(category)} alt="" loading="lazy" />
                            )}
                            <span>{category.name}</span>
                          </Link>
                        )
                      ))}
                    </div>
                    <aside className="mega-promo">
                      <p>THE AHA BAZAAR EDIT</p>
                      <h2>Everyday favourites, thoughtfully chosen.</h2>
                      <Link
                        to="/products?onSale=true"
                        onClick={() => setMenuOpen(false)}
                      >
                        Explore today’s deals <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </aside>
                  </div>
                )}
                <Link
                  className="mega-footer-link"
                  to={isHomePage ? '#top-categories' : '/categories'}
                  onClick={() => setMenuOpen(false)}
                >
                  View all categories
                </Link>
              </div>
            </>
          )}
        </div>

        {categories.slice(0, 3).map((category) =>
          isHomePage ? (
            <a
              href="#top-categories"
              key={category.id}
              onClick={(event) => {
                event.preventDefault()
                onCategorySelect(category)
              }}
            >
              {category.name}
            </a>
          ) : (
            <Link
              to={`/categories/${encodeURIComponent(category.slug)}`}
              key={category.id}
            >
              {category.name}
            </Link>
          ),
        )}

        {campaign && (
          <Link
            className="navigation-sale navigation-campaign"
            to={isHomePage
              ? campaign.productIds?.length || campaign.collectionCategorySlug ? '#campaign-collection' : '#sale'
              : campaign.collectionCategorySlug
                || campaign.productIds?.length
                ? `/#campaign-collection`
                : '/products?onSale=true'}
            style={{ color: campaign.accentColor }}
          >
            {campaign.name}
          </Link>
        )}

        {links.map((link) => (
          <Link
            className={link.featured ? 'navigation-sale' : ''}
            to={isHomePage ? link.href : link.route}
            key={link.label}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}

export default Navigation
