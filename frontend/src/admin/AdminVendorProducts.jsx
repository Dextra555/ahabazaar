import { useCallback, useEffect, useState } from 'react'
import { Check, ExternalLink, X } from 'lucide-react'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
import './AdminVendorProducts.css'

const statusNames = {
  DRAFT: 'Draft',
  PENDING: 'Pending review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
}

function messageOf(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export default function AdminVendorProducts() {
  const [products, setProducts] = useState([])
  const [filter, setFilter] = useState('PENDING')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reviewingId, setReviewingId] = useState('')

  const loadProducts = useCallback(async () => {
    try {
      const query = new URLSearchParams({ page: String(page), limit: '50' })
      if (filter) query.set('approvalStatus', filter)
      const result = await apiRequest(`/admin/vendor-products?${query}`)
      setProducts(result.data)
      setPagination(result.pagination)
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setLoading(false)
    }
  }, [filter, page])

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { loadProducts() }, [loadProducts])

  async function review(product, decision) {
    let note
    if (decision === 'REJECTED') {
      note = window.prompt(`Reason for rejecting "${product.name}"?`)
      if (note === null) return
      if (!note.trim()) {
        setError('Enter a reason before rejecting a product.')
        return
      }
    }
    setReviewingId(product.id)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/admin/vendor-products/${encodeURIComponent(product.id)}/review`, {
        method: 'PATCH',
        body: { decision, ...(note !== undefined ? { note } : {}) },
      })
      setNotice(`${product.name} ${decision === 'APPROVED' ? 'approved' : 'rejected'}.`)
      await loadProducts()
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setReviewingId('')
    }
  }

  return (
    <section className="admin-vendor-products">
      <div className="admin-vendor-products-toolbar">
        <div>
          <p className="admin-eyebrow">MARKETPLACE CATALOG</p>
          <h2>Vendor product review</h2>
          <p className="admin-muted">Only approved vendor listings can appear in the customer storefront.</p>
        </div>
        <label>
          Review status
          <select
            value={filter}
            onChange={(event) => {
              setPage(1)
              setLoading(true)
              setError('')
              setFilter(event.target.value)
            }}
          >
            <option value="PENDING">Pending review</option>
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
      </div>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {loading ? (
        <p className="admin-muted">Loading vendor products…</p>
      ) : products.length ? (
        <div className="admin-vendor-product-list">
          {products.map((product) => (
            <article className="admin-vendor-product-card" key={product.id}>
              <div className="admin-vendor-product-image">
                {product.imageUrl ? <img src={resolveMediaUrl(product.imageUrl)} alt="" /> : <span>No image</span>}
              </div>
              <div className="admin-vendor-product-detail">
                <div className="admin-vendor-product-title">
                  <h3>{product.name}</h3>
                  <span className={`admin-vendor-approval is-${product.approvalStatus.toLowerCase()}`}>
                    {statusNames[product.approvalStatus]}
                  </span>
                </div>
                <p><strong>Vendor:</strong> {product.vendor?.businessName || 'Unknown'} · {product.vendor?.user?.email}</p>
                <p><strong>Slug:</strong> {product.slug} · <strong>Lifecycle:</strong> {product.status}</p>
                <p>{product.description || 'No product description supplied.'}</p>
                <p><strong>Variants:</strong> {product.variants.map((variant) => `${variant.name} (${variant.sku})`).join(', ') || 'None'}</p>
                {product.approvalNote && <p className="admin-vendor-rejection-note"><strong>Review note:</strong> {product.approvalNote}</p>}
                {product.images.map((image) => (
                  <a
                    className="admin-vendor-image-link"
                    href={resolveMediaUrl(image.url)}
                    target="_blank"
                    rel="noreferrer"
                    key={image.id}
                  >
                    View image <ExternalLink size={13} />
                  </a>
                ))}
              </div>
              {product.approvalStatus === 'PENDING' && (
                <div className="admin-vendor-review-actions">
                  <button
                    className="admin-primary-button"
                    type="button"
                    disabled={reviewingId === product.id}
                    onClick={() => review(product, 'APPROVED')}
                  >
                    <Check size={15} /> Approve
                  </button>
                  <button
                    className="admin-vendor-reject-button"
                    type="button"
                    disabled={reviewingId === product.id}
                    onClick={() => review(product, 'REJECTED')}
                  >
                    <X size={15} /> Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="admin-muted">No vendor products match this status.</p>
      )}
      {pagination && pagination.totalPages > 1 && (
        <div className="vendor-pagination">
          <button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1) }}>Previous</button>
          <span>Page {page} of {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => { setLoading(true); setPage((value) => value + 1) }}>Next</button>
        </div>
      )}
    </section>
  )
}
