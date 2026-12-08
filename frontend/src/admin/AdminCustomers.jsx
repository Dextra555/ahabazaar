import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { apiRequest } from '../services/api.js'
import './AdminCustomers.css'
import './AdminOrders.css'

function errorMessage(error) {
  return error instanceof Error ? error.message : 'Customer information could not be loaded.'
}

function customerName(customer) {
  return [customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Customer'
}

function formatCurrency(value, currency) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
  }).format(value)
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
  }).format(new Date(value))
}

function AdminCustomers() {
  const [customers, setCustomers] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [loadError, setLoadError] = useState({ key: '', message: '' })
  const [notice, setNotice] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [busyCustomerId, setBusyCustomerId] = useState('')

  const params = new URLSearchParams({ page: String(page), limit: '20' })
  if (search) params.set('search', search)
  if (status) params.set('status', status)
  const query = params.toString()
  const requestKey = `${query}&refresh=${refreshKey}`
  const loading = loadedKey !== requestKey
  const error = loadError.key === requestKey ? loadError.message : ''

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(`/admin/customers?${query}`, { signal: controller.signal })
      .then(({ data, pagination: pageInfo }) => {
        setCustomers(data)
        setPagination(pageInfo)
        setLoadedKey(requestKey)
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError({ key: requestKey, message: errorMessage(error) })
          setLoadedKey(requestKey)
        }
      })
    return () => controller.abort()
  }, [query, requestKey])

  async function openCustomer(customerId) {
    setSelectedCustomer(null)
    setDetailLoading(true)
    setDetailError('')
    try {
      const { data } = await apiRequest(
        `/admin/customers/${encodeURIComponent(customerId)}`,
      )
      setSelectedCustomer(data)
    } catch (error) {
      setDetailError(errorMessage(error))
    } finally {
      setDetailLoading(false)
    }
  }

  async function updateCustomerStatus(customer) {
    const isActive = !customer.isActive
    if (
      !isActive &&
      !window.confirm(`Block customer ${customer.email}? They will no longer be able to sign in.`)
    ) {
      return
    }

    setBusyCustomerId(customer.id)
    setNotice('')
    setDetailError('')
    try {
      const { data } = await apiRequest(
        `/admin/customers/${encodeURIComponent(customer.id)}/status`,
        { method: 'PATCH', body: { isActive } },
      )
      setCustomers((current) =>
        current.map((entry) => (entry.id === data.id ? data : entry)),
      )
      setSelectedCustomer((current) =>
        current?.id === data.id ? { ...current, ...data } : current,
      )
      setNotice(`${customer.email} ${isActive ? 'unblocked' : 'blocked'}.`)
      setRefreshKey((current) => current + 1)
    } catch (error) {
      setDetailError(errorMessage(error))
    } finally {
      setBusyCustomerId('')
    }
  }

  function applyFilters(event) {
    event.preventDefault()
    setPage(1)
    setSearch(searchText.trim())
  }

  return (
    <section className="admin-customers">
      <header className="admin-customers-heading">
        <div>
          <p className="admin-eyebrow">CUSTOMER ACCOUNTS</p>
          <h2>Customers</h2>
          <p className="admin-muted">Review customer details, addresses, order history, and account access.</p>
        </div>
      </header>

      <form className="admin-customers-filters" onSubmit={applyFilters}>
        <label className="admin-customers-search">
          Search customers
          <span>
            <Search size={16} aria-hidden="true" />
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Name, email or phone"
              maxLength={120}
            />
          </span>
        </label>
        <label>
          Account status
          <select
            value={status}
            onChange={(event) => {
              setPage(1)
              setStatus(event.target.value)
            }}
          >
            <option value="">All accounts</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </label>
        <button className="admin-primary-button" type="submit">Search</button>
      </form>

      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <div className="admin-table-wrap">
        {loading ? (
          <p className="admin-loading" role="status">Loading customers…</p>
        ) : error ? null : customers.length ? (
          <table className="admin-table admin-customers-table">
            <thead>
              <tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Joined</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <strong>{customerName(customer)}</strong>
                    <small>{customer.email}</small>
                  </td>
                  <td>{customer.phone || '—'}</td>
                  <td>{customer.orderCount.toLocaleString('en-GB')}</td>
                  <td>{formatDate(customer.createdAt)}</td>
                  <td>
                    <span className={`admin-status ${customer.isActive ? 'status-active' : 'status-archived'}`}>
                      {customer.isActive ? 'ACTIVE' : 'BLOCKED'}
                    </span>
                  </td>
                  <td>
                    <div className="admin-customers-actions">
                      <button
                        className="admin-text-button"
                        type="button"
                        onClick={() => openCustomer(customer.id)}
                      >
                        View
                      </button>
                      <button
                        className={`admin-text-button${customer.isActive ? ' admin-danger' : ''}`}
                        type="button"
                        disabled={busyCustomerId === customer.id}
                        onClick={() => updateCustomerStatus(customer)}
                      >
                        {busyCustomerId === customer.id
                          ? 'Saving…'
                          : customer.isActive
                            ? 'Block'
                            : 'Unblock'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="admin-empty">
            <h3>No customers found</h3>
            <p>Try changing the search or account status filter.</p>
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
          <span>Page {page} of {pagination.totalPages} · {pagination.total} customers</span>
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

      {(detailLoading || detailError || selectedCustomer) && (
        <div
          className="admin-order-detail-backdrop"
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setSelectedCustomer(null)
          }
        >
          <section
            className="admin-order-detail admin-customer-detail"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-customer-detail-title"
          >
            <header>
              <div>
                <p className="admin-eyebrow">CUSTOMER PROFILE</p>
                <h2 id="admin-customer-detail-title">
                  {selectedCustomer ? customerName(selectedCustomer) : 'Customer details'}
                </h2>
              </div>
              <button
                className="admin-icon-button"
                type="button"
                aria-label="Close customer details"
                onClick={() => {
                  setSelectedCustomer(null)
                  setDetailError('')
                }}
              >
                <X size={19} />
              </button>
            </header>
            {detailLoading ? (
              <p className="admin-loading" role="status">Loading customer details…</p>
            ) : detailError && !selectedCustomer ? (
              <p className="admin-form-error" role="alert">{detailError}</p>
            ) : selectedCustomer && (
              <>
                {detailError && <p className="admin-form-error" role="alert">{detailError}</p>}
                <div className="admin-order-detail-grid">
                  <section>
                    <h3>Account</h3>
                    <p>{selectedCustomer.email}</p>
                    <p>{selectedCustomer.phone || 'No phone provided'}</p>
                    <p>{selectedCustomer.orderCount} orders · Joined {formatDate(selectedCustomer.createdAt)}</p>
                    <button
                      className={`admin-secondary-button${selectedCustomer.isActive ? ' admin-danger' : ''}`}
                      type="button"
                      disabled={busyCustomerId === selectedCustomer.id}
                      onClick={() => updateCustomerStatus(selectedCustomer)}
                    >
                      {selectedCustomer.isActive ? 'Block account' : 'Unblock account'}
                    </button>
                  </section>
                  <section>
                    <h3>Saved addresses</h3>
                    {selectedCustomer.addresses.length ? (
                      selectedCustomer.addresses.map((address) => (
                        <p key={address.id}>
                          <strong>{address.label || address.recipientName}</strong><br />
                          {address.line1}{address.line2 ? `, ${address.line2}` : ''}<br />
                          {address.city}{address.region ? `, ${address.region}` : ''} {address.postalCode}<br />
                          {address.countryCode}
                        </p>
                      ))
                    ) : <p>No saved addresses.</p>}
                  </section>
                </div>
                <h3>Order history</h3>
                {selectedCustomer.orders.length ? (
                  <div className="admin-table-wrap">
                    <table className="admin-table admin-customers-table">
                      <thead>
                        <tr><th>Order</th><th>Status</th><th>Payment</th><th>Total</th><th>Date</th></tr>
                      </thead>
                      <tbody>
                        {selectedCustomer.orders.map((order) => (
                          <tr key={order.id}>
                            <td><strong>{order.orderNumber}</strong></td>
                            <td>{order.status}</td>
                            <td>{order.paymentStatus}</td>
                            <td>{formatCurrency(order.grandTotal, order.currency)}</td>
                            <td>{formatDate(order.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="admin-muted">No orders have been placed.</p>}
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default AdminCustomers
