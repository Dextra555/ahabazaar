import { useEffect, useState } from 'react'
import { ArrowRight, Clock, Mail, ShieldCheck, Star, Truck } from 'lucide-react'
import Banner from './components/Banner.jsx'
import BackToTop from './components/BackToTop.jsx'
import CartDrawer from './components/CartDrawer.jsx'
import CategoryCard from './components/CategoryCard.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import Navigation from './components/Navigation.jsx'
import ProductCard from './components/ProductCard.jsx'
import ScrollProgress from './components/ScrollProgress.jsx'
import Toasts from './components/Toasts.jsx'
import useApiResource from './hooks/useApiResource.js'
import { StoreProvider, useStore } from './store.jsx'
import './App.css'

function ProductSection({
  id,
  title,
  description,
  endpoint,
  search,
  selectedCategory,
  defaultCategory,
  tone,
  limit = 4,
}) {
  const params = new URLSearchParams({ limit: String(limit) })
  const categorySlug = selectedCategory?.slug || defaultCategory
  if (search) params.set('search', search)
  if (categorySlug) params.set('category', categorySlug)
  const separator = endpoint.includes('?') ? '&' : '?'
  const { data: products, loading, error, retry } = useApiResource(
    `${endpoint}${separator}${params.toString()}`,
  )

  return (
    <section className={`product-section ${tone || ''}`} id={id}>
      <div className="section-heading">
        <div>
          <p className="section-kicker"><span className="kicker-dot" />AHA BAZAAR FAVOURITES</p>
          <h2 className="section-title">{title}</h2>
          {description && <p className="section-description">{description}</p>}
        </div>
        <a className="text-link" href="#top-categories">
          Explore more <ArrowRight size={17} aria-hidden="true" />
        </a>
      </div>

      {loading ? (
        <div className="product-grid" aria-label={`Loading ${title}`} aria-busy="true">
          {Array.from({ length: limit }, (_, index) => (
            <div className="product-skeleton" key={index} />
          ))}
        </div>
      ) : error ? (
        <div className="catalog-state catalog-error" role="alert">
          <p>We couldn't load {title.toLowerCase()}: {error}</p>
          <button type="button" onClick={retry}>Try again</button>
        </div>
      ) : products.length > 0 ? (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <p className="catalog-empty">
          {endpoint === '/products/best-selling'
            ? 'Public best-selling rankings are not available in this catalog.'
            : search || selectedCategory
            ? 'No products match the selected search or category.'
            : 'No products are available in this collection yet.'}
        </p>
      )}
    </section>
  )
}

