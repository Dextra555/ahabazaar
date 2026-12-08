import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Activity,
  Clock3,
  Megaphone,
  Package,
  PackageX,
  PoundSterling,
  RefreshCw,
  ShoppingBag,
  Tag,
  Users,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
import './AdminDashboard.css'

const currency = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})
const compactCurrency = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const statusColors = {
  PENDING: '#c88a2d',
  CONFIRMED: '#5d80c4',
  PROCESSING: '#9174bf',
  SHIPPED: '#328a8a',
  DELIVERED: '#4b8e60',
  CANCELLED: '#bd6660',
  REFUNDED: '#77808b',
  DRAFT: '#9a8b66',
  ACTIVE: '#4b8e60',
  ARCHIVED: '#77808b',
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Dashboard data could not be loaded.'
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

function Panel({ title, subtitle, action, className = '', children }) {
  return (
    <section className={`dashboard-panel ${className}`}>
      <header className="dashboard-panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

function EmptyState({ children }) {
  return <p className="dashboard-empty">{children}</p>
}

function MetricCard({ title, value, caption, icon: Icon, tone }) {
  return (
    <article className={`dashboard-metric-card tone-${tone}`}>
      <div className="dashboard-metric-top">
        <span>{title}</span>
        <span className="dashboard-metric-icon">
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{caption}</small>
    </article>
  )
}

function ProductThumbnail({ src, name }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <span className="dashboard-product-thumb is-empty" aria-hidden="true">
        <Package size={18} />
      </span>
    )
  }
  return (
    <img
      className="dashboard-product-thumb"
      src={resolveMediaUrl(src)}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      aria-label={name}
    />
  )
}

function CustomerInitials({ name, email }) {
  const initials = (name || email)
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
  return <span className="dashboard-customer-avatar" aria-hidden="true">{initials}</span>
}

function AdminDashboard() {
  const [period, setPeriod] = useState('monthly')
  const [refreshKey, setRefreshKey] = useState(0)
  const requestKey = `${period}:${refreshKey}`
  const [result, setResult] = useState({ key: '', data: null, error: '' })
  const loading = result.key !== requestKey
  const data = result.data
  const error = result.key === requestKey ? result.error : ''

  useEffect(() => {
    let active = true
    apiRequest(`/admin/dashboard?period=${encodeURIComponent(period)}`)
      .then(({ data: dashboard }) => {
        if (active) setResult({ key: requestKey, data: dashboard, error: '' })
      })
      .catch((requestError) => {
        if (active) {
          setResult({
            key: requestKey,
            data: null,
            error: getErrorMessage(requestError),
          })
        }
      })
    return () => {
      active = false
    }
  }, [period, refreshKey, requestKey])

  function retry() {
    setRefreshKey((current) => current + 1)
  }

  return (
    <section className="admin-home-dashboard">
      <header className="dashboard-page-heading">
        <div>
          <p className="admin-eyebrow">STORE OVERVIEW</p>
          <h2>Performance snapshot</h2>
          <p>Live performance from your catalog, orders and customers.</p>
        </div>
        <button className="dashboard-refresh-button" type="button" onClick={retry} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'is-spinning' : ''} aria-hidden="true" />
          {loading ? 'Refreshing…' : 'Refresh dashboard'}
        </button>
      </header>

      {error && (
        <div className="dashboard-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={retry}>Try again</button>
        </div>
      )}

      {!data && loading && (
        <div className="dashboard-loading" role="status">
          <RefreshCw size={18} className="is-spinning" aria-hidden="true" />
          Loading live dashboard data…
        </div>
      )}

      {data && (
        <>
          <div className="dashboard-metrics-grid">
            <MetricCard
              title="Total Products"
              value={data.stats.totalProducts.toLocaleString('en-GB')}
              caption={`${data.stats.activeProducts.toLocaleString('en-GB')} active in catalog`}
              icon={Package}
              tone="green"
            />
            <MetricCard
              title="Active Products"
              value={data.stats.activeProducts.toLocaleString('en-GB')}
              caption="Visible to customers"
              icon={Activity}
              tone="mint"
            />
            <MetricCard
              title="Total Categories"
              value={data.stats.totalCategories.toLocaleString('en-GB')}
              caption="Catalog collections"
              icon={Tag}
              tone="gold"
            />
            <MetricCard
              title="Total Orders"
              value={data.stats.totalOrders.toLocaleString('en-GB')}
              caption={`${data.stats.pendingOrders.toLocaleString('en-GB')} currently pending`}
              icon={ShoppingBag}
              tone="blue"
            />
            <MetricCard
              title="Pending Orders"
              value={data.stats.pendingOrders.toLocaleString('en-GB')}
              caption="Awaiting order processing"
              icon={Clock3}
              tone="amber"
            />
            <MetricCard
              title="Low Stock Variants"
              value={data.stats.lowStockVariants.toLocaleString('en-GB')}
              caption="At or below the reorder threshold"
              icon={AlertTriangle}
              tone="amber"
            />
            <MetricCard
              title="Out of Stock Variants"
              value={data.stats.outOfStockVariants.toLocaleString('en-GB')}
              caption="Unavailable to customers"
              icon={PackageX}
              tone="rose"
            />
            <MetricCard
              title="Total Customers"
              value={data.stats.totalCustomers.toLocaleString('en-GB')}
              caption="Active customer accounts"
              icon={Users}
              tone="purple"
            />
            <MetricCard
              title="Active Campaigns"
              value={data.stats.activeCampaigns.toLocaleString('en-GB')}
              caption="Live in the scheduled window"
              icon={Megaphone}
              tone="rose"
            />
            <MetricCard
              title="Total Revenue"
              value={currency.format(data.stats.totalRevenue)}
              caption="Captured payments · GBP"
              icon={PoundSterling}
              tone="green"
            />
          </div>

          <div className="dashboard-chart-grid">
            <Panel
              title="Sales Overview"
              subtitle="Orders placed and captured GBP revenue"
              className="dashboard-panel-wide"
              action={
                <select
                  aria-label="Sales chart period"
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                >
                  <option value="daily">Daily · 7 days</option>
                  <option value="weekly">Weekly · 8 weeks</option>
                  <option value="monthly">Monthly · 12 months</option>
                </select>
              }
            >
              {data.salesOverview.some((entry) => entry.orderCount > 0 || entry.revenue > 0) ? (
                <ResponsiveContainer width="100%" height={258}>
                  <ComposedChart data={data.salesOverview} margin={{ top: 10, right: 4, bottom: 0, left: 4 }}>
                    <defs>
                      <linearGradient id="salesRevenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2d7652" stopOpacity={0.24} />
                        <stop offset="100%" stopColor="#2d7652" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#edf0eb" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} />
                    <YAxis yAxisId="revenue" tickFormatter={(value) => compactCurrency.format(value)} tickLine={false} axisLine={false} />
                    <YAxis yAxisId="orders" orientation="right" allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip
                      formatter={(value, name) =>
                        name === 'Revenue'
                          ? [currency.format(Number(value)), name]
                          : [Number(value).toLocaleString('en-GB'), name]
                      }
                      contentStyle={{ borderRadius: 8, borderColor: '#e5e9e3' }}
                    />
                    <Legend />
                    <Area
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#2d7652"
                      strokeWidth={2}
                      fill="url(#salesRevenueFill)"
                    />
                    <Line
                      yAxisId="orders"
                      type="monotone"
                      dataKey="orderCount"
                      name="Orders"
                      stroke="#536f9c"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState>No order activity in this period.</EmptyState>
              )}
            </Panel>

            <Panel title="Orders Overview" subtitle="Orders by current status">
              {data.ordersOverview.some((entry) => entry.count > 0) ? (
                <ResponsiveContainer width="100%" height={236}>
                  <PieChart>
                    <Pie
                      data={data.ordersOverview.filter((entry) => entry.count > 0)}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={66}
                      outerRadius={98}
                      paddingAngle={3}
                    >
                      {data.ordersOverview.filter((entry) => entry.count > 0).map((entry) => (
                        <Cell key={entry.status} fill={statusColors[entry.status]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => Number(value).toLocaleString('en-GB')} />
                    <Legend formatter={(value) => value.toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase())} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState>No orders have been placed yet.</EmptyState>
              )}
            </Panel>

            <Panel title="Product Overview" subtitle="Products by catalog status">
              {data.productOverview.some((entry) => entry.count > 0) ? (
                <ResponsiveContainer width="100%" height={236}>
                  <BarChart data={data.productOverview} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="#edf0eb" vertical={false} />
                    <XAxis dataKey="status" tickFormatter={(value) => value.toLowerCase()} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(value) => Number(value).toLocaleString('en-GB')} />
                    <Bar dataKey="count" name="Products" radius={[5, 5, 0, 0]} maxBarSize={48}>
                      {data.productOverview.map((entry) => (
                        <Cell key={entry.status} fill={statusColors[entry.status]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState>No products have been added yet.</EmptyState>
              )}
            </Panel>

            <Panel
              title="Revenue Analytics"
              subtitle="Captured GBP revenue by order date"
              className="dashboard-panel-wide"
            >
              {data.revenueAnalytics.some((entry) => entry.revenue > 0) ? (
                <ResponsiveContainer width="100%" height={258}>
                  <AreaChart data={data.revenueAnalytics} margin={{ top: 10, right: 8, bottom: 0, left: 4 }}>
                    <defs>
                      <linearGradient id="monthlyRevenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#607ea7" stopOpacity={0.24} />
                        <stop offset="100%" stopColor="#607ea7" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#edf0eb" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} />
                    <YAxis tickFormatter={(value) => compactCurrency.format(value)} tickLine={false} axisLine={false} />
                    <Tooltip
                      formatter={(value) => [currency.format(Number(value)), 'Revenue']}
                      contentStyle={{ borderRadius: 8, borderColor: '#e5e9e3' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#607ea7"
                      strokeWidth={2}
                      fill="url(#monthlyRevenueFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState>No captured GBP revenue is available for this period.</EmptyState>
              )}
            </Panel>
          </div>

          <div className="dashboard-activity-grid">
            <Panel title="Recent Orders" subtitle="Latest customer orders" className="dashboard-activity-wide">
              {data.recentOrders.length ? (
                <div className="dashboard-table-wrap">
                  <table className="dashboard-table">
                    <thead>
                      <tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th><th>Date</th></tr>
                    </thead>
                    <tbody>
                      {data.recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td><strong>{order.orderNumber}</strong></td>
                          <td>{order.customerName || order.customerEmail}</td>
                          <td><span className={`dashboard-status status-${order.status.toLowerCase()}`}>{order.status}</span></td>
                          <td>{new Intl.NumberFormat('en-GB', { style: 'currency', currency: order.currency }).format(order.grandTotal)}</td>
                          <td>{formatDate(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState>No recent orders.</EmptyState>
              )}
            </Panel>

            <Panel title="Recently Added Products" subtitle="Latest catalog additions">
              {data.recentProducts.length ? (
                <ul className="dashboard-record-list">
                  {data.recentProducts.map((product) => (
                    <li key={product.id}>
                      <ProductThumbnail src={product.imageUrl} name={product.name} />
                      <div className="dashboard-record-copy">
                        <strong>{product.name}</strong>
                        <span>{product.status.toLowerCase()} · {formatDate(product.createdAt)}</span>
                      </div>
                      <span className="dashboard-record-value">
                        {product.price === null ? '—' : currency.format(product.price)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>No products have been added yet.</EmptyState>
              )}
            </Panel>

            <Panel title="Top Selling Products" subtitle="Ordered units, excluding cancelled and refunded orders">
              {data.topSellingProducts.length ? (
                <ol className="dashboard-record-list dashboard-ranked-list">
                  {data.topSellingProducts.map((product, index) => (
                    <li key={product.id}>
                      <span className="dashboard-rank">{String(index + 1).padStart(2, '0')}</span>
                      <ProductThumbnail src={product.imageUrl} name={product.name} />
                      <div className="dashboard-record-copy">
                        <strong>{product.name}</strong>
                        <span>Product orders</span>
                      </div>
                      <span className="dashboard-record-value">{product.quantity.toLocaleString('en-GB')} units</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState>No product orders to rank yet.</EmptyState>
              )}
            </Panel>

            <Panel title="Recent Customers" subtitle="Newest active customer accounts">
              {data.recentCustomers.length ? (
                <ul className="dashboard-record-list">
                  {data.recentCustomers.map((customer) => (
                    <li key={customer.id}>
                      <CustomerInitials name={customer.name} email={customer.email} />
                      <div className="dashboard-record-copy">
                        <strong>{customer.name || customer.email}</strong>
                        <span>{customer.email}</span>
                      </div>
                      <span className="dashboard-record-date">{formatDate(customer.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>No customer accounts yet.</EmptyState>
              )}
            </Panel>
          </div>
        </>
      )}
    </section>
  )
}

export default AdminDashboard
