import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Eye, Plus, Search, Trash2 } from 'lucide-react'
import useApiResource from '../hooks/useApiResource.js'
import { resolveMediaUrl } from '../services/api.js'
import {
  readLatestArrivalsSettings,
  saveLatestArrivalsSettings,
} from '../utils/latestArrivals.js'
import './LatestArrivalsManager.css'

const currency = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})

function defaultProducts(products, productLimit) {
  return products.slice(0, productLimit).map((product) => ({
    productId: product.id,
    enabled: true,
  }))
}

function LatestArrivalsManager() {
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const productsQuery = useMemo(() => {
    const params = new URLSearchParams({ limit: '100' })
    if (search) params.set('search', search)
    return `/products/new-arrivals?${params}`
  }, [search])
  const { data: products, loading, error, retry } = useApiResource(productsQuery)
  const [settings, setSettings] = useState(readLatestArrivalsSettings)
  const [displayDraft, setDisplayDraft] = useState(() => ({
    title: settings.title,
    subtitle: settings.subtitle,
    productLimit: String(settings.productLimit),
  }))
  const [category, setCategory] = useState('')
  const [filter, setFilter] = useState('all')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  const selectedProducts = settings.managed
    ? settings.products
    : defaultProducts(products, settings.productLimit)
  const selectedIds = new Set(selectedProducts.map((item) => item.productId))
  const categories = useMemo(
    () => [...new Map(
      products.flatMap((product) => product.categories || [])
        .map((entry) => [entry.slug, entry]),
    ).values()].sort((left, right) => left.name.localeCompare(right.name)),
    [products],
  )
  const visibleProducts = products.filter((product) => {
    const matchesCategory =
      !category || product.categories?.some((entry) => entry.slug === category)
    const selected = selectedIds.has(product.id)
    const matchesFilter =
      filter === 'all' ||
      (filter === 'selected' && selected) ||
      (filter === 'not-selected' && !selected) ||
      (filter === 'in-stock' && product.availableQuantity !== 0) ||
      (filter === 'out-of-stock' && product.availableQuantity === 0)
    return matchesCategory && matchesFilter
  })
  const draftProductLimit = Number(displayDraft.productLimit)
  const previewLimit =
    Number.isInteger(draftProductLimit) &&
    draftProductLimit >= 1 &&
    draftProductLimit <= 24
      ? draftProductLimit
      : settings.productLimit
  const previewProducts = selectedProducts
    .filter((item) => item.enabled)
    .map((item) => products.find((product) => product.id === item.productId))
    .filter(Boolean)
    .slice(0, previewLimit)

  function persist(nextSettings, successMessage) {
    try {
      const saved = saveLatestArrivalsSettings(nextSettings)
      setSettings(saved)
      setErrorMessage('')
      setNotice(successMessage)
    } catch (error) {
      setSettings(nextSettings)
      setErrorMessage(
        error instanceof Error
          ? `Settings could not be saved in this browser: ${error.message}`
          : 'Settings could not be saved in this browser.',
      )
      setNotice('')
    }
  }

  function currentProducts() {
    return settings.managed
      ? settings.products
      : defaultProducts(products, settings.productLimit)
  }

  function toggleProduct(product) {
    const current = currentProducts()
    const exists = current.some((item) => item.productId === product.id)
    const nextProducts = exists
      ? current.filter((item) => item.productId !== product.id)
      : [...current, { productId: product.id, enabled: true }]
    persist(
      { ...settings, managed: true, products: nextProducts },
      exists ? `${product.name} removed from Latest Arrivals.` : `${product.name} added to Latest Arrivals.`,
    )
  }

  function toggleEnabled(productId) {
    persist(
      {
        ...settings,
        managed: true,
        products: currentProducts().map((item) =>
          item.productId === productId
            ? { ...item, enabled: !item.enabled }
            : item,
        ),
      },
      'Product visibility updated.',
    )
  }

  function removeProduct(productId) {
    const product = products.find((entry) => entry.id === productId)
    persist(
      {
        ...settings,
        managed: true,
        products: currentProducts().filter((item) => item.productId !== productId),
      },
      `${product?.name || 'Product'} removed from Latest Arrivals.`,
    )
  }

  function moveProduct(productId, direction) {
    const current = currentProducts()
    const index = current.findIndex((item) => item.productId === productId)
    const target = index + direction
    if (index < 0 || target < 0 || target >= current.length) return
    const nextProducts = [...current]
    ;[nextProducts[index], nextProducts[target]] = [
      nextProducts[target],
      nextProducts[index],
    ]
    persist(
      { ...settings, managed: true, products: nextProducts },
      'Product display order updated.',
    )
  }

  function saveDisplaySettings(event) {
    event.preventDefault()
    const productLimit = Number(displayDraft.productLimit)
    if (
      !displayDraft.title.trim() ||
      displayDraft.title.trim().length > 100 ||
      !Number.isInteger(productLimit) ||
      productLimit < 1 ||
      productLimit > 24
    ) {
      setErrorMessage('Enter a section title and a product count between 1 and 24.')
      setNotice('')
      return
    }

    const nextSettings = {
      ...settings,
      title: displayDraft.title.trim(),
      subtitle: displayDraft.subtitle.trim(),
      productLimit,
    }
    persist(nextSettings, 'Latest Arrivals display settings saved.')
  }

  return (
    <section className="admin-latest-arrivals">
      <header className="admin-latest-heading">
        <div>
          <p className="admin-eyebrow">HOMEPAGE MANAGEMENT</p>
          <h2>Latest Arrivals</h2>
          <p className="admin-muted">
            Choose active catalog products and control how this section appears on the homepage.
          </p>
        </div>
        <button
          className="admin-secondary-button"
          type="button"
          onClick={() => setPreviewOpen((open) => !open)}
          aria-expanded={previewOpen}
        >
          <Eye size={16} aria-hidden="true" />
          {previewOpen ? 'Hide preview' : 'Preview section'}
        </button>
      </header>

      <form className="admin-latest-display" onSubmit={saveDisplaySettings}>
        <label>
          Section title
          <input
            value={displayDraft.title}
            onChange={(event) => setDisplayDraft((current) => ({
              ...current,
              title: event.target.value,
            }))}
            maxLength={100}
            required
          />
        </label>
        <label>
          Section subtitle
          <input
            value={displayDraft.subtitle}
            onChange={(event) => setDisplayDraft((current) => ({
              ...current,
              subtitle: event.target.value,
            }))}
            maxLength={240}
          />
        </label>
        <label>
          Number of products
          <input
            type="number"
            min="1"
            max="24"
            step="1"
            value={displayDraft.productLimit}
            onChange={(event) => setDisplayDraft((current) => ({
              ...current,
              productLimit: event.target.value,
            }))}
            required
          />
        </label>
        <button className="admin-primary-button" type="submit">Save display settings</button>
      </form>

      {errorMessage && <p className="admin-form-error" role="alert">{errorMessage}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      {previewOpen && (
        <section className="admin-latest-preview" aria-label="Latest Arrivals preview">
          <div>
            <p className="admin-eyebrow">HOMEPAGE PREVIEW</p>
            <h3>{displayDraft.title || 'Latest Arrivals'}</h3>
            {displayDraft.subtitle && <p>{displayDraft.subtitle}</p>}
          </div>
          {previewProducts.length ? (
            <div className="admin-latest-preview-grid">
              {previewProducts.map((product) => (
                <article key={product.id}>
                  {product.imageUrl ? (
                    <img src={resolveMediaUrl(product.imageUrl)} alt="" />
                  ) : <span className="admin-latest-preview-placeholder">AB</span>}
                  <strong>{product.name}</strong>
                  <span>{product.salePrice != null
                    ? currency.format(product.salePrice)
                    : product.price != null
                      ? currency.format(product.price)
                      : 'Price unavailable'}</span>
                </article>
              ))}
            </div>
          ) : <p>No enabled products are selected for this section.</p>}
        </section>
      )}

      <section className="admin-latest-selected" aria-labelledby="latest-selected-heading">
        <div className="admin-latest-section-title">
          <div>
            <h3 id="latest-selected-heading">Homepage display order</h3>
            <p className="admin-muted">
              {selectedProducts.filter((item) => item.enabled).length} enabled · showing up to {settings.productLimit}
            </p>
          </div>
        </div>
        {selectedProducts.length ? (
          <ol className="admin-latest-order-list">
            {selectedProducts.map((item, index) => {
              const product = products.find((entry) => entry.id === item.productId)
              return (
                <li key={item.productId}>
                  <span className="admin-latest-rank">{index + 1}</span>
                  {product?.imageUrl
                    ? <img src={resolveMediaUrl(product.imageUrl)} alt="" />
                    : <span className="admin-latest-preview-placeholder">AB</span>}
                  <div className="admin-latest-product-copy">
                    <strong>{product?.name || 'Product no longer available'}</strong>
                    <small>{product?.categories?.map((entry) => entry.name).join(', ') || 'Catalog product'}</small>
                  </div>
                  <label className="admin-latest-enabled">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={() => toggleEnabled(item.productId)}
                    />
                    Enabled
                  </label>
                  <div className="admin-latest-order-actions">
                    <button
                      className="admin-secondary-button"
                      type="button"
                      aria-label={`Move ${product?.name || 'product'} up`}
                      disabled={index === 0}
                      onClick={() => moveProduct(item.productId, -1)}
                    >
                      <ArrowUp size={15} aria-hidden="true" />
                    </button>
                    <button
                      className="admin-secondary-button"
                      type="button"
                      aria-label={`Move ${product?.name || 'product'} down`}
                      disabled={index === selectedProducts.length - 1}
                      onClick={() => moveProduct(item.productId, 1)}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                    </button>
                    <button
                      className="admin-text-button admin-danger"
                      type="button"
                      onClick={() => removeProduct(item.productId)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="admin-latest-empty">No products have been selected yet.</p>
        )}
      </section>

      <section className="admin-latest-catalog" aria-labelledby="latest-catalog-heading">
        <div className="admin-latest-section-title">
          <div>
            <h3 id="latest-catalog-heading">Catalog products</h3>
            <p className="admin-muted">Select from products currently visible in the customer catalog.</p>
          </div>
        </div>
        <form
          className="admin-latest-filters"
          onSubmit={(event) => {
            event.preventDefault()
            setSearch(searchText.trim())
          }}
        >
          <label className="admin-latest-search">
            Search products
            <span>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Product name"
                maxLength={120}
              />
            </span>
          </label>
          <label>
            Category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((entry) => (
                <option key={entry.slug} value={entry.slug}>{entry.name}</option>
              ))}
            </select>
          </label>
          <label>
            Filter
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">All products</option>
              <option value="selected">In Latest Arrivals</option>
              <option value="not-selected">Not in Latest Arrivals</option>
              <option value="in-stock">In stock</option>
              <option value="out-of-stock">Out of stock</option>
            </select>
          </label>
          <button className="admin-primary-button" type="submit">Search</button>
        </form>

        {loading ? (
          <p className="admin-loading" role="status">Loading catalog products…</p>
        ) : error ? (
          <div className="admin-form-error" role="alert">
            <p>Products could not be loaded: {error}</p>
            <button className="admin-secondary-button" type="button" onClick={retry}>Try again</button>
          </div>
        ) : visibleProducts.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table admin-latest-products-table">
              <thead>
                <tr><th>Product</th><th>Price</th><th>Availability</th><th>Categories</th><th /></tr>
              </thead>
              <tbody>
                {visibleProducts.map((product) => {
                  const isSelected = selectedIds.has(product.id)
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="admin-latest-product">
                          {product.imageUrl
                            ? <img src={resolveMediaUrl(product.imageUrl)} alt="" loading="lazy" />
                            : <span className="admin-latest-preview-placeholder">AB</span>}
                          <strong>{product.name}</strong>
                        </div>
                      </td>
                      <td>{product.salePrice != null
                        ? currency.format(product.salePrice)
                        : product.price != null
                          ? currency.format(product.price)
                          : '—'}</td>
                      <td>{product.availableQuantity === 0 ? 'Out of stock' : 'Available'}</td>
                      <td>{product.categories?.map((entry) => entry.name).join(', ') || '—'}</td>
                      <td>
                        <button
                          className={isSelected ? 'admin-secondary-button' : 'admin-primary-button'}
                          type="button"
                          onClick={() => toggleProduct(product)}
                        >
                          {isSelected ? 'Remove' : <><Plus size={15} aria-hidden="true" /> Add</>}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin-latest-empty">
            {products.length ? 'No catalog products match these filters.' : 'No active catalog products are available.'}
          </p>
        )}
      </section>
    </section>
  )
}

export default LatestArrivalsManager