function NewsletterSection() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    if (!email.trim()) return
    setSubmitted(true)
    setEmail('')
  }

  return (
    <section className="newsletter-section" aria-label="Newsletter signup">
      <div className="newsletter-inner">
        <div className="newsletter-copy">
          <span className="newsletter-icon" aria-hidden="true">
            <Mail size={26} />
          </span>
          <div>
            <h2>Get the best deals first</h2>
            <p>New arrivals, exclusive offers and seasonal picks — straight to your inbox.</p>
          </div>
        </div>
        {submitted ? (
          <p className="newsletter-thanks">🎉 Thank you! You're on the list.</p>
        ) : (
          <form className="newsletter-form" onSubmit={handleSubmit}>
            <label className="visually-hidden" htmlFor="newsletter-email">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              placeholder="Your email address"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <button type="submit">
              Subscribe <ArrowRight size={15} aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </section>
  )
}

function RecentlyViewedSection() {
  const { recentlyViewed } = useStore()

  if (recentlyViewed.length === 0) return null

  return (
    <section className="product-section" id="recently-viewed">
      <div className="section-heading">
        <div>
          <p className="section-kicker">
            <span className="kicker-dot" />
            <Clock size={11} aria-hidden="true" />
            RECENTLY VIEWED
          </p>
          <h2 className="section-title">Pick up where you left off</h2>
        </div>
      </div>
      <div className="product-grid">
        {recentlyViewed.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  )
}

function WishlistSection() {
  const { wishlist } = useStore()

  if (wishlist.length === 0) return null

  return (
    <div id="wishlist-drawer-slot" className="wishlist-banner">
      <p className="wishlist-label">
        ❤️ Your wishlist — {wishlist.length} saved {wishlist.length === 1 ? 'item' : 'items'}
      </p>
      <div className="wishlist-chips">
        {wishlist.map((item) => (
          <span className="wishlist-chip" key={item.id}>
            {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" />}
            {item.name}
          </span>
        ))}
      </div>
    </div>
  )
}

function AppInner() {
  const [searchText, setSearchText] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const {
    data: categories,
    loading: categoriesLoading,
    error: categoriesError,
    retry: retryCategories,
  } = useApiResource('/categories?limit=12')

  useEffect(() => {
    if (searchQuery) {
      document
        .getElementById('search-results')
        ?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [searchQuery])

  function handleSearch(query) {
    const trimmedQuery = query.trim()
    setSearchText(trimmedQuery)
    setSearchQuery(trimmedQuery)
  }

  function selectCategory(category) {
    setSelectedCategory(category)
    requestAnimationFrame(() =>
      document
        .getElementById('sale')
        ?.scrollIntoView({ behavior: 'smooth' }),
    )
  }

  function clearCatalogFilters() {
    setSearchText('')
    setSearchQuery('')
    setSelectedCategory(null)
  }

  return (
    <>
      <ScrollProgress />
      <Header
        onSearch={handleSearch}
        searchQuery={searchText}
        onSearchQueryChange={setSearchText}
      />
      <Navigation onCategorySelect={selectCategory} />

      <main>
        <div className="page-shell">
          {(searchQuery || selectedCategory) && (
            <div className="search-notice" role="status">
              {searchQuery && (
                <span>Showing products matching <strong>“{searchQuery}”</strong></span>
              )}
              {selectedCategory && (
                <span>Category: <strong>{selectedCategory.name}</strong></span>
              )}
              <button type="button" onClick={clearCatalogFilters}>
                Clear filters
              </button>
            </div>
          )}

          <section aria-label="Seasonal promotion" className="hero-section">
            <div className="hero-grid">
              <div className="hero-copy">
                <p className="hero-eyebrow">🎄 Festive season</p>
                <h1 className="hero-heading">
                  Taste of home,<br />delivered to your <em>door.</em>
                </h1>
                <p className="hero-sub">
                  Authentic Indian groceries, fresh vegetables and festive finds — shipped across the UK in 2–4 days.
                </p>
                <div className="hero-cta-row">
                  <a className="hero-cta" href="#top-categories">Shop now</a>
                  <a className="hero-cta-secondary" href="#sale">View offers</a>
                </div>
                <div className="hero-stats">
                  <div className="hero-stat">
                    <strong>1,355+</strong>
                    <span>Happy customers</span>
                  </div>
                  <div className="hero-stat">
                    <strong>4.69 ★</strong>
                    <span>Average rating</span>
                  </div>
                  <div className="hero-stat">
                    <strong>500+</strong>
                    <span>Products</span>
                  </div>
                </div>
              </div>
              <div className="hero-media">
                <img
                  src="/images/Aha_Christmas26_Banner-scaled.webp"
                  alt="Aha Bazaar festive food and gifts"
                  loading="eager"
                />
                <div className="hero-chip hero-chip-1">
                  <ShieldCheck size={16} aria-hidden="true" />
                  100% Authentic
                </div>
                <div className="hero-chip hero-chip-2">
                  <Truck size={16} aria-hidden="true" />
                  Free delivery over £50
                </div>
              </div>
            </div>
            <div className="hero-note">
              <span className="hero-note-mark" aria-hidden="true">✦</span>
              <span>Good food. Great memories. Delivered across the UK.</span>
            </div>
          </section>

          <section className="trust-strip" aria-label="Why shop with Aha Bazaar">
            <div className="trust-item">
              <Truck size={21} aria-hidden="true" />
              <span>Free UK delivery over £50</span>
            </div>
            <div className="trust-item">
              <Star size={20} aria-hidden="true" />
              <span>Rated 4.69 by our customers</span>
            </div>
            <div className="trust-item">
              <ShieldCheck size={21} aria-hidden="true" />
              <span>Authentic favourites, carefully selected</span>
            </div>
          </section>

          {searchQuery && (
            <ProductSection
              id="search-results"
              title="Search results"
              description="Products in our current catalog matching your search."
              endpoint="/products"
              search={searchQuery}
              selectedCategory={selectedCategory}
              limit={8}
            />
          )}

          <section className="category-section" id="top-categories">
            <div className="section-heading">
              <div>
                <p className="section-kicker"><span className="kicker-dot" />A LITTLE TASTE OF HOME</p>
                <h2 className="section-title">Shop by <span className="title-accent">category</span></h2>
                <p className="section-description">
                  Discover the ingredients, treats and traditions you love.
                </p>
              </div>
              <a className="text-link" href="#sale">
                Browse the offers <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>
            {categoriesLoading ? (
              <div className="category-grid" aria-label="Loading categories" aria-busy="true">
                {Array.from({ length: 6 }, (_, index) => (
                  <div className="category-skeleton" key={index} />
                ))}
              </div>
            ) : categoriesError ? (
              <div className="catalog-state catalog-error" role="alert">
                <p>We couldn't load categories: {categoriesError}</p>
                <button type="button" onClick={retryCategories}>Try again</button>
              </div>
            ) : categories.length > 0 ? (
              <div className="category-grid">
                {categories.map((category) => (
                  <CategoryCard
                    key={category.id}
                    category={category}
                    selected={selectedCategory?.id === category.id}
                    onSelect={selectCategory}
                  />
                ))}
              </div>
            ) : (
              <p className="catalog-empty">No active categories are available yet.</p>
            )}
          </section>

          <ProductSection
            id="sale"
            title="Top sale products"
            description="A few pantry favourites, at lovely prices."
            endpoint="/products?onSale=true"
            selectedCategory={selectedCategory}
            tone="sale-section"
          />

          <section className="promo-section" aria-label="Aha Bazaar promotions">
            <div className="promo-copy">
              <p className="section-kicker">MAKE EVERYDAY COOKING SPECIAL</p>
              <h2>Find something lovely for your kitchen.</h2>
              <p>
                From trusted cookware to the flavours that make a meal feel
                like home.
              </p>
              <a
                className="button button-light"
                href="https://www.ahabazaar.co.uk/product-category/kitchen-appliances/"
                target="_blank"
                rel="noreferrer"
              >
                Explore kitchenware <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>
            <Banner
              image="/images/Avias-banner-1.webp"
              alt="Avias cookware promotion"
              href="https://www.ahabazaar.co.uk/product-category/kitchen-appliances/"
              label="Explore Avias cookware"
              variant="promo-banner"
            />
          </section>

          <ProductSection
            id="daily-essentials"
            title="Daily essentials"
            description="The everyday staples that keep your kitchen ready."
            endpoint="/products"
            defaultCategory="daily-essentials"
            selectedCategory={selectedCategory}
          />

          <section className="vegetable-feature" id="vegetables">
            <div className="vegetable-feature-art">
              <img
                src="/images/Vegetables.svg"
                alt="Aha Bazaar vegetable assortment illustration"
                loading="lazy"
              />
            </div>
            <div className="vegetable-feature-copy">
              <p className="section-kicker">FRESH PICKS FOR YOUR TABLE</p>
              <h2>Bring a little colour to every meal.</h2>
              <p>
                Find much-loved Indian vegetables and greens for all your
                favourite home-cooked recipes.
              </p>
              <a className="button button-green" href="#vegetable-products">
                Shop vegetables <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>
          </section>

          <ProductSection
            id="vegetable-products"
            title="Vegetables"
            description="Fresh ingredients for the dishes you grew up with."
            endpoint="/products"
            defaultCategory="vegetables"
            selectedCategory={selectedCategory}
            tone="vegetable-section"
          />

          <ProductSection
            id="latest-arrivals"
            title="Latest arrivals"
            description="New pantry finds, ready to make their way into your kitchen."
            endpoint="/products/new-arrivals"
            selectedCategory={selectedCategory}
          />

          <ProductSection
            id="best-sellers"
            title="Best sellers"
            description="Only products with a public sales ranking appear here."
            endpoint="/products/best-selling"
            selectedCategory={selectedCategory}
            tone="bestseller-section"
          />

          <RecentlyViewedSection />
          <WishlistSection />
          <NewsletterSection />

          <section className="review-banner" aria-label="Customer reviews">
            <div className="review-stars" aria-label="4.69 out of 5 stars">
              {Array.from({ length: 5 }, (_, index) => (
                <Star key={index} size={19} fill="currentColor" />
              ))}
            </div>
            <p className="review-quote">
              “Our customers say <strong>Excellent</strong>”
            </p>
            <p className="review-summary">
              4.69 / 5 <span aria-hidden="true">·</span> Based on 1,355 reviews
            </p>
          </section>
        </div>
      </main>

      <Footer />
      <CartDrawer />
      <Toasts />
      <BackToTop />
    </>
  )
}

function App() {
  return (
    <StoreProvider>
      <AppInner />
    </StoreProvider>
  )
}

export default App
