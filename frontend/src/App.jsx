import { useEffect, useState } from 'react'
import { ArrowRight, ShieldCheck, Star, Truck } from 'lucide-react'
import Banner from './components/Banner.jsx'
import CategoryCard from './components/CategoryCard.jsx'
import CustomerLayout from './components/CustomerLayout.jsx'
import ProductCard from './components/ProductCard.jsx'
import useApiResource from './hooks/useApiResource.js'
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
          <p className="section-kicker">AHA BAZAAR FAVOURITES</p>
          <h2>{title}</h2>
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
          <p>We couldn’t load {title.toLowerCase()}: {error}</p>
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

function App() {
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
    <CustomerLayout
        onSearch={handleSearch}
        searchQuery={searchText}
        onSearchQueryChange={setSearchText}
    >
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
            <Banner
              image="/images/Aha_Christmas26_Banner-scaled.webp"
              alt="Aha Bazaar Christmas gifts and festive food promotion"
              href="#top-categories"
              label="Shop Christmas gifts"
              variant="hero-banner"
            />
            <div className="hero-note">
              <span className="hero-note-mark" aria-hidden="true">
                ✦
              </span>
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
                <p className="section-kicker">A LITTLE TASTE OF HOME</p>
                <h2>Shop by category</h2>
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
                <p>We couldn’t load categories: {categoriesError}</p>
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
    </CustomerLayout>
  )
}

export default App
