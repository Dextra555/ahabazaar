import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Search,
  Clock,
  Mail,
  Star,
  X,
  Gift,
  House,
  Monitor,
  Package,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import BackToTop from './components/BackToTop.jsx'
import CategoryCard from './components/CategoryCard.jsx'
import Footer from './components/Footer.jsx'
import FestivalCampaignPopup from './components/FestivalCampaignPopup.jsx'
import AhaWelcomePopup from './components/AhaWelcomePopup.jsx'
import Header from './components/Header.jsx'
import Navigation from './components/Navigation.jsx'
import PromoCarousel from './components/PromoCarousel.jsx'
import HomeBannerCarousel from './components/HomeBannerCarousel.jsx'
import ProductCard from './components/ProductCard.jsx'
import ScrollProgress from './components/ScrollProgress.jsx'
import useApiResource from './hooks/useApiResource.js'
import { apiGet, apiRequest } from './services/api.js'
import getCategoryArtwork from './utils/categoryArtwork.js'
import {
  latestArrivalsStorageKey,
  readLatestArrivalsSettings,
} from './utils/latestArrivals.js'
import { useStore } from './store.jsx'
import { useCustomerSession } from './context/CustomerSessionContext.jsx'
import './App.css'
import './premium.css'

function ProductSection({
  id,
  title,
  description,
  endpoint,
  search,
  selectedCategory,
  defaultCategory,
  tone,
  viewAllHref,
  limit = 4,
  managedSettings,
}) {
  const params = new URLSearchParams({
    limit: String(managedSettings?.managed ? 100 : limit),
  })
  const categorySlug = selectedCategory?.slug || defaultCategory
  if (search) params.set('search', search)
  if (categorySlug) params.set('category', categorySlug)
  const separator = endpoint.includes('?') ? '&' : '?'
  const { data: products, loading, error, retry } = useApiResource(
    `${endpoint}${separator}${params.toString()}`,
  )
  const sectionProducts = managedSettings?.managed
    ? managedSettings.products
      .filter((item) => item.enabled)
      .map((item) => products.find((product) => product.id === item.productId))
      .filter(Boolean)
    : products

  return (
    <section className={`product-section ${tone || ''}`} id={id}>
      <div className="section-heading">
        <div>
          <p className="section-kicker"><span className="kicker-dot" />AHA BAZAAR FAVOURITES</p>
          <h2 className="section-title">{title}</h2>
          {description && <p className="section-description">{description}</p>}
        </div>
        {viewAllHref ? (
          <Link className="text-link" to={viewAllHref}>
            Shop all <ArrowRight size={17} aria-hidden="true" />
          </Link>
        ) : (
          <a className="text-link" href="#top-categories">
            Explore more <ArrowRight size={17} aria-hidden="true" />
          </a>
        )}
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
      ) : sectionProducts.length > 0 ? (
        <div className="product-grid">
          {sectionProducts.slice(0, limit).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <p className="catalog-empty">
          {managedSettings?.managed &&
          !managedSettings.products.some((item) => item.enabled)
            ? 'No products are selected for this collection yet.'
            : endpoint === '/products/best-selling'
            ? 'Public best-selling rankings are not available in this catalog.'
            : search || selectedCategory
            ? 'No products match the selected search or category.'
            : 'No products are available in this collection yet.'}
        </p>
      )}
    </section>
  )
}

function ShoppingCollectionCard({ category, title, description, icon, categoryImages }) {
  const [failedImage, setFailedImage] = useState(false)
  const image = getCategoryArtwork(category, categoryImages)
  const Icon = icon

  return (
    <Link
      className="shopping-collection-card"
      to={`/products?category=${encodeURIComponent(category.slug)}`}
    >
      <span className={`shopping-collection-art${!image || failedImage ? ' has-fallback' : ''}`}>
        {image && !failedImage ? (
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={() => setFailedImage(true)}
          />
        ) : (
          <Icon size={34} strokeWidth={1.4} aria-hidden="true" />
        )}
        {category.productCount > 0 && (
          <span className="shopping-collection-count">{category.productCount} picks</span>
        )}
      </span>
      <span className="shopping-collection-copy">
        <strong>{title}</strong>
        <span>{description}</span>
        <span className="shopping-collection-link">
          Shop collection <ArrowRight size={15} aria-hidden="true" />
        </span>
      </span>
    </Link>
  )
}

