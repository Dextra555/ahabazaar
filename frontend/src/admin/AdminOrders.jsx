import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { apiRequest } from '../services/api.js'
import './AdminOrders.css'

const statuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']
const transitions = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
}
const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })

function messageOf(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loadedRequestKey, setLoadedRequestKey] = useState('')
  const [loadError, setLoadError] = useState({ key: '', message: '' })
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [updating, setUpdating] = useState(false)
  const [notice, setNotice] = useState('')
  const [trackingNumber, setTrackingNumber] = useState('')
  const [deliveryPartners, setDeliveryPartners] = useState([])
  const [deliveryPartnerId, setDeliveryPartnerId] = useState('')
  const [deliveryEarnings, setDeliveryEarnings] = useState('')
  const [assigningDelivery, setAssigningDelivery] = useState(false)
  const params = new URLSearchParams({ page: String(page), limit: '20' })
  if (search) params.set('search', search)
  if (status) params.set('status', status)
  if (dateFrom) params.set('dateFrom', dateFrom)
  if (dateTo) params.set('dateTo', dateTo)
  const requestQuery = params.toString()
  const requestKey = `${requestQuery}&refresh=${refreshKey}`
  const loading = loadedRequestKey !== requestKey
  const error = loadError.key === requestKey ? loadError.message : ''

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(`/admin/orders?${requestQuery}`, { signal: controller.signal })
      .then(({ data, pagination: pageInfo }) => {
        setOrders(data)
        setPagination(pageInfo)
        setLoadedRequestKey(requestKey)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setLoadError({ key: requestKey, message: messageOf(requestError) })
          setLoadedRequestKey(requestKey)
        }
      })
    return () => controller.abort()
  }, [requestKey, requestQuery])

  async function openOrder(orderId) {
    setDetailLoading(true)
    setDetailError('')
    setSelectedOrder(null)
    try {
      const { data } = await apiRequest(`/admin/orders/${encodeURIComponent(orderId)}`)
      setSelectedOrder(data)
      setTrackingNumber(data.trackingNumber || '')
      setDeliveryPartnerId(data.deliveryAssignment?.deliveryPartner?.id || '')
      setDeliveryEarnings(
        data.deliveryAssignment ? String(data.deliveryAssignment.earningsAmount) : '',
      )
      try {
        const { data: availablePartners } = await apiRequest('/admin/delivery-partners?available=true')
        setDeliveryPartners(availablePartners)
      } catch (requestError) {
        setDetailError(messageOf(requestError))
      }
    } catch (requestError) {
      setDetailError(messageOf(requestError))
    } finally {
      setDetailLoading(false)
    }
  }

  async function updateStatus(nextStatus) {
    if (!selectedOrder) return
    setUpdating(true)
    setDetailError('')
    setNotice('')
    try {
      const { data } = await apiRequest(
        `/admin/orders/${encodeURIComponent(selectedOrder.id)}/status`,
        {
          method: 'PATCH',
          body: { status: nextStatus, trackingNumber },
        },
      )
      setSelectedOrder({ ...selectedOrder, ...data })
      setNotice(`Order updated to ${nextStatus}.`)
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      setDetailError(messageOf(requestError))
    } finally {
      setUpdating(false)
    }
  }

  async function recordCashOnDeliveryPayment() {
    if (!selectedOrder) return
    setUpdating(true)
    setDetailError('')
    setNotice('')
    try {
      const { data } = await apiRequest(
        `/admin/orders/${encodeURIComponent(selectedOrder.id)}/cash-payment`,
        { method: 'POST' },
      )
      setSelectedOrder({ ...selectedOrder, ...data })
      setNotice('Cash payment recorded.')
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      setDetailError(messageOf(requestError))
    } finally {
      setUpdating(false)
    }
  }

  async function assignDelivery() {
    if (!selectedOrder) return
    setAssigningDelivery(true)
    setDetailError('')
    setNotice('')
    try {
      const { data } = await apiRequest(
        `/admin/orders/${encodeURIComponent(selectedOrder.id)}/delivery-assignment`,
        {
          method: 'POST',
          body: {
            partnerId: deliveryPartnerId,
            earningsAmount: Number(deliveryEarnings),
          },
        },
      )
      const { data: detail } = await apiRequest(`/admin/orders/${encodeURIComponent(selectedOrder.id)}`)
      setSelectedOrder(detail)
      setDeliveryPartnerId(data.deliveryPartnerId)
      setDeliveryEarnings(String(data.earningsAmount))
      setNotice('Delivery partner assignment saved.')
      setRefreshKey((key) => key + 1)
      const { data: availablePartners } = await apiRequest('/admin/delivery-partners?available=true')
      setDeliveryPartners(availablePartners)
    } catch (requestError) {
      setDetailError(messageOf(requestError))
    } finally {
      setAssigningDelivery(false)
    }
  }

  function applyFilters(event) {
    event.preventDefault()
    setPage(1)
    setSearch(searchText.trim())
  }

  const availableTransitions = transitions[selectedOrder?.status] || []

  return (
    <section className="admin-orders">
      <header className="admin-orders-heading">
        <div>
          <p className="admin-eyebrow">CUSTOMER FULFILMENT</p>
          <h2>Order management</h2>
          <p className="admin-muted">Review orders, customers, payment state, and delivery progress.</p>
        </div>
      </header>

      <form className="admin-orders-filters" onSubmit={applyFilters}>
        <label className="admin-orders-search">
          Search orders
          <span>
            <Search size={16} aria-hidden="true" />
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Order ID, name, email or phone"
              maxLength={191}
            />
          </span>
        </label>
        <label>
          Order status
          <select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }}>
            <option value="">All statuses</option>
            {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label>
          From
          <input type="date" value={dateFrom} onChange={(event) => { setPage(1); setDateFrom(event.target.value) }} />
        </label>
        <label>
          To
          <input type="date" value={dateTo} onChange={(event) => { setPage(1); setDateTo(event.target.value) }} />
        </label>
        <button className="admin-primary-button" type="submit">Search</button>
      </form>

      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <div className="admin-table-wrap">
        {loading ? <p className="admin-loading">Loading orders…</p> : error ? null : orders.length ? (
          <table className="admin-table admin-orders-table">
            <thead>
<<<<<<< HEAD
              <tr><th>Order</th><th>Customer</th><th>Delivery address</th><th>Products</th><th>Total</th><th>Payment</th><th>Status</th><th>Placed</th><th /></tr>
=======
              <tr><th>Order</th><th>Customer</th><th>Products</th><th>Total</th><th>Payment</th><th>Status</th><th>Delivery partner</th><th>Placed</th><th /></tr>
>>>>>>> origin/logi-work
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td><strong>{order.orderNumber}</strong></td>
                  <td>
                    <strong>{[order.customer.firstName, order.customer.lastName].filter(Boolean).join(' ') || 'Customer'}</strong>
                    <small>{order.customer.email}</small>
                    <small>{order.customer.phone || 'No phone provided'}</small>
                  </td>
                  <td>
                    <strong>{order.shippingAddress.recipientName}</strong>
                    <small>{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}</small>
                    <small>{order.shippingAddress.city}{order.shippingAddress.region ? `, ${order.shippingAddress.region}` : ''} {order.shippingAddress.postalCode}</small>
                    <small>{order.shippingAddress.countryCode}{order.shippingAddress.phone ? ` · ${order.shippingAddress.phone}` : ''}</small>
                  </td>
                  <td>{order.items.map((item) => `${item.productName} × ${item.quantity}`).join(', ')}</td>
                  <td>{currency.format(order.grandTotal)}</td>
                  <td>
                    {order.paymentMethod === 'cash_on_delivery' ? 'Cash on delivery' : 'Online'} · {order.paymentStatus}
                  </td>
                  <td><span className={`admin-status status-${order.status.toLowerCase()}`}>{order.status}</span></td>
                  <td>{order.deliveryAssignment
                    ? `${order.deliveryAssignment.deliveryPartner.name} · ${order.deliveryAssignment.status}`
                    : 'Unassigned'}</td>
                  <td>{new Date(order.createdAt).toLocaleString('en-GB')}</td>
                  <td><button className="admin-text-button" type="button" onClick={() => openOrder(order.id)}>View details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="admin-empty"><h3>No orders found</h3><p>Try changing your search or filters.</p></div>
        )}
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="admin-pagination">
          <button className="admin-secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <span>Page {page} of {pagination.totalPages} · {pagination.total} orders</span>
          <button className="admin-secondary-button" type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Next</button>
        </div>
      )}

      {(detailLoading || detailError || selectedOrder) && (
        <div className="admin-order-detail-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setSelectedOrder(null)}>
          <section className="admin-order-detail" role="dialog" aria-modal="true" aria-labelledby="admin-order-detail-title">
            <header>
              <div>
                <p className="admin-eyebrow">ORDER DETAILS</p>
                <h2 id="admin-order-detail-title">{selectedOrder?.orderNumber || 'Order details'}</h2>
              </div>
              <button className="admin-icon-button" type="button" aria-label="Close order details" onClick={() => { setSelectedOrder(null); setDetailError('') }}><X size={19} /></button>
            </header>
            {detailLoading ? <p className="admin-loading">Loading order details…</p> : detailError && !selectedOrder ? (
              <p className="admin-form-error" role="alert">{detailError}</p>
            ) : selectedOrder && (
              <>
                <div className="admin-order-detail-grid">
                  <section>
                    <h3>Customer</h3>
                    <p>{[selectedOrder.customer.firstName, selectedOrder.customer.lastName].filter(Boolean).join(' ') || 'Customer'}</p>
                    <p>{selectedOrder.customer.email}</p>
                    <p>{selectedOrder.customer.phone || 'No phone provided'}</p>
                  </section>
                  <section>
                    <h3>Delivery address</h3>
                    <p>{selectedOrder.shippingAddress.recipientName}</p>
                    <p>{selectedOrder.shippingAddress.line1}{selectedOrder.shippingAddress.line2 ? `, ${selectedOrder.shippingAddress.line2}` : ''}</p>
                    <p>{selectedOrder.shippingAddress.city}{selectedOrder.shippingAddress.region ? `, ${selectedOrder.shippingAddress.region}` : ''} {selectedOrder.shippingAddress.postalCode}</p>
                    <p>{selectedOrder.shippingAddress.countryCode}</p>
                    <p>{selectedOrder.shippingAddress.phone || 'No delivery phone provided'}</p>
                  </section>
                </div>
                <h3>Products</h3>
                <div className="admin-order-items">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id}>
                      <span>{item.productName}{item.variantName ? ` — ${item.variantName}` : ''}{item.sku ? ` (${item.sku})` : ''} × {item.quantity}</span>
                      <strong>{currency.format(item.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <div className="admin-order-totals">
                  <p><span>Subtotal</span><strong>{currency.format(selectedOrder.subtotal)}</strong></p>
                  <p><span>Delivery</span><strong>{currency.format(selectedOrder.shippingTotal)}</strong></p>
                  <p><span>Total</span><strong>{currency.format(selectedOrder.grandTotal)}</strong></p>
                </div>
                <p className="admin-order-meta">
                  Placed {new Date(selectedOrder.createdAt).toLocaleString('en-GB')} ·
                  {' '}{selectedOrder.paymentMethod === 'cash_on_delivery' ? 'Cash on delivery' : 'Online'} · Payment {selectedOrder.paymentStatus}
                </p>
                <section className="admin-delivery-assignment">
                  <div>
                    <p className="admin-eyebrow">LAST-MILE DELIVERY</p>
                    <h3>Delivery assignment</h3>
                    {selectedOrder.deliveryAssignment ? (
                      <p>
                        {selectedOrder.deliveryAssignment.deliveryPartner.name}
                        {' · '}{selectedOrder.deliveryAssignment.deliveryPartner.phone}
                        {' · '}{selectedOrder.deliveryAssignment.status}
                        {' · Assigned '}{new Date(selectedOrder.deliveryAssignment.assignedAt).toLocaleString('en-GB')}
                      </p>
                    ) : <p>No partner assigned yet.</p>}
                  </div>
                  {['PROCESSING', 'SHIPPED'].includes(selectedOrder.status) &&
                    !['DELIVERED', 'CANCELLED'].includes(selectedOrder.deliveryAssignment?.status) && (
                      <div className="admin-delivery-assignment-form">
                        <label>
                          Available delivery partner
                          <select value={deliveryPartnerId} onChange={(event) => setDeliveryPartnerId(event.target.value)} required>
                            <option value="">
                              {!deliveryPartners.length && !selectedOrder.deliveryAssignment
                                ? 'No available delivery partners'
                                : 'Choose a partner'}
                            </option>
                            {[
                              ...deliveryPartners,
                              ...(selectedOrder.deliveryAssignment &&
                              !deliveryPartners.some((partner) => partner.id === selectedOrder.deliveryAssignment.deliveryPartner.id)
                                ? [selectedOrder.deliveryAssignment.deliveryPartner]
                                : []),
                            ].map((partner) => (
                              <option key={partner.id} value={partner.id}>
                                {partner.name} · {partner.phone} · {partner.availabilityStatus}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Delivery earnings (£)
                          <input type="number" min="0" max="9999999.99" step="0.01" value={deliveryEarnings} onChange={(event) => setDeliveryEarnings(event.target.value)} required />
                        </label>
                        <button
                          className="admin-primary-button"
                          type="button"
                          disabled={assigningDelivery || !deliveryPartnerId || deliveryEarnings === ''}
                          onClick={assignDelivery}
                        >
                          {assigningDelivery ? 'Saving assignment…' : selectedOrder.deliveryAssignment ? 'Reassign delivery' : 'Assign delivery'}
                        </button>
                      </div>
                    )}
                  {selectedOrder.deliveryAssignment?.status === 'DELIVERED' && (
                    <p className="admin-delivery-complete">Delivered {new Date(selectedOrder.deliveryAssignment.deliveredAt).toLocaleString('en-GB')}</p>
                  )}
                  {selectedOrder.deliveryAssignment?.failureReason && (
                    <p className="admin-form-error">Latest delivery failure: {selectedOrder.deliveryAssignment.failureReason}</p>
                  )}
                  {selectedOrder.deliveryAssignment?.statusHistory?.length > 0 && (
                    <ol className="admin-order-history">
                      {selectedOrder.deliveryAssignment.statusHistory.map((entry, index) => (
                        <li key={`${entry.createdAt}-${index}`}>
                          <strong>{entry.fromStatus ? `${entry.fromStatus} → ` : ''}{entry.toStatus}</strong>
                          <time>{new Date(entry.createdAt).toLocaleString('en-GB')}</time>
                          {entry.reason && <span>{entry.reason}</span>}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
                <div className="admin-order-status-update">
                  <label>
                    Tracking number
                    <input maxLength={100} value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} />
                  </label>
                  <div>
                    <span>Current status: <strong>{selectedOrder.status}</strong></span>
                    {availableTransitions.map((nextStatus) => (
                      <button
                        className="admin-primary-button"
                        type="button"
                        key={nextStatus}
                        disabled={updating}
                        onClick={() => updateStatus(nextStatus)}
                      >
                        Mark {nextStatus.toLowerCase()}
                      </button>
                    ))}
                    {selectedOrder.paymentMethod === 'cash_on_delivery' &&
                      selectedOrder.paymentStatus === 'PENDING' &&
                      ['SHIPPED', 'DELIVERED'].includes(selectedOrder.status) && (
                        <button
                          className="admin-primary-button"
                          type="button"
                          disabled={updating}
                          onClick={recordCashOnDeliveryPayment}
                        >
                          Record cash received
                        </button>
                      )}
                  </div>
                </div>
                {detailError && <p className="admin-form-error" role="alert">{detailError}</p>}
                <h3>Status history</h3>
                <ol className="admin-order-history">
                  {selectedOrder.statusHistory.map((entry, index) => (
                    <li key={`${entry.createdAt}-${index}`}>
                      <strong>{entry.fromStatus ? `${entry.fromStatus} → ` : ''}{entry.toStatus}</strong>
                      <time>{new Date(entry.createdAt).toLocaleString('en-GB')}</time>
                      {entry.note && <span>{entry.note}</span>}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

export default AdminOrders
