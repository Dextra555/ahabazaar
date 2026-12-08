import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
import './AdminInventory.css'

function messageOf(error) {
  return error instanceof Error ? error.message : 'Inventory could not be loaded.'
}

function stockStatus(item) {
  if (item.availableQuantity <= 0) return 'OUT OF STOCK'
  if (item.lowStockThreshold > 0 && item.availableQuantity <= item.lowStockThreshold) {
    return 'LOW STOCK'
  }
  return 'IN STOCK'
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function AdminInventory() {
  const [view, setView] = useState('stock')
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState(null)
  const [summary, setSummary] = useState(null)
  const [page, setPage] = useState(1)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [stockStatusFilter, setStockStatusFilter] = useState('all')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [loadError, setLoadError] = useState({ key: '', message: '' })
  const [notice, setNotice] = useState('')
  const [selectedItem, setSelectedItem] = useState(null)
  const [stockOnHand, setStockOnHand] = useState('')
  const [lowStockThreshold, setLowStockThreshold] = useState('')
  const [adjustmentReason, setAdjustmentReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [history, setHistory] = useState([])
  const [historyPagination, setHistoryPagination] = useState(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [historySearchText, setHistorySearchText] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  const [historyLoadedKey, setHistoryLoadedKey] = useState('')
  const [historyError, setHistoryError] = useState({ key: '', message: '' })

  const params = new URLSearchParams({ page: String(page), limit: '50' })
  if (search) params.set('search', search)
  if (stockStatusFilter !== 'all') params.set('status', stockStatusFilter)
  const query = params.toString()
  const requestKey = `${query}&refresh=${refreshKey}`
  const loading = loadedKey !== requestKey
  const error = loadError.key === requestKey ? loadError.message : ''
  const historyParams = new URLSearchParams({
    page: String(historyPage),
    limit: '20',
  })
  if (historySearch) historyParams.set('search', historySearch)
  const historyQuery = historyParams.toString()
  const historyRequestKey = `${historyQuery}&refresh=${refreshKey}`
  const historyLoading = historyLoadedKey !== historyRequestKey
  const visibleHistoryError =
    historyError.key === historyRequestKey ? historyError.message : ''

  useEffect(() => {
    if (view !== 'stock') return undefined
    const controller = new AbortController()
    apiRequest(`/admin/inventory?${query}`, { signal: controller.signal })
      .then(({ data, pagination: pageInfo, summary: summaryData }) => {
        setItems(data)
        setPagination(pageInfo)
        setSummary(summaryData)
        setLoadedKey(requestKey)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setLoadError({ key: requestKey, message: messageOf(requestError) })
          setLoadedKey(requestKey)
        }
      })
    return () => controller.abort()
  }, [query, requestKey, view])

  useEffect(() => {
    if (view !== 'history') return undefined
    const controller = new AbortController()
    apiRequest(`/admin/inventory/history?${historyQuery}`, {
      signal: controller.signal,
    })
      .then(({ data, pagination: pageInfo }) => {
        setHistory(data)
        setHistoryPagination(pageInfo)
        setHistoryLoadedKey(historyRequestKey)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setHistoryError({
            key: historyRequestKey,
            message: messageOf(requestError),
          })
          setHistoryLoadedKey(historyRequestKey)
        }
      })
    return () => controller.abort()
  }, [historyQuery, historyRequestKey, view])

  function openAdjustment(item) {
    setSelectedItem(item)
    setStockOnHand(String(item.stockOnHand))
    setLowStockThreshold(String(item.lowStockThreshold))
    setAdjustmentReason('')
    setSaveError('')
  }

  async function saveAdjustment(event) {
    event.preventDefault()
    if (!selectedItem) return
    const nextStock = Number(stockOnHand)
    const nextThreshold = Number(lowStockThreshold)
    if (
      !Number.isSafeInteger(nextStock) ||
      nextStock < 0 ||
      !Number.isSafeInteger(nextThreshold) ||
      nextThreshold < 0 ||
      adjustmentReason.trim().length < 3 ||
      adjustmentReason.trim().length > 255
    ) {
      setSaveError(
        'Enter whole-number quantities and an adjustment reason between 3 and 255 characters.',
      )
      return
    }

    setSaving(true)
    setSaveError('')
    try {
      const { data } = await apiRequest(
        `/admin/inventory/${encodeURIComponent(selectedItem.variantId)}`,
        {
          method: 'PATCH',
          body: {
            stockOnHand: nextStock,
            lowStockThreshold: nextThreshold,
            reason: adjustmentReason.trim(),
          },
        },
      )
      setItems((current) =>
        current.map((item) => (item.variantId === data.variantId ? data : item)),
      )
      setNotice(`Stock updated for ${data.productName} · ${data.variantName}.`)
      setSelectedItem(null)
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setSaveError(messageOf(requestError))
    } finally {
      setSaving(false)
    }
  }

  function applySearch(event) {
    event.preventDefault()
    setPage(1)
    setSearch(searchText.trim())
  }

  function applyHistorySearch(event) {
    event.preventDefault()
    setHistoryPage(1)
    setHistorySearch(historySearchText.trim())
  }

  return (
    <section className="admin-inventory">
      <header className="admin-inventory-heading">
        <div>
          <p className="admin-eyebrow">STOCK CONTROL</p>
          <h2>Inventory</h2>
          <p className="admin-muted">Manage active product stock and low-stock thresholds.</p>
        </div>
      </header>

      {summary && (
        <div className="admin-inventory-summary" aria-label="Inventory stock summary">
          <button
            type="button"
            className={stockStatusFilter === 'all' ? 'is-selected' : ''}
            onClick={() => {
              setPage(1)
              setStockStatusFilter('all')
            }}
          >
            <span>Active variants</span>
            <strong>{summary.totalVariants.toLocaleString('en-GB')}</strong>
          </button>
          <button
            type="button"
            className={stockStatusFilter === 'low_stock' ? 'is-selected is-low-stock' : 'is-low-stock'}
            onClick={() => {
              setPage(1)
              setStockStatusFilter('low_stock')
            }}
          >
            <span>Low stock</span>
            <strong>{summary.lowStockVariants.toLocaleString('en-GB')}</strong>
          </button>
          <button
            type="button"
            className={stockStatusFilter === 'out_of_stock' ? 'is-selected is-out-of-stock' : 'is-out-of-stock'}
            onClick={() => {
              setPage(1)
              setStockStatusFilter('out_of_stock')
            }}
          >
            <span>Out of stock</span>
            <strong>{summary.outOfStockVariants.toLocaleString('en-GB')}</strong>
          </button>
        </div>
      )}

      <div className="admin-inventory-view-tabs" role="tablist" aria-label="Inventory views">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'stock'}
          className={view === 'stock' ? 'is-active' : ''}
          onClick={() => setView('stock')}
        >
          Current stock
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'history'}
          className={view === 'history' ? 'is-active' : ''}
          onClick={() => setView('history')}
        >
          Stock history
        </button>
        <button
          className="admin-secondary-button admin-inventory-refresh"
          type="button"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={view === 'stock' ? loading : historyLoading}
        >
          Refresh
        </button>
      </div>

      {view === 'stock' ? (
        <>
          <form className="admin-inventory-filters" onSubmit={applySearch}>
            <label className="admin-inventory-search">
              Search inventory
              <span>
                <Search size={16} aria-hidden="true" />
                <input
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Product, variant or SKU"
                  maxLength={120}
                />
              </span>
            </label>
            <label className="admin-inventory-status-filter">
              Stock status
              <select
                value={stockStatusFilter}
                onChange={(event) => {
                  setPage(1)
                  setStockStatusFilter(event.target.value)
                }}
              >
                <option value="all">All stock</option>
                <option value="low_stock">Low stock</option>
                <option value="out_of_stock">Out of stock</option>
              </select>
            </label>
            <button className="admin-primary-button" type="submit">Search</button>
          </form>

          {error && <p className="admin-form-error" role="alert">{error}</p>}
          {notice && <p className="admin-notice" role="status">{notice}</p>}
          <div className="admin-table-wrap">
            {loading ? (
              <p className="admin-loading" role="status">Loading inventory…</p>
            ) : error ? null : items.length ? (
              <table className="admin-table admin-inventory-table">
                <thead>
                  <tr><th>Product / SKU</th><th>Variant</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Status</th><th /></tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const status = stockStatus(item)
                    return (
                      <tr key={item.variantId}>
                        <td>
                          <div className="admin-inventory-product">
                            {item.imageUrl && (
                              <img src={resolveMediaUrl(item.imageUrl)} alt="" loading="lazy" />
                            )}
                            <div>
                              <strong>{item.productName}</strong>
                              <small>{item.sku}</small>
                            </div>
                          </div>
                        </td>
                        <td>{item.variantName}</td>
                        <td>{item.stockOnHand.toLocaleString('en-GB')}</td>
                        <td>{item.reservedQuantity.toLocaleString('en-GB')}</td>
                        <td>{item.availableQuantity.toLocaleString('en-GB')}</td>
                        <td>
                          <span
                            className={`admin-status ${
                              status === 'IN STOCK'
                                ? 'status-active'
                                : status === 'LOW STOCK'
                                  ? 'status-draft'
                                  : 'status-archived'
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                        <td>
                          <button
                            className="admin-text-button"
                            type="button"
                            onClick={() => openAdjustment(item)}
                          >
                            Adjust stock
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
              <div className="admin-empty">
                <h3>No inventory found</h3>
                <p>Active products and variants with inventory settings appear here.</p>
              </div>
            )}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="admin-pagination">
              <button
                className="admin-secondary-button"
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>
              <span>Page {page} of {pagination.totalPages} · {pagination.total} variants</span>
              <button
                className="admin-secondary-button"
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <form
            className="admin-inventory-filters admin-inventory-history-filters"
            onSubmit={applyHistorySearch}
          >
            <label className="admin-inventory-search">
              Search stock history
              <span>
                <Search size={16} aria-hidden="true" />
                <input
                  value={historySearchText}
                  onChange={(event) => setHistorySearchText(event.target.value)}
                  placeholder="Product, variant, SKU or reason"
                  maxLength={120}
                />
              </span>
            </label>
            <button className="admin-primary-button" type="submit">Search</button>
          </form>

          {visibleHistoryError && (
            <p className="admin-form-error" role="alert">{visibleHistoryError}</p>
          )}
          <div className="admin-table-wrap">
            {historyLoading ? (
              <p className="admin-loading" role="status">Loading stock history…</p>
            ) : visibleHistoryError ? null : history.length ? (
              <table className="admin-table admin-inventory-table admin-inventory-history-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Product / SKU</th>
                    <th>Stock change</th>
                    <th>Threshold</th>
                    <th>Reason</th>
                    <th>Updated by</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatDate(entry.createdAt)}</td>
                      <td>
                        <strong>{entry.productName}</strong>
                        <small className="admin-inventory-history-sku">
                          {entry.variantName} · {entry.sku}
                        </small>
                      </td>
                      <td>
                        {entry.stockBefore.toLocaleString('en-GB')}
                        {' → '}
                        {entry.stockAfter.toLocaleString('en-GB')}
                      </td>
                      <td>
                        {entry.lowStockThresholdBefore.toLocaleString('en-GB')}
                        {' → '}
                        {entry.lowStockThresholdAfter.toLocaleString('en-GB')}
                      </td>
                      <td>{entry.reason}</td>
                      <td>{entry.changedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="admin-empty">
                <h3>No stock adjustments yet</h3>
                <p>Changes made from the current stock view will appear here.</p>
              </div>
            )}
          </div>

          {historyPagination && historyPagination.totalPages > 1 && (
            <div className="admin-pagination">
              <button
                className="admin-secondary-button"
                type="button"
                disabled={historyPage <= 1}
                onClick={() => setHistoryPage((current) => current - 1)}
              >
                Previous
              </button>
              <span>
                Page {historyPage} of {historyPagination.totalPages} · {historyPagination.total} adjustments
              </span>
              <button
                className="admin-secondary-button"
                type="button"
                disabled={historyPage >= historyPagination.totalPages}
                onClick={() => setHistoryPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {selectedItem && (
        <div
          className="admin-order-detail-backdrop"
          role="presentation"
          onMouseDown={(event) => event.target === event.currentTarget && setSelectedItem(null)}
        >
          <section
            className="admin-inventory-adjustment"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-inventory-adjustment-title"
          >
            <header>
              <div>
                <p className="admin-eyebrow">STOCK ADJUSTMENT</p>
                <h2 id="admin-inventory-adjustment-title">{selectedItem.productName}</h2>
                <p className="admin-muted">{selectedItem.variantName} · {selectedItem.sku}</p>
              </div>
              <button
                className="admin-icon-button"
                type="button"
                aria-label="Close stock adjustment"
                onClick={() => setSelectedItem(null)}
              >
                <X size={19} />
              </button>
            </header>
            <form onSubmit={saveAdjustment}>
              <label>
                Stock on hand
                <input
                  type="number"
                  min={selectedItem.reservedQuantity}
                  step="1"
                  value={stockOnHand}
                  onChange={(event) => setStockOnHand(event.target.value)}
                  required
                />
              </label>
              <label>
                Low-stock threshold
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={lowStockThreshold}
                  onChange={(event) => setLowStockThreshold(event.target.value)}
                  required
                />
              </label>
              <label>
                Adjustment reason
                <textarea
                  value={adjustmentReason}
                  onChange={(event) => setAdjustmentReason(event.target.value)}
                  rows={3}
                  minLength={3}
                  maxLength={255}
                  required
                />
              </label>
              <p className="admin-muted">
                {selectedItem.reservedQuantity} units are reserved for customer orders.
              </p>
              {saveError && <p className="admin-form-error" role="alert">{saveError}</p>}
              <div className="admin-inventory-actions">
                <button
                  className="admin-secondary-button"
                  type="button"
                  disabled={saving}
                  onClick={() => setSelectedItem(null)}
                >
                  Cancel
                </button>
                <button className="admin-primary-button" type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save stock'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

export default AdminInventory
