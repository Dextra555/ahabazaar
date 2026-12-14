import { useEffect, useState } from 'react'
import {
  ChevronDown,
  ClipboardList,
  ClipboardCheck,
  Image,
  LayoutDashboard,
  Megaphone,
  Menu,
  Package,
  PanelsTopLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Tag,
  Truck,
  X,
  Users,
  Warehouse,
  Store,
} from 'lucide-react'
import './Admin.css'

function AdminSidebar({
  activeTab,
  collapsed,
  mobileOpen,
  onCloseMobile,
  onSelectTab,
  onToggleCollapsed,
}) {
  const [catalogExpanded, setCatalogExpanded] = useState(true)
  const [homepageExpanded, setHomepageExpanded] = useState(true)

  function selectTab(nextTab) {
    onSelectTab(nextTab)
    onCloseMobile()
  }

  return (
    <>
      <aside
        className={`admin-sidebar${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}
        aria-label="Admin navigation"
      >
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-brand">
            <img src="/images/Aha-Bazaar-white-1.webp" alt="Aha Bazaar" />
            <span>Admin Panel</span>
          </div>
          <button
            className="admin-sidebar-collapse"
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>

        <nav className="admin-sidebar-nav" aria-label="Admin pages">
          <p className="admin-sidebar-section-label">WORKSPACE</p>
          <button
            className={`admin-sidebar-link admin-sidebar-dashboard${activeTab === 'dashboard' ? ' is-active' : ''}`}
            type="button"
            onClick={() => selectTab('dashboard')}
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
            title="Dashboard"
          >
            <LayoutDashboard size={17} aria-hidden="true" />
            <span>Dashboard</span>
          </button>
          <div className="admin-sidebar-group-row">
            <button
              className={`admin-sidebar-group${['products', 'categories', 'inventory'].includes(activeTab) ? ' is-active' : ''}`}
              type="button"
              onClick={() => {
                setCatalogExpanded(true)
                selectTab('products')
              }}
              title="Catalog Management"
              aria-current={['products', 'categories', 'inventory'].includes(activeTab) ? 'page' : undefined}
            >
              <Package size={19} aria-hidden="true" />
              <span>Catalog Management</span>
            </button>
            <button
              className="admin-sidebar-group-toggle"
              type="button"
              onClick={() => setCatalogExpanded((expanded) => !expanded)}
              aria-expanded={catalogExpanded}
              aria-label={catalogExpanded ? 'Collapse catalog pages' : 'Expand catalog pages'}
              title={catalogExpanded ? 'Collapse catalog pages' : 'Expand catalog pages'}
            >
              <ChevronDown
                className={catalogExpanded ? '' : 'is-rotated'}
                size={16}
                aria-hidden="true"
              />
            </button>
          </div>

          {catalogExpanded && (
            <div className="admin-sidebar-subnav">
              <button
                className={`admin-sidebar-link${activeTab === 'products' ? ' is-active' : ''}`}
                type="button"
                onClick={() => selectTab('products')}
                aria-current={activeTab === 'products' ? 'page' : undefined}
                title="Products"
              >
                <Package size={17} aria-hidden="true" />
                <span>Products</span>
              </button>
              <button
                className={`admin-sidebar-link${activeTab === 'categories' ? ' is-active' : ''}`}
                type="button"
                onClick={() => selectTab('categories')}
                aria-current={activeTab === 'categories' ? 'page' : undefined}
                title="Categories"
              >
                <Tag size={17} aria-hidden="true" />
                <span>Categories</span>
              </button>
              <button
                className={`admin-sidebar-link${activeTab === 'inventory' ? ' is-active' : ''}`}
                type="button"
                onClick={() => selectTab('inventory')}
                aria-current={activeTab === 'inventory' ? 'page' : undefined}
                title="Inventory"
              >
                <Warehouse size={17} aria-hidden="true" />
                <span>Inventory</span>
              </button>
            </div>
          )}
          <button
            className={`admin-sidebar-link${activeTab === 'orders' ? ' is-active' : ''}`}
            type="button"
            onClick={() => selectTab('orders')}
            aria-current={activeTab === 'orders' ? 'page' : undefined}
            title="Orders"
          >
            <ClipboardList size={17} aria-hidden="true" />
            <span>Orders</span>
          </button>
          <button
            className={`admin-sidebar-link${activeTab === 'delivery-partners' ? ' is-active' : ''}`}
            type="button"
            onClick={() => selectTab('delivery-partners')}
            aria-current={activeTab === 'delivery-partners' ? 'page' : undefined}
            title="Delivery Partners"
          >
            <Truck size={17} aria-hidden="true" />
            <span>Delivery Partners</span>
          </button>
          <button
            className={`admin-sidebar-link${activeTab === 'customers' ? ' is-active' : ''}`}
            type="button"
            onClick={() => selectTab('customers')}
            aria-current={activeTab === 'customers' ? 'page' : undefined}
            title="Customers"
          >
            <Users size={17} aria-hidden="true" />
            <span>Customers</span>
          </button>
          <button
            className={`admin-sidebar-link${activeTab === 'vendors' ? ' is-active' : ''}`}
            type="button"
            onClick={() => selectTab('vendors')}
            aria-current={activeTab === 'vendors' ? 'page' : undefined}
            title="Vendors"
          >
            <Store size={17} aria-hidden="true" />
            <span>Vendors</span>
          </button>
          <button
            className={`admin-sidebar-link${activeTab === 'vendor-products' ? ' is-active' : ''}`}
            type="button"
            onClick={() => selectTab('vendor-products')}
            aria-current={activeTab === 'vendor-products' ? 'page' : undefined}
            title="Vendor Products"
          >
            <ClipboardCheck size={17} aria-hidden="true" />
            <span>Vendor Products</span>
          </button>
          <div className="admin-sidebar-group-row">
            <button
              className={`admin-sidebar-group${['homepage-banners', 'campaigns'].includes(activeTab) ? ' is-active' : ''}`}
              type="button"
              onClick={() => {
                setHomepageExpanded(true)
                selectTab('homepage-banners')
              }}
              title="Homepage Content"
              aria-current={['homepage-banners', 'campaigns'].includes(activeTab) ? 'page' : undefined}
            >
              <PanelsTopLeft size={19} aria-hidden="true" />
              <span>Homepage Content</span>
            </button>
            <button
              className="admin-sidebar-group-toggle"
              type="button"
              onClick={() => setHomepageExpanded((expanded) => !expanded)}
              aria-expanded={homepageExpanded}
              aria-label={homepageExpanded ? 'Collapse homepage content pages' : 'Expand homepage content pages'}
              title={homepageExpanded ? 'Collapse homepage content pages' : 'Expand homepage content pages'}
            >
              <ChevronDown
                className={homepageExpanded ? '' : 'is-rotated'}
                size={16}
                aria-hidden="true"
              />
            </button>
          </div>
          {homepageExpanded && (
            <div className="admin-sidebar-subnav">
              <button
                className={`admin-sidebar-link${activeTab === 'homepage-banners' ? ' is-active' : ''}`}
                type="button"
                onClick={() => selectTab('homepage-banners')}
                aria-current={activeTab === 'homepage-banners' ? 'page' : undefined}
                title="Home Page Banners"
              >
                <Image size={17} aria-hidden="true" />
                <span>Home Page Banners</span>
              </button>
              <button
                className={`admin-sidebar-link${activeTab === 'campaigns' ? ' is-active' : ''}`}
                type="button"
                onClick={() => selectTab('campaigns')}
                aria-current={activeTab === 'campaigns' ? 'page' : undefined}
                title="Homepage campaigns"
              >
                <Megaphone size={17} aria-hidden="true" />
                <span>Campaigns</span>
              </button>
            </div>
          )}
        </nav>
      </aside>

      {mobileOpen && (
        <button
          className="admin-sidebar-backdrop"
          type="button"
          aria-label="Close admin navigation"
          onClick={onCloseMobile}
        />
      )}
    </>
  )
}

function AdminLayout({ activeTab, onSelectTab, children }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!mobileOpen) return undefined

    function closeOnEscape(event) {
      if (event.key === 'Escape') setMobileOpen(false)
    }

    document.addEventListener('keydown', closeOnEscape)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.body.style.overflow = previousOverflow
    }
  }, [mobileOpen])

  return (
    <div className="admin-layout">
      <AdminSidebar
        activeTab={activeTab}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onSelectTab={onSelectTab}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />
      <div className="admin-workspace">
        <div className="admin-mobile-toolbar">
          <button
            className="admin-mobile-nav-button"
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close admin navigation' : 'Open admin navigation'}
          >
            {mobileOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
            <span>{mobileOpen ? 'Close' : 'Menu'}</span>
          </button>
          <span className="admin-mobile-title">Admin Panel</span>
        </div>
        {children}
      </div>
    </div>
  )
}

export default AdminLayout
