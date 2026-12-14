import { useCallback, useEffect, useState } from 'react'
import { Archive, ClipboardCheck, PackagePlus, Pencil, Send } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiRequest, resolveMediaUrl } from '../services/api.js'

const approvalLabels = {
  DRAFT: 'Draft',
  PENDING: 'Awaiting review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
}

function messageOf(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export default function VendorProducts() {
  const [products, setProducts] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [searchParams, setSearchParams] = useSearchParams()
  const approvalStatus = searchParams.get('approvalStatus') || ''
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)

  const loadProducts = useCallback(async () => {
    try {
      const query = new URLSearchParams({ page: String(page), limit: '20' })
      if (approvalStatus) query.set('approvalStatus', approvalStatus)
      const result = await apiRequest(`/vendor/products?${query}`)
      setProducts(result.data)
      setPagination(result.pagination)
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setLoading(false)
    }
  }, [page, approvalStatus])

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { loadProducts() }, [loadProducts])

  async function submitForReview(product) {
    setError('')
    setNotice('')
    setLoading(true)
    try {
      await apiRequest(`/vendor/products/${encodeURIComponent(product.id)}/submit`, {
        method: 'POST',
      })
      setNotice(`${product.name} was submitted for review.`)
      await loadProducts()
    } catch (requestError) {
      setError(messageOf(requestError))
    }
  }

  async function archiveProduct(product) {
    if (!window.confirm(`Archive "${product.name}"? It will no longer be available for sale.`)) return
    setError('')
    setNotice('')
    setLoading(true)
    try {
      await apiRequest(`/vendor/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
      })
      setNotice(`${product.name} was archived.`)
      await loadProducts()
    } catch (requestError) {
      setError(messageOf(requestError))
    }
  }

  return (
    <section className="vendor-products">
      <div className="vendor-products-toolbar">
        <label>
          Approval status
          <select
            value={approvalStatus}
            onChange={(event) => {
              setPage(1)
              setLoading(true)
              setError('')
              const nextParams = new URLSearchParams(searchParams)
              if (event.target.value) nextParams.set('approvalStatus', event.target.value)
              else nextParams.delete('approvalStatus')
              setSearchParams(nextParams)
            }}
          >
            <option value="">All products</option>
            {Object.entries(approvalLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <Link className="vendor-primary-button" to="/vendor/products/new">
          <PackagePlus size={16} /> Add product
        </Link>
      </div>
      {error && <p className="vendor-error" role="alert">{error}</p>}
      {notice && <p className="vendor-success" role="status">{notice}</p>}
      {loading ? (
        <p className="vendor-products-empty">Loading your products…</p>
      ) : products.length ? (
        <div className="vendor-product-list">
          {products.map((product) => (
            <article className="vendor-product-card" key={product.id}>
              <div className="vendor-product-image">
                {product.imageUrl
                  ? <img src={resolveMediaUrl(product.imageUrl)} alt="" />
                  : <PackagePlus size={24} aria-hidden="true" />}
              </div>
              <div className="vendor-product-info">
                <span className={`vendor-approval-badge is-${product.approvalStatus.toLowerCase()}`}>
                  <ClipboardCheck size={14} /> {approvalLabels[product.approvalStatus]}
                </span>
                <h2>{product.name}</h2>
                <p>{product.brand || 'No brand'} · {product.variants.length} variant(s)</p>
                {product.approvalNote && <p className="vendor-rejection-note">{product.approvalNote}</p>}
                <strong>
                  {product.price === null ? 'No active variant' : `£${product.price.toFixed(2)}`}
                </strong>
              </div>
              <div className="vendor-product-actions">
                <Link
                  className="vendor-secondary-button"
                  to={`/vendor/products/${encodeURIComponent(product.id)}`}
                  aria-label={`Edit ${product.name}`}
                >
                  <Pencil size={15} /> Edit
                </Link>
                {['DRAFT', 'REJECTED'].includes(product.approvalStatus) && product.status !== 'ARCHIVED' && (
                  <button
                    className="vendor-secondary-button"
                    type="button"
                    onClick={() => submitForReview(product)}
                  >
                    <Send size={15} /> Submit
                  </button>
                )}
                {product.status !== 'ARCHIVED' && (
                  <button
                    className="vendor-archive-button"
                    type="button"
                    onClick={() => archiveProduct(product)}
                  >
                    <Archive size={15} /> Archive
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="vendor-products-empty">No products match this filter. Add a product to get started.</p>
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
