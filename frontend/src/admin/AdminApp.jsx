import { useEffect, useState } from 'react'
import {
  Archive,
  ArrowLeft,
  Image as ImageIcon,
  LogOut,
  Package,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../services/api.js'
import CampaignManager from './CampaignManager.jsx'
import './Admin.css'

const blankVariant = () => ({
  name: '',
  sku: '',
  price: '',
  compareAtPrice: '',
  stockOnHand: '',
  weightGrams: '',
  isActive: true,
})

const blankProduct = () => ({
  name: '',
  slug: '',
  brand: '',
  description: '',
  status: 'DRAFT',
  isFeatured: false,
  categoryIds: [],
  imageUrlsText: '',
  variants: [blankVariant()],
})

const blankCategory = () => ({
  name: '',
  slug: '',
  description: '',
  imageUrl: '',
  parentId: '',
  sortOrder: 0,
  isActive: true,
})

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

async function getAllCategories() {
  const first = await apiRequest('/admin/categories?limit=100')
  const pages = Array.from(
    { length: Math.max(first.pagination.totalPages - 1, 0) },
    (_, index) => index + 2,
  )
  const remaining = await Promise.all(
    pages.map((page) => apiRequest(`/admin/categories?page=${page}&limit=100`)),
  )
  return [first.data, ...remaining.map((result) => result.data)].flat()
}

function ProductEditor({
  initialValue,
  categories,
  onCancel,
  onSave,
  saving,
}) {
  const [form, setForm] = useState(initialValue)
  const [error, setError] = useState('')

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function updateVariant(index, key, value) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [key]: value } : variant,
      ),
    }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    const body = {
      name: form.name,
      slug: form.slug,
      brand: form.brand,
      description: form.description,
      status: form.status,
      isFeatured: form.isFeatured,
      categoryIds: form.categoryIds,
      imageUrls: form.imageUrlsText
        .split(/\r?\n/)
        .map((url) => url.trim())
        .filter(Boolean),
      variants: form.variants.map((variant) => ({
        ...variant,
        price: variant.price === '' ? '' : Number(variant.price),
        compareAtPrice:
          variant.compareAtPrice === '' ? null : Number(variant.compareAtPrice),
        stockOnHand:
          variant.stockOnHand === '' ? null : Number(variant.stockOnHand),
        weightGrams:
          variant.weightGrams === '' ? null : Number(variant.weightGrams),
      })),
    }

    try {
      await onSave(body)
    } catch (saveError) {
      setError(getErrorMessage(saveError))
    }
  }

  return (
    <form className="admin-editor" onSubmit={submit}>
      <div className="admin-editor-heading">
        <div>
          <p className="admin-eyebrow">PRODUCT DETAILS</p>
          <h2>{initialValue.id ? 'Edit product' : 'Add product'}</h2>
        </div>
        <button className="admin-icon-button" type="button" onClick={onCancel} aria-label="Close form">
          <X size={20} />
        </button>
      </div>

      <div className="admin-form-grid">
        <label>
          Product name
          <input value={form.name} onChange={(event) => updateField('name', event.target.value)} required maxLength={255} />
        </label>
        <label>
          URL slug
          <input value={form.slug} onChange={(event) => updateField('slug', event.target.value)} placeholder="Generated from the product name" maxLength={191} />
        </label>
        <label>
          Brand
          <input value={form.brand || ''} onChange={(event) => updateField('brand', event.target.value)} maxLength={150} />
        </label>
        <label>
          Status
          <select value={form.status} onChange={(event) => updateField('status', event.target.value)}>
            <option value="DRAFT">Draft</option>
            <option value="ACTIVE">Active — visible on the homepage</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <label className="admin-full-width">
          Description
          <textarea value={form.description || ''} onChange={(event) => updateField('description', event.target.value)} rows={4} />
        </label>
        <label className="admin-full-width">
          Product image URLs
          <textarea value={form.imageUrlsText} onChange={(event) => updateField('imageUrlsText', event.target.value)} rows={3} placeholder="One public image URL per line" />
        </label>
      </div>

      <fieldset className="admin-fieldset">
        <legend>Categories</legend>
        {categories.length ? (
          <div className="admin-check-grid">
            {categories.map((category) => (
              <label className="admin-check" key={category.id}>
                <input
                  type="checkbox"
                  checked={form.categoryIds.includes(category.id)}
                  onChange={(event) => {
                    const categoryIds = event.target.checked
                      ? [...form.categoryIds, category.id]
                      : form.categoryIds.filter((id) => id !== category.id)
                    updateField('categoryIds', categoryIds)
                  }}
                />
                <span>{category.name}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="admin-muted">Create a category before assigning one.</p>
        )}
      </fieldset>

      <fieldset className="admin-fieldset">
        <legend>Price and stock variants</legend>
        {form.variants.map((variant, index) => (
          <div className="admin-variant" key={variant.id || index}>
            <label>
              Variant name
              <input value={variant.name} onChange={(event) => updateVariant(index, 'name', event.target.value)} required maxLength={150} />
            </label>
            <label>
              SKU
              <input value={variant.sku} onChange={(event) => updateVariant(index, 'sku', event.target.value)} required maxLength={100} />
            </label>
            <label>
              Price (£)
              <input type="number" min="0" step="0.01" value={variant.price} onChange={(event) => updateVariant(index, 'price', event.target.value)} required />
            </label>
            <label>
              Compare-at (£)
              <input type="number" min="0" step="0.01" value={variant.compareAtPrice ?? ''} onChange={(event) => updateVariant(index, 'compareAtPrice', event.target.value)} />
            </label>
            <label>
              Stock quantity
              <input type="number" min="0" step="1" value={variant.stockOnHand ?? ''} onChange={(event) => updateVariant(index, 'stockOnHand', event.target.value)} />
            </label>
            <label>
              Weight (g)
              <input type="number" min="0" step="1" value={variant.weightGrams ?? ''} onChange={(event) => updateVariant(index, 'weightGrams', event.target.value)} />
            </label>
            <label className="admin-check">
              <input type="checkbox" checked={variant.isActive} onChange={(event) => updateVariant(index, 'isActive', event.target.checked)} />
              <span>Variant active</span>
            </label>
            {form.variants.length > 1 && (
              <button
                className="admin-text-button admin-remove-variant"
                type="button"
                onClick={() => updateField('variants', form.variants.filter((_, variantIndex) => variantIndex !== index))}
              >
                Remove variant
              </button>
            )}
          </div>
        ))}
        <button className="admin-secondary-button" type="button" onClick={() => updateField('variants', [...form.variants, blankVariant()])}>
          <Plus size={16} /> Add variant
        </button>
      </fieldset>

      <label className="admin-check admin-featured">
        <input type="checkbox" checked={form.isFeatured} onChange={(event) => updateField('isFeatured', event.target.checked)} />
        <span>Feature this product</span>
      </label>

      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button className="admin-secondary-button" type="button" onClick={onCancel}>Cancel</button>
        <button className="admin-primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save product'}</button>
      </div>
    </form>
  )
}

function CategoryEditor({ initialValue, categories, onCancel, onSave, saving }) {
  const [form, setForm] = useState(initialValue)
  const [error, setError] = useState('')

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      await onSave({
        ...form,
        sortOrder: Number(form.sortOrder),
        parentId: form.parentId || null,
      })
    } catch (saveError) {
      setError(getErrorMessage(saveError))
    }
  }

  return (
    <form className="admin-editor admin-category-editor" onSubmit={submit}>
      <div className="admin-editor-heading">
        <div>
          <p className="admin-eyebrow">CATEGORY DETAILS</p>
          <h2>{initialValue.id ? 'Edit category' : 'Add category'}</h2>
        </div>
        <button className="admin-icon-button" type="button" onClick={onCancel} aria-label="Close form">
          <X size={20} />
        </button>
      </div>
      <div className="admin-form-grid">
        <label>
          Name
          <input value={form.name} onChange={(event) => updateField('name', event.target.value)} required maxLength={150} />
        </label>
        <label>
          URL slug
          <input value={form.slug} onChange={(event) => updateField('slug', event.target.value)} placeholder="Generated from the category name" maxLength={191} />
        </label>
        <label className="admin-full-width">
          Description
          <textarea value={form.description || ''} onChange={(event) => updateField('description', event.target.value)} rows={3} />
        </label>
        <label className="admin-full-width">
          Category image URL
          <input value={form.imageUrl || ''} onChange={(event) => updateField('imageUrl', event.target.value)} maxLength={2048} />
        </label>
        <label>
          Parent category
          <select value={form.parentId || ''} onChange={(event) => updateField('parentId', event.target.value)}>
            <option value="">No parent</option>
            {categories.filter((category) => category.id !== form.id).map((category) => (
              <option value={category.id} key={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label>
          Display order
          <input type="number" min="0" max="100000" value={form.sortOrder} onChange={(event) => updateField('sortOrder', event.target.value)} />
        </label>
      </div>
      <label className="admin-check admin-featured">
        <input type="checkbox" checked={form.isActive} onChange={(event) => updateField('isActive', event.target.checked)} />
        <span>Active category</span>
      </label>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button className="admin-secondary-button" type="button" onClick={onCancel}>Cancel</button>
        <button className="admin-primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save category'}</button>
      </div>
    </form>
  )
}

function AdminApp() {
  const [admin, setAdmin] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [tab, setTab] = useState('products')
  const [categories, setCategories] = useState([])
  const [records, setRecords] = useState([])
  const [loadedRequestKey, setLoadedRequestKey] = useState(null)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [editingProduct, setEditingProduct] = useState(null)
  const [editingCategory, setEditingCategory] = useState(null)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState({ key: null, message: '' })
  const [categoryLoadError, setCategoryLoadError] = useState('')
  const requestKey = `${admin?.id || ''}:${tab}:${page}:${search}:${refreshKey}`
  const loading = Boolean(admin) && loadedRequestKey !== requestKey
  const visibleLoadError =
    loadError.key === requestKey ? loadError.message : ''

  useEffect(() => {
    let active = true
    apiRequest('/admin/auth/me')
      .then(({ data }) => {
        if (active) setAdmin(data)
      })
      .catch((error) => {
        if (active && error.status !== 401) setLoginError(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setCheckingSession(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!admin) return undefined
    let active = true
    getAllCategories()
      .then((data) => {
        if (active) {
          setCategories(data)
          setCategoryLoadError('')
        }
      })
      .catch((error) => {
        if (active) setCategoryLoadError(getErrorMessage(error))
      })
    return () => {
      active = false
    }
  }, [admin, refreshKey])

  useEffect(() => {
    if (!admin) return undefined
    if (tab === 'campaigns') return undefined
    let active = true
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (search) params.set('search', search)
    apiRequest(`/admin/${tab}?${params}`)
      .then(({ data, pagination: pageInfo }) => {
        if (active) {
          setRecords(data)
          setPagination(pageInfo)
          setLoadedRequestKey(requestKey)
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError({ key: requestKey, message: getErrorMessage(error) })
          setLoadedRequestKey(requestKey)
        }
      })
    return () => {
      active = false
    }
  }, [admin, requestKey, tab, page, search])
  const isEditing = Boolean(editingProduct || editingCategory)
  const pageTitle =
    tab === 'products' ? 'Products' : tab === 'categories' ? 'Categories' : 'Campaigns'

  async function submitLogin(event) {
    event.preventDefault()
    setLoginError('')
    try {
      const { data } = await apiRequest('/admin/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      setAdmin(data)
      setPassword('')
    } catch (error) {
      setLoginError(getErrorMessage(error))
    }
  }

  async function signOut() {
    try {
      await apiRequest('/admin/auth/logout', { method: 'POST' })
      setAdmin(null)
    } catch (error) {
      setLoadError({ key: requestKey, message: getErrorMessage(error) })
    }
  }

  async function saveProduct(body) {
    setSaving(true)
    try {
      await apiRequest(
        editingProduct
          ? `/admin/products/${editingProduct.id}`
          : '/admin/products',
        {
          method: editingProduct ? 'PUT' : 'POST',
          body,
        },
      )
      setEditingProduct(null)
      setNotice('Product saved. Active products are available to the customer homepage.')
      setRefreshKey((key) => key + 1)
    } finally {
      setSaving(false)
    }
  }

  async function saveCategory(body) {
    setSaving(true)
    try {
      await apiRequest(
        editingCategory
          ? `/admin/categories/${editingCategory.id}`
          : '/admin/categories',
        {
          method: editingCategory ? 'PUT' : 'POST',
          body,
        },
      )
      setEditingCategory(null)
      setNotice('Category saved.')
      setRefreshKey((key) => key + 1)
    } finally {
      setSaving(false)
    }
  }

  async function archiveRecord(record) {
    const label = tab === 'products' ? record.name : record.name
    if (!window.confirm(`Archive “${label}”? It will no longer appear in the customer catalog.`)) return

    try {
      await apiRequest(`/admin/${tab}/${record.id}`, { method: 'DELETE' })
      setNotice(`${pageTitle.slice(0, -1)} archived.`)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setLoadError({ key: requestKey, message: getErrorMessage(error) })
    }
  }

  function openProduct(record) {
    if (!record) {
      setEditingProduct(blankProduct())
      return
    }
    setEditingProduct({
      ...record,
      categoryIds: record.categories.map((category) => category.id),
      imageUrlsText: record.images.map((image) => image.url).join('\n'),
      variants: record.variants.map((variant) => ({
        ...variant,
        price: String(variant.price ?? ''),
        compareAtPrice: variant.compareAtPrice === null ? '' : String(variant.compareAtPrice),
        stockOnHand: variant.stockOnHand === null ? '' : String(variant.stockOnHand),
        weightGrams: variant.weightGrams === null ? '' : String(variant.weightGrams),
      })),
    })
  }

  function openCategory(record) {
    setEditingCategory(record ? { ...record } : blankCategory())
  }

  if (checkingSession) {
    return <main className="admin-screen"><p className="admin-loading">Checking admin session…</p></main>
  }

  if (!admin) {
    return (
      <main className="admin-screen">
        <form className="admin-login" onSubmit={submitLogin}>
          <Link className="admin-back-link" to="/"><ArrowLeft size={16} /> Customer homepage</Link>
          <p className="admin-eyebrow">AHA BAZAAR</p>
          <h1>Catalog admin</h1>
          <p className="admin-muted">Sign in with an administrator account to manage the catalog.</p>
          <label>
            Email
            <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            Password
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {loginError && <p className="admin-form-error" role="alert">{loginError}</p>}
          <button className="admin-primary-button" type="submit">Sign in</button>
        </form>
      </main>
    )
  }

  return (
    <main className="admin-screen admin-dashboard">
      <header className="admin-topbar">
        <div>
          <p className="admin-eyebrow">AHA BAZAAR ADMIN</p>
          <h1>Catalog management</h1>
        </div>
        <div className="admin-top-actions">
          <span>{admin.email}</span>
          <Link className="admin-secondary-button" to="/"><ArrowLeft size={16} /> View homepage</Link>
          <button className="admin-secondary-button" type="button" onClick={signOut}><LogOut size={16} /> Sign out</button>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Catalog management">
        <button className={tab === 'products' ? 'is-active' : ''} type="button" onClick={() => { setTab('products'); setPage(1); setNotice(''); setEditingCategory(null); setEditingProduct(null) }}>Products</button>
        <button className={tab === 'categories' ? 'is-active' : ''} type="button" onClick={() => { setTab('categories'); setPage(1); setNotice(''); setEditingCategory(null); setEditingProduct(null) }}>Categories</button>
        <button className={tab === 'campaigns' ? 'is-active' : ''} type="button" onClick={() => { setTab('campaigns'); setNotice(''); setEditingCategory(null); setEditingProduct(null) }}>Homepage campaigns</button>
      </nav>

      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {(categoryLoadError || visibleLoadError) && (
        <p className="admin-form-error" role="alert">{categoryLoadError || visibleLoadError}</p>
      )}

      {tab === 'campaigns' ? (
        <CampaignManager />
      ) : isEditing ? (
        editingProduct && tab === 'products' ? (
          <ProductEditor
            key={editingProduct.id || 'new-product'}
            initialValue={editingProduct}
            categories={categories}
            onCancel={() => setEditingProduct(null)}
            onSave={saveProduct}
            saving={saving}
          />
        ) : editingCategory && tab === 'categories' ? (
          <CategoryEditor
            key={editingCategory.id || 'new-category'}
            initialValue={editingCategory}
            categories={categories}
            onCancel={() => setEditingCategory(null)}
            onSave={saveCategory}
            saving={saving}
          />
        ) : null
      ) : (
        <>
          <div className={`admin-list-heading${tab === 'products' ? ' admin-product-list-heading' : ''}`}>
            <div>
              <p className="admin-eyebrow">CATALOG</p>
              <h2>{pageTitle}</h2>
              <p className="admin-muted">
                {tab === 'products'
                  ? 'Keep your product details, pricing, and visibility up to date.'
                  : 'Only active categories are shown to customers.'}
              </p>
            </div>
            <button className="admin-primary-button" type="button" onClick={() => tab === 'products' ? openProduct(null) : openCategory(null)}>
              <Plus size={17} /> Add {tab === 'products' ? 'product' : 'category'}
            </button>
          </div>

          <form
            className={`admin-search${tab === 'products' ? ' admin-product-search' : ''}`}
            onSubmit={(event) => {
              event.preventDefault()
              setPage(1)
              setSearch(searchText.trim())
            }}
          >
            <Search size={17} aria-hidden="true" />
            <input
              aria-label={`Search ${tab}`}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={`Search ${tab}`}
            />
            <button className="admin-secondary-button" type="submit">Search</button>
          </form>

          <div className={`admin-table-wrap${tab === 'products' ? ' admin-product-table-wrap' : ''}`}>
            {loading ? (
              <p className="admin-loading">Loading {tab}…</p>
            ) : records.length ? (
              <table className={`admin-table${tab === 'products' ? ' admin-product-table' : ''}`}>
                <thead>
                  {tab === 'products' ? (
                    <tr><th>Product</th><th>Price</th><th>Categories</th><th>Status</th><th>Actions</th></tr>
                  ) : (
                    <tr><th>Category</th><th>Products</th><th>Parent</th><th>Status</th><th>Actions</th></tr>
                  )}
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      {tab === 'products' ? (
                        <>
                          <td>
                            <div className="admin-product-cell">
                              {record.imageUrl ? (
                                <img src={record.imageUrl} alt="" loading="lazy" />
                              ) : (
                                <span className="admin-product-image-placeholder" aria-hidden="true">
                                  <ImageIcon size={18} />
                                </span>
                              )}
                              <div className="admin-product-identity">
                                <strong>{record.name}</strong>
                                <small>{record.brand || record.slug}</small>
                              </div>
                            </div>
                          </td>
                          <td>{record.price === null ? '—' : `£${record.price.toFixed(2)}`}</td>
                          <td>
                            <div className="admin-product-categories">
                              {record.categories.length ? record.categories.map((category) => (
                                <span key={category.id}>{category.name}</span>
                              )) : <span className="admin-product-no-category">Uncategorised</span>}
                            </div>
                          </td>
                          <td><span className={`admin-status status-${record.status.toLowerCase()}`}>{record.status}</span></td>
                        </>
                      ) : (
                        <>
                          <td><strong>{record.name}</strong><small className="admin-cell-subtitle">{record.slug}</small></td>
                          <td>{record.productCount}</td>
                          <td>{categories.find((category) => category.id === record.parentId)?.name || '—'}</td>
                          <td><span className={`admin-status ${record.isActive ? 'status-active' : 'status-archived'}`}>{record.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
                        </>
                      )}
                      <td className="admin-row-actions">
                        <div className={tab === 'products' ? 'admin-product-actions' : undefined}>
                          <button
                            className={tab === 'products' ? 'admin-product-action' : 'admin-text-button'}
                            type="button"
                            onClick={() => tab === 'products' ? openProduct(record) : openCategory(record)}
                            aria-label={`Edit ${record.name}`}
                          >
                            {tab === 'products' && <Pencil size={14} aria-hidden="true" />}
                            <span>Edit</span>
                          </button>
                          <button
                            className={tab === 'products' ? 'admin-product-action admin-danger' : 'admin-text-button admin-danger'}
                            type="button"
                            onClick={() => archiveRecord(record)}
                            aria-label={`Archive ${record.name}`}
                          >
                            {tab === 'products' && <Archive size={14} aria-hidden="true" />}
                            <span>Archive</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className={`admin-empty${tab === 'products' ? ' admin-product-empty' : ''}`}>
                {tab === 'products' && (
                  <span className="admin-product-empty-icon" aria-hidden="true"><Package size={23} /></span>
                )}
                <h3>No {tab} found</h3>
                <p>
                  {tab === 'products'
                    ? search
                      ? 'Try another search, or clear the search to see all products.'
                      : 'Add your first product to start building the customer catalog.'
                    : 'Add real catalog records here; active records update the customer homepage through the API.'}
                </p>
                {tab === 'products' && !search && (
                  <button className="admin-primary-button" type="button" onClick={() => openProduct(null)}>
                    <Plus size={16} aria-hidden="true" /> Add your first product
                  </button>
                )}
              </div>
            )}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="admin-pagination">
              <button className="admin-secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <span>Page {page} of {pagination.totalPages} · {pagination.total} records</span>
              <button className="admin-secondary-button" type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </main>
  )
}

export default AdminApp
