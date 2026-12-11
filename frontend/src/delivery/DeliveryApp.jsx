import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDownToLine,
  ArrowLeft,
  Check,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  PackageCheck,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
import './DeliveryApp.css'

const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })
const statuses = ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'CANCELLED']
const nextStatus = {
  ASSIGNED: 'ACCEPTED',
  ACCEPTED: 'PICKED_UP',
  PICKED_UP: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
}

function messageOf(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString('en-GB') : '—'
}

function DeliveryLogin({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data } = await apiRequest('/delivery/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      onLogin(data)
    } catch (loginError) {
      setError(messageOf(loginError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="delivery-login-screen">
      <form className="delivery-login-card" onSubmit={submit}>
        <div className="delivery-brand-mark"><Truck size={24} /></div>
        <p className="delivery-eyebrow">AHA BAZAAR DELIVERY</p>
        <h1>Partner sign in</h1>
        <p>Sign in with the unique account provided by your administrator.</p>
        <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={191} /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={200} /></label>
        {error && <p className="delivery-error" role="alert">{error}</p>}
        <button className="delivery-primary-button" type="submit" disabled={saving}>{saving ? 'Signing in…' : 'Sign in securely'}</button>
        <Link to="/" className="delivery-back-link"><ArrowLeft size={15} /> Back to Aha Bazaar</Link>
      </form>
    </main>
  )
}

function DeliverySidebar({ active, navigate }) {
  return (
    <aside className="delivery-sidebar">
      <Link to="/delivery" className="delivery-sidebar-brand">
        <span><Truck size={21} /></span>
        <strong>Aha Bazaar<small>Delivery</small></strong>
      </Link>
      <nav aria-label="Delivery partner navigation">
        <button className={active === 'dashboard' ? 'is-active' : ''} type="button" onClick={() => navigate('/delivery')}>
          <LayoutDashboard size={18} /> Dashboard
        </button>
        <button className={active === 'orders' ? 'is-active' : ''} type="button" onClick={() => navigate('/delivery/orders')}>
          <ClipboardList size={18} /> My orders
        </button>
      </nav>
      <div className="delivery-sidebar-note"><PackageCheck size={18} /><span>Every order, delivered with care.</span></div>
    </aside>
  )
}

function DeliveryLayout({ partner, onPartnerUpdate, active, navigate, onSignOut, children }) {
  const [updatingAvailability, setUpdatingAvailability] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')

  async function toggleAvailability(event) {
    const availabilityStatus = event.target.value
    setUpdatingAvailability(true)
    setAvailabilityError('')
    try {
      const { data } = await apiRequest('/delivery/me/availability', {
        method: 'PATCH',
        body: { availabilityStatus },
      })
      onPartnerUpdate({ ...partner, ...data })
    } catch (error) {
      setAvailabilityError(messageOf(error))
    } finally {
      setUpdatingAvailability(false)
    }
  }

  return (
    <div className="delivery-app-shell">
      <DeliverySidebar active={active} navigate={navigate} />
      <div className="delivery-main-column">
        <header className="delivery-topbar">
          <div className="delivery-mobile-brand"><Truck size={20} /><strong>Aha Bazaar Delivery</strong></div>
          <div className="delivery-topbar-partner">
            {partner.profileImageUrl ? <img src={resolveMediaUrl(partner.profileImageUrl)} alt="" /> : <span>{partner.name.slice(0, 1).toUpperCase()}</span>}
            <div><strong>{partner.name}</strong><small>{partner.phone}</small></div>
          </div>
          <label className="delivery-availability-control">
            <span className={`delivery-presence-dot is-${partner.availabilityStatus.toLowerCase()}`} />
            <select aria-label="Availability status" value={partner.availabilityStatus === 'BUSY' ? 'BUSY' : partner.availabilityStatus} disabled={updatingAvailability || partner.availabilityStatus === 'BUSY'} onChange={toggleAvailability}>
              <option value="AVAILABLE">Available</option>
              <option value="OFFLINE">Offline</option>
              <option value="BUSY">Busy with an order</option>
            </select>
          </label>
          <button className="delivery-signout-button" type="button" onClick={onSignOut}><LogOut size={16} /><span>Sign out</span></button>
        </header>
        {availabilityError && <p className="delivery-inline-error" role="alert">{availabilityError}</p>}
        {children}
      </div>
    </div>
  )
}

function OrderStatusBadge({ status }) {
  return <span className={`delivery-status-badge is-${status.toLowerCase().replaceAll('_', '-')}`}>{status.replaceAll('_', ' ')}</span>
}

function OrderRows({ orders, onSelect }) {
  return (
    <div className="delivery-order-list">
      {orders.map((order) => (
        <button className="delivery-order-row" key={order.id} type="button" onClick={() => onSelect(order.id)}>
          <div className="delivery-order-id"><strong>{order.orderNumber}</strong><small>{order.customerName}</small></div>
          <div className="delivery-order-address"><MapPin size={15} /><span>{[order.deliveryAddress.city, order.deliveryAddress.postalCode].filter(Boolean).join(' · ')}</span></div>
          <div><OrderStatusBadge status={order.status} /><small>{formatDate(order.assignedAt)}</small></div>
          <strong>{currency.format(order.grandTotal)}</strong>
          <ChevronRight className="delivery-order-chevron" size={18} />
        </button>
      ))}
    </div>
  )
}

function DeliveryDashboard({ navigate }) {
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [loadedRefresh, setLoadedRefresh] = useState(null)
  const loading = loadedRefresh !== refresh

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/delivery/dashboard', { signal: controller.signal })
      .then(({ data }) => {
        setDashboard(data)
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(messageOf(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedRefresh(refresh)
      })
    return () => controller.abort()
  }, [refresh])

  const cards = dashboard ? [
    ['Total assigned', dashboard.statistics.totalAssigned],
    ['New orders', dashboard.statistics.newOrders],
    ['Accepted', dashboard.statistics.accepted],
    ['Picked up', dashboard.statistics.pickedUp],
    ['Out for delivery', dashboard.statistics.outForDelivery],
    ['Delivered', dashboard.statistics.delivered],
    ['Failed / cancelled', dashboard.statistics.cancelledOrFailed],
    ["Today's earnings", currency.format(dashboard.statistics.todaysEarnings)],
  ] : []

  return (
    <main className="delivery-content">
      <header className="delivery-page-heading">
        <div><p className="delivery-eyebrow">YOUR DELIVERY WORKSPACE</p><h1>Dashboard</h1><p>Track assigned orders and today's delivery earnings.</p></div>
        <button className="delivery-secondary-button" type="button" onClick={() => { setError(''); setRefresh((value) => value + 1) }} disabled={loading}><RefreshCw size={16} /> Refresh</button>
      </header>
      {error && !loading && <p className="delivery-error" role="alert">{error}</p>}
      {loading ? <p className="delivery-loading">Loading your delivery dashboard…</p> : dashboard && (
        <>
          <section className="delivery-stat-grid" aria-label="Delivery statistics">
            {cards.map(([label, value]) => <article className="delivery-stat-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
          </section>
          <section className="delivery-panel">
            <header><div><h2>Recent assigned orders</h2><p>Your orders only · select one to view details</p></div><button className="delivery-link-button" type="button" onClick={() => navigate('/delivery/orders')}>All orders <ChevronRight size={16} /></button></header>
            {dashboard.orders.length ? <OrderRows orders={dashboard.orders.slice(0, 6)} onSelect={(id) => navigate(`/delivery/orders/${encodeURIComponent(id)}`)} /> : <div className="delivery-empty"><PackageCheck size={28} /><h3>No assigned orders yet</h3><p>New orders assigned by your administrator will appear here.</p></div>}
          </section>
        </>
      )}
    </main>
  )
}

function DeliveryOrders({ navigate }) {
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [loadedKey, setLoadedKey] = useState(null)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (search) params.set('search', search)
    if (status) params.set('status', status)
    return params.toString()
  }, [page, search, status])
  const requestKey = `${query}:${refresh}`
  const loading = loadedKey !== requestKey

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(`/delivery/orders${query ? `?${query}` : ''}`, { signal: controller.signal })
      .then(({ data, pagination: pageInfo }) => {
        setOrders(data)
        setPagination(pageInfo)
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(messageOf(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(requestKey)
      })
    return () => controller.abort()
  }, [query, refresh, requestKey])

  function submitSearch(event) {
    event.preventDefault()
    setError('')
    setSearch(searchText.trim())
    setPage(1)
  }

  return (
    <main className="delivery-content">
      <header className="delivery-page-heading">
        <div><p className="delivery-eyebrow">ASSIGNED TO YOUR ACCOUNT</p><h1>My orders</h1><p>View each customer's delivery details and update the order journey.</p></div>
        <button className="delivery-secondary-button" type="button" onClick={() => { setError(''); setRefresh((value) => value + 1) }} disabled={loading}><RefreshCw size={16} /> Refresh</button>
      </header>
      <form className="delivery-order-filters" onSubmit={submitSearch}>
        <label className="delivery-search"><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search order, customer or phone" maxLength={100} /></label>
        <label>Status
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
            <option value="">All statuses</option>
            {statuses.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <button className="delivery-primary-button" type="submit">Search</button>
      </form>
      {error && !loading && <p className="delivery-error" role="alert">{error}</p>}
      <section className="delivery-panel">
        {loading ? <p className="delivery-loading">Loading assigned orders…</p> : orders.length ? (
          <OrderRows orders={orders} onSelect={(id) => navigate(`/delivery/orders/${encodeURIComponent(id)}`)} />
        ) : <div className="delivery-empty"><PackageCheck size={28} /><h3>No matching orders</h3><p>Try changing the status or search filters.</p></div>}
      </section>
      {pagination && pagination.totalPages > 1 && (
        <div className="delivery-pagination">
          <button className="delivery-secondary-button" type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <span>Page {page} of {pagination.totalPages} · {pagination.total} orders</span>
          <button className="delivery-secondary-button" type="button" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
        </div>
      )}
    </main>
  )
}

function DeliveryOrderDetail({ orderId, navigate, onAvailabilityChange }) {
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [failureReason, setFailureReason] = useState('')
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [loadedKey, setLoadedKey] = useState(null)
  const requestKey = `${orderId}:${refresh}`
  const loading = loadedKey !== requestKey

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(`/delivery/orders/${encodeURIComponent(orderId)}`, { signal: controller.signal })
      .then(({ data }) => {
        setOrder(data)
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(messageOf(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(requestKey)
      })
    return () => controller.abort()
  }, [orderId, requestKey])

  async function updateStatus(status) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { data } = await apiRequest(`/delivery/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: {
          status,
          ...(status === 'FAILED' ? { reason: failureReason } : {}),
        },
      })
      setOrder(data)
      onAvailabilityChange(data.partnerAvailabilityStatus)
      setFailureReason('')
      setNotice(status === 'FAILED' ? 'Delivery failure recorded.' : `Order updated to ${status.replaceAll('_', ' ').toLowerCase()}.`)
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <main className="delivery-content"><p className="delivery-loading">Loading order details…</p></main>
  if (error && !order) return <main className="delivery-content"><p className="delivery-error" role="alert">{error}</p><button className="delivery-secondary-button" type="button" onClick={() => setRefresh((value) => value + 1)}>Try again</button><button className="delivery-secondary-button" type="button" onClick={() => navigate('/delivery/orders')}>Back to orders</button></main>
  if (!order) return null

  const action = nextStatus[order.status]
  const canFail = ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(order.status)

  return (
    <main className="delivery-content">
      <button className="delivery-back-button" type="button" onClick={() => navigate('/delivery/orders')}><ArrowLeft size={16} /> Back to orders</button>
      <header className="delivery-page-heading delivery-order-detail-heading">
        <div><p className="delivery-eyebrow">DELIVERY ORDER</p><h1>{order.orderNumber}</h1><p>Assigned {formatDate(order.assignedAt)} · Placed {formatDate(order.createdAt)}</p></div>
        <OrderStatusBadge status={order.status} />
      </header>
      {notice && <p className="delivery-success" role="status">{notice}</p>}
      {error && <p className="delivery-error" role="alert">{error}</p>}
      <div className="delivery-detail-grid">
        <section className="delivery-panel">
          <h2>Customer</h2>
          <p className="delivery-detail-primary">{order.customerName}</p>
          <p>{order.customerPhone || 'No phone number provided'}</p>
        </section>
        <section className="delivery-panel">
          <h2>Delivery address</h2>
          <p className="delivery-detail-primary">{order.deliveryAddress.recipientName}</p>
          <p>{order.deliveryAddress.line1}{order.deliveryAddress.line2 ? `, ${order.deliveryAddress.line2}` : ''}</p>
          <p>{[order.deliveryAddress.city, order.deliveryAddress.region, order.deliveryAddress.postalCode, order.deliveryAddress.countryCode].filter(Boolean).join(', ')}</p>
        </section>
        <section className="delivery-panel delivery-items-panel">
          <h2>Products</h2>
          {order.items.map((item) => (
            <div className="delivery-item-row" key={item.id}>
              <span>{item.productName}{item.variantName ? ` — ${item.variantName}` : ''} × {item.quantity}</span>
              <strong>{currency.format(item.lineTotal)}</strong>
            </div>
          ))}
          <div className="delivery-order-total"><span>Total amount</span><strong>{currency.format(order.grandTotal)}</strong></div>
        </section>
        <section className="delivery-panel">
          <h2>Payment & delivery earnings</h2>
          <p><span>Payment method</span><strong>{order.paymentMethod === 'cash_on_delivery' ? 'Cash on delivery' : 'Online'}</strong></p>
          <p><span>Payment status</span><strong>{order.paymentStatus}</strong></p>
          <p><span>Your earnings on delivery</span><strong>{currency.format(order.earningsAmount)}</strong></p>
          <p><span>Main order status</span><strong>{order.orderStatus}</strong></p>
        </section>
      </div>
      <section className="delivery-panel delivery-status-panel">
        <header><div><h2>Delivery progress</h2><p>Update one step at a time; each change is recorded.</p></div></header>
        <ol className="delivery-history">
          {order.statusHistory.map((entry, index) => (
            <li key={`${entry.createdAt}-${index}`}><span className="delivery-history-marker" /><div><strong>{entry.toStatus.replaceAll('_', ' ')}</strong>{entry.reason && <small>{entry.reason}</small>}<time>{formatDate(entry.createdAt)}</time></div></li>
          ))}
        </ol>
        {action && (
          <div className="delivery-actions">
            {canFail && (
              <label>Report delivery failure
                <input value={failureReason} onChange={(event) => setFailureReason(event.target.value)} placeholder="Required if this delivery cannot be completed" maxLength={1000} />
              </label>
            )}
            {canFail && <button className="delivery-danger-button" type="button" disabled={saving || !failureReason.trim()} onClick={() => updateStatus('FAILED')}><ArrowDownToLine size={16} /> Mark failed</button>}
            <button className="delivery-primary-button" type="button" disabled={saving} onClick={() => updateStatus(action)}>
              <Check size={16} /> {saving ? 'Saving…' : `Mark ${action.replaceAll('_', ' ').toLowerCase()}`}
            </button>
          </div>
        )}
        {order.status === 'DELIVERED' && <p className="delivery-success"><Check size={16} /> Delivered {formatDate(order.deliveredAt)}</p>}
        {order.status === 'FAILED' && <p className="delivery-error">Failure reason: {order.failureReason}</p>}
        {order.status === 'CANCELLED' && <p className="delivery-muted">This delivery assignment was cancelled.</p>}
      </section>
    </main>
  )
}

function DeliveryApp() {
  const location = useLocation()
  const navigate = useNavigate()
  const [partner, setPartner] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const path = location.pathname.replace(/^\/delivery\/?/, '')
  const isLogin = path === 'login'

  useEffect(() => {
    let active = true
    apiRequest('/delivery/auth/me')
      .then(({ data }) => {
        if (active) setPartner(data)
      })
      .catch((error) => {
        if (active && error.status !== 401) setSessionError(messageOf(error))
      })
      .finally(() => {
        if (active) setCheckingSession(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (checkingSession) return
    if (!partner && !isLogin) navigate('/delivery/login', { replace: true })
    if (partner && isLogin) navigate('/delivery', { replace: true })
  }, [checkingSession, isLogin, navigate, partner])

  async function signOut() {
    try {
      await apiRequest('/delivery/auth/logout', { method: 'POST' })
      setPartner(null)
      navigate('/delivery/login', { replace: true })
    } catch (error) {
      setSessionError(messageOf(error))
    }
  }

  if (checkingSession) {
    return <main className="delivery-login-screen"><p className="delivery-loading">Checking your secure session…</p></main>
  }
  if (!partner && isLogin) {
    return <><DeliveryLogin onLogin={(data) => { setPartner(data); navigate('/delivery', { replace: true }) }} />{sessionError && <p className="delivery-inline-error" role="alert">{sessionError}</p>}</>
  }
  if (!partner) return <main className="delivery-login-screen"><p className="delivery-loading">Opening delivery partner sign in…</p></main>

  const isDetail = path.startsWith('orders/')
  const active = path === '' ? 'dashboard' : 'orders'
  const orderId = isDetail ? decodeURIComponent(path.slice('orders/'.length)) : ''
  return (
    <DeliveryLayout
      partner={partner}
      onPartnerUpdate={setPartner}
      active={active}
      navigate={navigate}
      onSignOut={signOut}
    >
      {path === 'orders' ? <DeliveryOrders navigate={navigate} />
        : isDetail ? <DeliveryOrderDetail
          orderId={orderId}
          navigate={navigate}
          onAvailabilityChange={(availabilityStatus) => {
            setPartner((current) => ({ ...current, availabilityStatus }))
          }}
        />
          : <DeliveryDashboard navigate={navigate} />}
    </DeliveryLayout>
  )
}

export default DeliveryApp