function SeasonalShoppingSection({ categories, categoryImages, christmasCampaign }) {
  function findCategory(slugs) {
    return slugs
      .map((slug) => categories.find((category) => category.slug === slug))
      .find((category) => category?.productCount > 0)
  }

  const cards = [
    {
      category: findCategory(['gifts']),
      title: 'Shop gifts by category',
      description: christmasCampaign ? 'Holiday deals for all.' : 'Thoughtful finds for every occasion.',
      icon: Gift,
    },
    {
      category: findCategory(christmasCampaign ? ['christmas', 'decor'] : ['decor', 'christmas']),
      title: christmasCampaign ? 'Holiday decor for every room' : 'Decor for every room',
      description: christmasCampaign ? 'Make every corner feel festive.' : 'Discover pieces for a home with character.',
      icon: Sparkles,
    },
    {
      category: findCategory(['electronics']),
      title: 'Tech Must-Haves',
      description: 'Useful finds for work, home and gifting.',
      icon: Monitor,
    },
    {
      category: findCategory(['gift-boxes-and-bags', 'gifts']),
      title: christmasCampaign ? 'Shop holiday gifts for all' : 'Gift boxes & bags',
      description: christmasCampaign ? 'Find a little something for everyone.' : 'Make every thoughtful gift feel special.',
      icon: Package,
    },
    {
      category: findCategory(['home-cookware-and-storage', 'cookware-and-storage']),
      title: 'Curated Home Essentials',
      description: 'Upgrade your home with useful everyday pieces.',
      icon: House,
    },
  ].filter((card) => card.category)

  if (!cards.length) return null

  return (
    <section className="shopping-collections-section" id="seasonal-shopping">
      <div className="section-heading">
        <div>
          <p className="premium-section-kicker">
            {christmasCampaign ? 'THE CHRISTMAS EDIT' : 'AHA BAZAAR COLLECTIONS'}
          </p>
          <h2 className="section-title">
            {christmasCampaign ? 'A little something for everyone' : 'Shop the Aha edit'}
          </h2>
        </div>
        <p className="premium-section-note">
          {christmasCampaign
            ? 'Seasonal favourites, gathered in one place.'
            : 'Explore thoughtful finds across the collection.'}
        </p>
      </div>
      <div className="shopping-collections-grid">
        {cards.map((card) => (
          <ShoppingCollectionCard
            key={`${card.category.id}-${card.title}`}
            {...card}
            categoryImages={categoryImages}
          />
        ))}
      </div>
    </section>
  )
}

