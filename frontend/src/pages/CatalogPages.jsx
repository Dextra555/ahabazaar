import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Heart, ShoppingBasket } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import CategoryCard from '../components/CategoryCard.jsx'
import CustomerLayout from '../components/CustomerLayout.jsx'
import ProductCard from '../components/ProductCard.jsx'
import useApiRecord from '../hooks/useApiRecord.js'
import useApiResource from '../hooks/useApiResource.js'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'
import { useStore } from '../store.jsx'
import './StorePages.css'

function CatalogState({ error, retry }) {
  return (
    <div className="store-state store-error" role="alert">
      <p>{error}</p>
      {retry && <button type="button" onClick={retry}>Try again</button>}
    </div>
  )
}

function ProductCollection({
  endpoint = '/products',
  title,
  description,
  categorySlug,
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [draft, setDraft] = useState({
    search: searchParams.get('search') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    sort: searchParams.get('sort') || '',
    category: categorySlug || searchParams.get('category') || '',
    onSale: searchParams.get('onSale') === 'true',
  })

  useEffect(() => {
    setDraft({
      search: searchParams.get('search') || '',
      minPrice: searchParams.get('minPrice') || '',
      maxPrice: searchParams.get('maxPrice') || '',
      sort: searchParams.get('sort') || '',
      category: categorySlug || searchParams.get('category') || '',
      onSale: searchParams.get('onSale') === 'true',
    })
  }, [categorySlug, searchParams])

  const query = useMemo(() => {
    const params = new URLSearchParams(searchParams)
    params.set('page', params.get('page') || '1')
    params.set('limit', '12')
    if (categorySlug) params.set('category', categorySlug)
    return `${endpoint}?${params.toString()}`
  }, [categorySlug, endpoint, searchParams])
  const { data: products, pagination, loading, error, retry } = useApiResource(query)
  const { data: categories } = useApiResource('/categories?limit=100')

  function applyFilters(event) {
    event.preventDefault()
    const params = new URLSearchParams()
    params.set('page', '1')
    if (draft.search.trim()) params.set('search', draft.search.trim())
    if (categorySlug) params.set('category', categorySlug)
    else if (draft.category) params.set('category', draft.category)
    if (draft.minPrice !== '') params.set('minPrice', draft.minPrice)
    if (draft.maxPrice !== '') params.set('maxPrice', draft.maxPrice)
    if (draft.sort) params.set('sort', draft.sort)
    if (draft.onSale) params.set('onSale', 'true')
    setSearchParams(params)
  }

  function changePage(page) {
    const params = new URLSearchParams(searchParams)
    params.set('page', String(page))
    setSearchParams(params)
  }

  return (
    <section className="store-page-section">
      <div className="store-page-heading">
        <p className="section-kicker">AHA BAZAAR CATALOG</p>
        <h1>{title}</h1>
        {description && <p className="section-description">{description}</p>}
      </div>

      <form className="catalog-filters" onSubmit={applyFilters}>
        <label>
          Search
          <input
            type="search"
            value={draft.search}
            onChange={(event) => setDraft((current) => ({ ...current, search: event.target.value }))}
            maxLength={120}
            placeholder="Search products"
          />
        </label>
        {!categorySlug && (
          <label>
            Category
            <select
              value={draft.category}
              onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option value={category.slug} key={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Min price (£)
          <input
            type="number"
            min="0"
            step="0.01"
            value={draft.minPrice}
            onChange={(event) => setDraft((current) => ({ ...current, minPrice: event.target.value }))}
          />
        </label>
        <label>
          Max price (£)
          <input
            type="number"
            min="0"
            step="0.01"
            value={draft.maxPrice}
            onChange={(event) => setDraft((current) => ({ ...current, maxPrice: event.target.value }))}
          />
        </label>
        <label>
          Sort by
          <select
            value={draft.sort}
            onChange={(event) => setDraft((current) => ({ ...current, sort: event.target.value }))}
          >
            <option value="">Recommended</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="name_asc">Name A–Z</option>
            <option value="name_desc">Name Z–A</option>
            <option value="price_asc">Price low to high</option>
            <option value="price_desc">Price high to low</option>
            <option value="best_selling">Best selling</option>
          </select>
        </label>
        <label className="catalog-sale-filter">
          <input
            type="checkbox"
            checked={draft.onSale}
            onChange={(event) => setDraft((current) => ({ ...current, onSale: event.target.checked }))}
          />
          On sale
        </label>
        <button className="button button-green" type="submit">Apply filters</button>
      </form>

      {loading ? (
        <div className="product-grid" aria-label="Loading products" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => <div className="product-skeleton" key={index} />)}
        </div>
      ) : error ? (
        <CatalogState error={`We couldn’t load products: ${error}`} retry={retry} />
      ) : products.length ? (
        <>
          <div className="product-grid">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
          {pagination?.totalPages > 1 && (
            <div className="store-pagination">
              <button type="button" disabled={pagination.page <= 1} onClick={() => changePage(pagination.page - 1)}>
                <ArrowLeft size={16} /> Previous
              </button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => changePage(pagination.page + 1)}>
                Next <ArrowRight size={16} />
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="catalog-empty">No products match these filters.</p>
      )}
    </section>
  )
}

function ProductsPage({ endpoint, title }) {
  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <ProductCollection
          endpoint={endpoint || '/products'}
          title={title || 'Shop all products'}
          description="Browse our current grocery catalog and refine your search."
        />
      </main>
    </CustomerLayout>
  )
}

function CategoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const request = useMemo(() => {
    const params = new URLSearchParams({ limit: '100' })
    if (searchParams.get('search')) params.set('search', searchParams.get('search'))
    return `/categories?${params}`
  }, [searchParams])
  const { data: categories, loading, error, retry } = useApiResource(request)

  useEffect(() => setSearch(searchParams.get('search') || ''), [searchParams])

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <div className="store-page-heading">
          <p className="section-kicker">A LITTLE TASTE OF HOME</p>
          <h1>Shop by category</h1>
          <p className="section-description">Explore the categories in our live catalog.</p>
        </div>
        <form
          className="category-search"
          onSubmit={(event) => {
            event.preventDefault()
            const params = new URLSearchParams()
            if (search.trim()) params.set('search', search.trim())
            setSearchParams(params)
          }}
        >
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Find a category"
            maxLength={120}
          />
          <button className="button button-green" type="submit">Search categories</button>
        </form>
        {loading ? (
          <div className="category-grid" aria-busy="true" aria-label="Loading categories">
            {Array.from({ length: 6 }, (_, index) => <div className="category-skeleton" key={index} />)}
          </div>
        ) : error ? (
          <CatalogState error={`We couldn’t load categories: ${error}`} retry={retry} />
        ) : categories.length ? (
          <div className="category-grid">
            {categories.map((category) => (
              <CategoryCard
                category={category}
                key={category.id}
                to={`/categories/${encodeURIComponent(category.slug)}`}
              />
            ))}
          </div>
        ) : (
          <p className="catalog-empty">No categories match your search.</p>
        )}
      </main>
    </CustomerLayout>
  )
}

function CategoryPage() {
  const { slug } = useParams()
  const { data: category, loading, error, retry } = useApiRecord(
    `/categories/${encodeURIComponent(slug)}`,
  )

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        {loading ? (
          <p className="store-loading" aria-busy="true">Loading category…</p>
        ) : error ? (
          <CatalogState error={`We couldn’t load this category: ${error}`} retry={retry} />
        ) : (
          <>
            <div className="category-page-heading">
              {category.imageUrl && (
                <img src={resolveMediaUrl(category.imageUrl)} alt="" />
              )}
              <div>
                <p className="section-kicker">SHOP CATEGORY</p>
                <h1>{category.name}</h1>
                {category.description && <p>{category.description}</p>}
                <span>{category.productCount} products</span>
              </div>
            </div>
            <ProductCollection
              endpoint={`/categories/${encodeURIComponent(slug)}/products`}
              title={`${category.name} products`}
              categorySlug={slug}
            />
          </>
        )}
      </main>
    </CustomerLayout>
  )
}

function ProductDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { customer, cartItems, refreshCartCount } = useCustomerSession()
  const { addToCart: addGuestItem, cart, setCartOpen, setQuantity: setGuestQuantity, removeFromCart } = useStore()
  const { data: product, loading, error, retry } = useApiRecord(
    `/products/${encodeURIComponent(id)}`,
  )
  const [variantId, setVariantId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [signedDetailQuantity, setSignedDetailQuantity] = useState(0)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const detailCartItem = cart.find((item) =>
    item.variantId ? item.variantId === variantId : item.productId === product?.id,
  )
  const serverDetailQuantity = cartItems.find((item) =>
    item.variantId === variantId,
  )?.quantity || 0
  const detailBasketQuantity = customer
    ? Math.max(signedDetailQuantity, serverDetailQuantity)
    : detailCartItem?.quantity || 0

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  useEffect(() => {
    if (product?.variants?.length) setVariantId(product.variants[0].id)
  }, [product])

  async function addToCart() {
    setActionError('')
    setNotice('')
    if (!customer) {
      const selectedVariant = product.variants.find((variant) => variant.id === variantId)
      addGuestItem(
        { ...product, variants: selectedVariant ? [selectedVariant] : [] },
        quantity,
      )
      setNotice('Added to your basket. Sign in when you are ready to check out.')
      setCartOpen(true)
      return
    }
    try {
      await apiRequest('/cart/items', {
        method: 'POST',
        body: { variantId, quantity },
      })
      await refreshCartCount()
      setSignedDetailQuantity((current) => current + quantity)
      setNotice('Added to your basket.')
      setCartOpen(true)
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  async function increaseDetailQuantity() {
    if (!customer) {
      if (detailCartItem) {
        setGuestQuantity(detailCartItem.id, detailCartItem.quantity + 1)
      } else {
        addGuestItem(
          { ...product, variants: product.variants.find((variant) => variant.id === variantId) ? [product.variants.find((variant) => variant.id === variantId)] : [] },
          1,
        )
      }
      setCartOpen(true)
      return
    }

    try {
      await apiRequest('/cart/items', {
        method: 'POST',
        body: { variantId, quantity: 1 },
      })
      setSignedDetailQuantity((current) => current + 1)
      await refreshCartCount()
      setCartOpen(true)
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  async function decreaseDetailQuantity() {
    if (!customer) {
      if (!detailCartItem) return
      if (detailCartItem.quantity <= 1) removeFromCart(detailCartItem.id)
      else setGuestQuantity(detailCartItem.id, detailCartItem.quantity - 1)
      setCartOpen(true)
      return
    }

    try {
      if (detailBasketQuantity <= 1) {
        await apiRequest(`/cart/items/${encodeURIComponent(variantId)}`, {
          method: 'DELETE',
        })
        setSignedDetailQuantity(0)
      } else {
        await apiRequest(`/cart/items/${encodeURIComponent(variantId)}`, {
          method: 'PUT',
          body: { quantity: detailBasketQuantity - 1 },
        })
        setSignedDetailQuantity((current) => Math.max(0, current - 1))
      }
      await refreshCartCount()
      setCartOpen(true)
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  async function addToWishlist() {
    setActionError('')
    setNotice('')
    if (!customer) {
      navigate('/login')
      return
    }
    try {
      await apiRequest('/wishlist/items', {
        method: 'POST',
        body: { variantId },
      })
      setNotice('Added to your wishlist.')
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        {loading ? (
          <p className="store-loading" aria-busy="true">Loading product…</p>
        ) : error ? (
          <CatalogState error={`We couldn’t load this product: ${error}`} retry={retry} />
        ) : product ? (
          <section className="product-detail">
            <div className="product-detail-gallery">
              {product.images?.length ? product.images.map((image) => (
                <img src={resolveMediaUrl(image.url)} alt={image.altText || product.name} key={image.id} />
              )) : <div className="product-detail-no-image">Image not available</div>}
            </div>
            <div className="product-detail-copy">
              <p className="section-kicker">{product.brand || 'AHA BAZAAR'}</p>
              <h1>{product.name}</h1>
              {product.description && <p className="product-detail-description">{product.description}</p>}
              <p className="product-detail-price">
                {product.salePrice !== null
                  ? `£${product.salePrice.toFixed(2)}`
                  : `£${(product.price ?? 0).toFixed(2)}`}
              </p>
              {product.variants.length > 1 && (
                <label className="store-field">
                  Size or option
                  <select value={variantId} onChange={(event) => setVariantId(event.target.value)}>
                    {product.variants.map((variant) => (
                      <option key={variant.id} value={variant.id}>{variant.name} — £{variant.price.toFixed(2)}</option>
                    ))}
                  </select>
                </label>
              )}
              {detailBasketQuantity > 0 ? (
                <div className="product-detail-stepper" role="group" aria-label="Basket quantity">
                  <button type="button" aria-label="Decrease basket quantity" onClick={decreaseDetailQuantity}>
                    −
                  </button>
                  <output aria-live="polite">{detailBasketQuantity}</output>
                  <button type="button" aria-label="Increase basket quantity" disabled={detailBasketQuantity >= 99} onClick={increaseDetailQuantity}>
                    +
                  </button>
                </div>
              ) : (
                <div className="product-detail-quantity-row">
                  <span>Quantity</span>
                  <div className="product-detail-stepper" role="group" aria-label="Quantity">
                    <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((current) => Math.max(1, current - 1))}>
                      −
                    </button>
                    <output aria-live="polite">{quantity}</output>
                    <button type="button" aria-label="Increase quantity" disabled={quantity >= 99} onClick={() => setQuantity((current) => Math.min(99, current + 1))}>
                      +
                    </button>
                  </div>
                </div>
              )}
              {product.availableQuantity === 0 && <p className="store-form-error">Currently out of stock.</p>}
              <div className="product-detail-actions">
                <button className="button button-green" type="button" onClick={addToCart} disabled={!variantId || product.availableQuantity === 0}>
                  <ShoppingBasket size={17} /> Add to basket
                </button>
                <button className="button button-outline" type="button" onClick={addToWishlist} disabled={!variantId}>
                  <Heart size={17} /> Wishlist
                </button>
              </div>
              {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
              {notice && <p className="store-form-notice" role="status">{notice}</p>}
              <div className="product-detail-categories">
                {product.categories.map((category) => (
                  <Link key={category.id} to={`/categories/${encodeURIComponent(category.slug)}`}>
                    {category.name}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <p className="catalog-empty">Product not found.</p>
        )}
      </main>
    </CustomerLayout>
  )
}

export { CategoryPage, CategoriesPage, ProductCollection, ProductDetailsPage, ProductsPage }