function BrandCollectionsSection({ products, loading, error }) {
  const brands = [...new Set(
    products.map((product) => product.brand?.trim()).filter(Boolean),
  )].slice(0, 8)

  if (loading || error || brands.length === 0) return null

  return (
    <section className="brand-collections-section" id="brand-collections">
      <div className="section-heading">
        <div>
          <p className="premium-section-kicker">AHA BAZAAR SELECTION</p>
          <h2 className="section-title">Discover the <em>brands</em></h2>
        </div>
        <p className="premium-section-note">
          Familiar favourites, thoughtfully brought together.
        </p>
      </div>
      <div className="brand-collection-grid">
        {brands.map((brand) => (
          <Link
            className="brand-collection-card"
            key={brand}
            to={`/products?search=${encodeURIComponent(brand)}`}
            aria-label={`Shop ${brand} products`}
          >
            <span aria-hidden="true">{brand.slice(0, 1).toUpperCase()}</span>
            <strong>{brand}</strong>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  )
}

function RecommendationsSection({ product }) {
  const categorySlug = product?.categories?.[0]?.slug
  const brand = product?.brand?.trim()

  if (!product || (!categorySlug && !brand)) return null

  return (
    <ProductSection
      id="recommended-for-you"
      title="Recommended for you"
      description={`Inspired by your recent interest in ${product.name}.`}
      endpoint="/products"
      search={brand || undefined}
      defaultCategory={categorySlug}
      limit={4}
    />
  )
}

function NewsletterSection() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await apiRequest('/newsletter', {
        method: 'POST',
        body: { email },
      })
      setSubmitted(true)
      setEmail('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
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
            <p>Join our list for updates on new arrivals, exclusive offers and seasonal picks.</p>
          </div>
        </div>
        {submitted ? (
          <p className="newsletter-thanks" role="status">Thank you! You're on the list.</p>
        ) : (
          <div className="newsletter-form-wrap">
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
                maxLength={191}
              />
              <button type="submit" disabled={submitting}>
                {submitting ? 'Subscribing…' : <>Subscribe <ArrowRight size={15} aria-hidden="true" /></>}
              </button>
            </form>
            {error && <p className="newsletter-error" role="alert">{error}</p>}
          </div>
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
  const { customer, wishlistItems } = useCustomerSession()
  const savedItems = customer
    ? wishlistItems.map((item) => ({
        id: item.variantId,
        name: item.productName,
        imageUrl: item.imageUrl,
      }))
    : wishlist

  if (savedItems.length === 0) return null

  return (
    <div id="wishlist-drawer-slot" className="wishlist-banner">
      <p className="wishlist-label">
        ❤️ Your wishlist — {savedItems.length} saved {savedItems.length === 1 ? 'item' : 'items'}
      </p>
      <div className="wishlist-chips">
        {savedItems.map((item) => (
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
  const [categorySearch, setCategorySearch] = useState('')
  const [showAllCategories, setShowAllCategories] = useState(false)
  const [campaigns, setCampaigns] = useState([])
  const [campaignError, setCampaignError] = useState('')
  const [campaignClock, setCampaignClock] = useState(() => Date.now())
  const [searchCategorySelection, setSearchCategorySelection] = useState('')
  const [searchCategorySlug, setSearchCategorySlug] = useState('')
  const [latestArrivals, setLatestArrivals] = useState(readLatestArrivalsSettings)
  const { recentlyViewed } = useStore()
  const campaign = campaigns[0] || null
  const {
    data: homepageBanners,
    loading: homepageBannersLoading,
  } = useApiResource('/homepage-banners/active', { cache: 'no-store' })
  const bannerSlides = homepageBanners.map((banner) => ({
    src: banner.imageUrl,
    mobileSrc: banner.mobileImageUrl,
    alt: banner.altText || banner.name,
    href: banner.linkUrl || '/products',
  }))
  const christmasCampaign = Boolean(
    campaign && (
      campaign.themeKey?.toLowerCase() === 'christmas' ||
      campaign.collectionCategorySlug === 'christmas' ||
      /christmas/i.test(campaign.name)
    ),
  )
  const {
    data: categories,
    loading: categoriesLoading,
    error: categoriesError,
    retry: retryCategories,
  } = useApiResource('/categories?limit=100')
  const {
    data: catalogProducts,
    loading: catalogProductsLoading,
    error: catalogProductsError,
  } = useApiResource('/products?limit=100')
  const categoryImages = new Map()
  catalogProducts.forEach((product) => {
    if (!product.imageUrl) return
    product.categories?.forEach((category) => {
      if (category.slug && !categoryImages.has(category.slug)) {
        categoryImages.set(category.slug, product.imageUrl)
      }
    })
  })
  const visibleCategories = categories.filter((category) =>
    category.name.toLowerCase().includes(categorySearch.trim().toLowerCase()),
  )
  const displayedCategories =
    showAllCategories || categorySearch
      ? visibleCategories
      : visibleCategories.slice(0, 12)
  const christmasCategory = categories.find((category) => category.slug === 'christmas')

  useEffect(() => {
    function refreshLatestArrivals() {
      setLatestArrivals(readLatestArrivalsSettings())
    }

    function handleStorageChange(event) {
      if (event.key === latestArrivalsStorageKey) refreshLatestArrivals()
    }

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('aha-latest-arrivals-change', refreshLatestArrivals)
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('aha-latest-arrivals-change', refreshLatestArrivals)
    }
  }, [])

  useEffect(() => {
    let active = true
    async function refreshCampaign() {
      try {
        const { data } = await apiGet('/campaigns/active')
        if (!Array.isArray(data)) {
          throw new Error('The active campaigns response is invalid.')
        }
        if (active) {
          setCampaigns(data)
          setCampaignError('')
        }
      } catch (error) {
        if (active) {
          setCampaigns([])
          setCampaignError(error instanceof Error ? error.message : 'Campaign information is unavailable.')
        }
      }
    }

    refreshCampaign()
    const timer = window.setInterval(refreshCampaign, 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (campaigns.length === 0) return undefined
    const timer = window.setInterval(() => setCampaignClock(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [campaigns.length])

  useEffect(() => {
    if (searchQuery || searchCategorySlug) {
      document
        .getElementById('search-results')
        ?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [searchCategorySlug, searchQuery])

  function handleSearch(query, categorySlug = '') {
    const trimmedQuery = query.trim()
    setSearchText(trimmedQuery)
    setSearchQuery(trimmedQuery)
    setSelectedCategory(null)
    setSearchCategorySelection(categorySlug)
    setSearchCategorySlug(categorySlug)
  }

  function selectCategory(category) {
    setSelectedCategory(category)
    setSearchCategorySelection('')
    setSearchCategorySlug('')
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
    setSearchCategorySelection('')
    setSearchCategorySlug('')
  }

  return (
    <>
      <ScrollProgress />
      <div className="storefront-chrome">
        <Header
          onSearch={handleSearch}
          searchQuery={searchText}
          onSearchQueryChange={setSearchText}
          campaign={campaign}
          searchCategorySlug={searchCategorySelection}
          onSearchCategoryChange={setSearchCategorySelection}
        />
        <Navigation
          onCategorySelect={selectCategory}
          campaign={campaign}
          categoryImages={categoryImages}
        />
      </div>

      <main
        className={campaign ? 'has-active-campaign' : ''}
        style={campaign ? {
          '--campaign-primary': campaign.primaryColor,
          '--campaign-accent': campaign.accentColor,
          '--campaign-background': campaign.backgroundColor,
        } : undefined}
      >
        <div className="page-shell">
          {(searchQuery || selectedCategory || searchCategorySlug) && (
            <div className="search-notice" role="status">
              {searchQuery && (
                <span>Showing products matching <strong>“{searchQuery}”</strong></span>
              )}
              {(selectedCategory || searchCategorySlug) && (
                <span>
                  Category: <strong>
                    {selectedCategory?.name ||
                      categories.find((category) => category.slug === searchCategorySlug)?.name ||
                      searchCategorySlug}
                  </strong>
                </span>
              )}
              <button type="button" onClick={clearCatalogFilters}>
                Clear filters
              </button>
            </div>
          )}

          <section aria-label="Seasonal promotion" className="hero-section">
            {homepageBannersLoading ? (
              <div
                className="promo-section home-banner-loading"
                role="status"
                aria-label="Loading homepage banners"
              />
            ) : bannerSlides.length ? (
              <>
                <h1 className="visually-hidden">Featured offers from Aha Bazaar</h1>
                <HomeBannerCarousel banners={bannerSlides} />
              </>
            ) : campaign ? (
              <div
                key={campaign.id}
                className={`premium-hero${campaign.animationEnabled ? ' has-campaign-motion' : ''}`}
              >
                <div className="premium-hero-copy">
                  <p className="premium-eyebrow">
                    {[campaign.name, campaign.region].filter(Boolean).join(' · ')}
                  </p>
                  <h1>{campaign.heroTitle}</h1>
                  {campaign.heroSubtitle && (
                    <p className="premium-hero-description">{campaign.heroSubtitle}</p>
                  )}
                  <div className="premium-hero-actions">
                    <a className="premium-button premium-button-light" href={campaign.productIds?.length || campaign.collectionCategorySlug ? '#campaign-collection' : '#top-categories'}>
                      {campaign.heroCtaLabel} <ArrowRight size={17} aria-hidden="true" />
                    </a>
                    {campaign.offerLabel && (
                      <a className="premium-button premium-button-ghost" href={campaign.productIds?.length || campaign.collectionCategorySlug ? '#campaign-collection' : '#top-categories'}>
                        {campaign.offerLabel}
                      </a>
                    )}
                  </div>
                  <div className="premium-hero-meta">
                    <span className="campaign-countdown">
                      <strong>{campaign.endsAt && new Date(campaign.endsAt).getTime() > campaignClock
                        ? (() => {
                          const minutes = Math.max(0, Math.floor((new Date(campaign.endsAt).getTime() - campaignClock) / 60000))
                          const days = Math.floor(minutes / 1440)
                          const hours = Math.floor((minutes % 1440) / 60)
                          return days ? `${days}d ${hours}h` : `${hours}h ${minutes % 60}m`
                        })()
                        : 'Ending soon'}</strong>
                      campaign ends in
                    </span>
                  </div>
                </div>
                {campaign.heroImageUrl && (
                  <div className="premium-hero-media">
                    <picture>
                      {campaign.heroMobileImageUrl && (
                        <source
                          media="(max-width: 760px)"
                          srcSet={campaign.heroMobileImageUrl}
                        />
                      )}
                      <img
                        src={campaign.heroImageUrl}
                        alt={`${campaign.name} campaign`}
                        loading="eager"
                      />
                    </picture>
                    {(campaign.discountPercent || campaign.themeKey) && (
                      <span className="premium-hero-seal">
                        {campaign.discountPercent && (
                          <small>{`${Number(campaign.discountPercent)}% OFF`}</small>
                        )}
                        <strong>LIVE</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                <h1 className="visually-hidden">Fresh picks, everyday essentials</h1>
                <HomeBannerCarousel />
              </>
            )}
          </section>
          {campaignError && (
            <p className="campaign-load-warning" role="status">
              Seasonal campaign details are temporarily unavailable. Showing the regular storefront.
            </p>
          )}

          {campaign && (campaign.productIds?.length > 0 || campaign.collectionCategorySlug) && (
            <ProductSection
              key={campaign.id}
              id="campaign-collection"
              title={campaign.name}
              description={campaign.offerLabel || 'Explore the products selected for this campaign.'}
              endpoint={campaign.productIds?.length ? '/campaigns/active/products' : '/products'}
              defaultCategory={campaign.productIds?.length ? undefined : campaign.collectionCategorySlug}
              limit={8}
            />
          )}

          {(searchQuery || searchCategorySlug) && (
            <ProductSection
              id="search-results"
              title="Search results"
              description="Products in our current catalog matching your search."
              endpoint="/products"
              search={searchQuery}
              defaultCategory={searchCategorySlug}
              limit={8}
            />
          )}

          <section className="category-section" id="top-categories" aria-labelledby="departments-heading">
            <div className="section-heading">
              <div>
                <p className="premium-section-kicker">CURATED DEPARTMENTS</p>
                <h2 className="section-title" id="departments-heading">Shop by <em>category</em></h2>
              </div>
              <p className="premium-section-note">
                Discover everyday essentials, home favourites and festival finds.
              </p>
            </div>
            <div className="category-tools">
              <label className="category-search">
                <Search size={17} aria-hidden="true" />
                <span className="visually-hidden">Search categories</span>
                <input
                  type="search"
                  placeholder="Find a department"
                  value={categorySearch}
                  onChange={(event) => setCategorySearch(event.target.value)}
                />
                {categorySearch && (
                  <button
                    type="button"
                    aria-label="Clear category search"
                    onClick={() => setCategorySearch('')}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </label>
              <span className="category-result-count" aria-live="polite">
                {categoriesLoading
                  ? 'Loading departments'
                  : categorySearch
                    ? `${visibleCategories.length} matching ${visibleCategories.length === 1 ? 'department' : 'departments'}`
                    : `Showing ${displayedCategories.length} of ${categories.length} departments`}
              </span>
              {!categorySearch && categories.length > 12 && (
                <button
                  className="category-view-all"
                  type="button"
                  onClick={() => setShowAllCategories((current) => !current)}
                  aria-expanded={showAllCategories}
                >
                  {showAllCategories ? 'Show curated selection' : 'View all departments'}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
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
            ) : visibleCategories.length > 0 ? (
              <div className="category-grid">
                {displayedCategories.map((category) => (
                  <CategoryCard
                    key={category.id}
                    category={{
                      ...category,
                      imageUrl: category.imageUrl || categoryImages.get(category.slug),
                    }}
                    selected={selectedCategory?.id === category.id}
                    onSelect={selectCategory}
                  />
                ))}
              </div>
            ) : categories.length > 0 ? (
              <div className="category-no-results" role="status">
                <p>No departments match “{categorySearch}”.</p>
                <button type="button" onClick={() => setCategorySearch('')}>
                  Clear search
                </button>
              </div>
            ) : (
              <p className="catalog-empty">No active categories are available yet.</p>
            )}
          </section>

          {!categoriesLoading && !categoriesError && (
            <SeasonalShoppingSection
              categories={categories}
              categoryImages={categoryImages}
              christmasCampaign={christmasCampaign}
            />
          )}

          {christmasCampaign && christmasCategory?.productCount > 0 && (
            <ProductSection
              id="christmas-finds"
              title={`Our top ${christmasCategory.productCount} Christmas decor finds`}
              description="Explore the Christmas collection from our current catalog."
              endpoint="/products"
              defaultCategory={christmasCategory.slug}
              viewAllHref="/products?category=christmas"
              limit={8}
            />
          )}

          <ProductSection
            id="sale"
            title="The limited edit"
            description="Exceptional pantry favourites, considered for less."
            endpoint="/products?onSale=true"
            selectedCategory={selectedCategory}
            tone="sale-section"
          />

          <ProductSection
            id="best-sellers"
            title="Customer favourites"
            description="Popular picks from the Aha Bazaar community."
            endpoint="/products/best-selling"
            selectedCategory={selectedCategory}
            tone="bestseller-section"
          />

          <ProductSection
            id="featured-products"
            title="Featured finds"
            description="A considered selection from across the Aha Bazaar collection."
            endpoint="/products/featured"
          />

          <BrandCollectionsSection
            products={catalogProducts}
            loading={catalogProductsLoading}
            error={catalogProductsError}
          />

          {campaign && (campaign.promotionalImageUrl || campaign.heroImageUrl) && (
            <section
              className="luxury-editorial"
              id="seasonal-edit"
              aria-label={campaign.name}
            >
              <div className="luxury-editorial-copy">
                <p>{campaign.name}</p>
                <h2>{campaign.heroTitle}</h2>
                {(campaign.heroSubtitle || campaign.offerLabel) && (
                  <span>{campaign.heroSubtitle || campaign.offerLabel}</span>
                )}
                <a href={campaign.productIds?.length || campaign.collectionCategorySlug ? '#campaign-collection' : '#top-categories'}>
                  {campaign.heroCtaLabel} <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>
              <div className="luxury-editorial-image">
                <img
                  src={campaign.promotionalImageUrl || campaign.heroImageUrl}
                  alt={campaign.name}
                  loading="lazy"
                />
              </div>
            </section>
          )}

          <ProductSection
            id="sweets-and-savouries"
            title="Sweets & savouries"
            description="Traditional sweets, snacks and savoury favourites."
            endpoint="/products"
            defaultCategory="snacks-and-sweets"
          />

          <ProductSection
            id="kitchen-cookware"
            title="Kitchen & cookware"
            description="Useful cookware and storage for your kitchen."
            endpoint="/products"
            defaultCategory="cookware-and-storage"
          />

          <ProductSection
            id="kitchen-appliances"
            title="Kitchen appliances"
            description="Appliances to make everyday cooking easier."
            endpoint="/products"
            defaultCategory="kitchen-appliances"
          />

          <ProductSection
            id="rice-products"
            title="Rice items"
            description="Rice varieties for everyday meals and special recipes."
            endpoint="/products"
            defaultCategory="rice"
          />

          <ProductSection
            id="chilli-products"
            title="Chilli products"
            description="Whole and crushed chillies for your favourite dishes."
            endpoint="/products"
            search="chilli"
          />

          <PromoCarousel campaigns={campaigns} />

          <ProductSection
            id="daily-essentials"
            title="Food & pantry essentials"
            description="Everyday pantry staples for your kitchen."
            endpoint="/products"
            defaultCategory="pantry-staples"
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
            title={latestArrivals.title}
            description={latestArrivals.subtitle}
            endpoint="/products/new-arrivals"
            selectedCategory={selectedCategory}
            viewAllHref="/products/new-arrivals"
            limit={latestArrivals.productLimit}
            managedSettings={latestArrivals}
          />

          <RecentlyViewedSection />
          <RecommendationsSection product={recentlyViewed[0]} />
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
      <BackToTop />
      <FestivalCampaignPopup campaign={campaign} />
      <AhaWelcomePopup suppress={Boolean(campaign?.popupEnabled)} />
    </>
  )
}

function App() {
  return <AppInner />
}

export default App
