import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  PackagePlus,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import { apiRequest } from '../services/api.js'
import VendorApproval from './VendorApproval.jsx'
import VendorProductEditor from './VendorProductEditor.jsx'
import VendorProducts from './VendorProducts.jsx'
import './Vendor.css'

function messageOf(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

function VendorDashboard({ vendor }) {
  const contactName = [vendor.firstName, vendor.lastName].filter(Boolean).join(' ')
  const location = [vendor.city, vendor.region, vendor.countryCode].filter(Boolean).join(', ')
  const details = [
    ['Business name', vendor.businessName],
    ['Account email', vendor.email],
    ['Contact person', contactName],
    ['Phone', vendor.phone],
    ['Location', location],
    ['Website', vendor.website],
  ].filter(([, value]) => value)

  return (
    <div className="vendor-dashboard">
      <section className="vendor-dashboard-welcome">
        <div>
          <p className="vendor-eyebrow">BUSINESS PROFILE</p>
          <h2>{vendor.businessName}</h2>
          <p>Your vendor workspace is ready. Use the navigation to manage your business profile and product listings.</p>
        </div>
        <span className="vendor-status-badge">{vendor.status}</span>
      </section>
      <section className="vendor-dashboard-details">
        <div className="vendor-dashboard-section-heading">
          <div>
            <p className="vendor-eyebrow">ACCOUNT DETAILS</p>
            <h2>Your vendor information</h2>
          </div>
          <Link className="vendor-secondary-button" to="/vendor/profile">
            Edit profile <ArrowRight size={15} />
          </Link>
        </div>
        <dl>
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {vendor.description && <p className="vendor-dashboard-description">{vendor.description}</p>}
      </section>
    </div>
  )
}

function VendorShell({ title, eyebrow, children, vendor, onSignOut }) {
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setMobileOpen(false)
  }, [location.pathname])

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

  function navClass({ isActive }) {
    return `vendor-sidebar-link${isActive ? ' is-active' : ''}`
  }

  if (vendor) {
    const pathname = location.pathname
    const productsActive =
      pathname === '/vendor/products' ||
      (pathname.startsWith('/vendor/products/') && pathname !== '/vendor/products/new')

    return (
      <div className="vendor-layout">
        <aside className={`vendor-sidebar${mobileOpen ? ' is-mobile-open' : ''}`} aria-label="Vendor navigation">
          <Link className="vendor-sidebar-brand" to="/vendor/dashboard" onClick={() => setMobileOpen(false)}>
            <img src="/images/Aha-Bazaar-white-1.webp" alt="Aha Bazaar" />
            <span>VENDOR WORKSPACE</span>
          </Link>
          <p className="vendor-sidebar-section">Workspace</p>
          <nav className="vendor-sidebar-nav" aria-label="Vendor pages">
            <NavLink
              to="/vendor/dashboard"
              className={() => `vendor-sidebar-link${pathname === '/vendor' || pathname === '/vendor/dashboard' ? ' is-active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <LayoutDashboard size={18} aria-hidden="true" />
              <span>Dashboard</span>
            </NavLink>
            <NavLink to="/vendor/profile" className={navClass} onClick={() => setMobileOpen(false)}>
              <UserRound size={18} aria-hidden="true" />
              <span>My Profile</span>
            </NavLink>
            <NavLink to="/vendor/products" className={() => `vendor-sidebar-link${productsActive ? ' is-active' : ''}`} onClick={() => setMobileOpen(false)}>
              <Package size={18} aria-hidden="true" />
              <span>My Products</span>
            </NavLink>
            <NavLink to="/vendor/products/new" className={navClass} onClick={() => setMobileOpen(false)}>
              <PackagePlus size={18} aria-hidden="true" />
              <span>Add Product</span>
            </NavLink>
            <NavLink to="/vendor/approval" className={navClass} onClick={() => setMobileOpen(false)}>
              <ClipboardCheck size={18} aria-hidden="true" />
              <span>Product Approval</span>
            </NavLink>
            <NavLink to="/vendor/support" className={navClass} onClick={() => setMobileOpen(false)}>
              <LifeBuoy size={18} aria-hidden="true" />
              <span>Support</span>
            </NavLink>
          </nav>
          <div className="vendor-sidebar-account">
            <div className="vendor-sidebar-account-icon"><Building2 size={18} /></div>
            <div>
              <strong>{vendor.businessName}</strong>
              <span>{vendor.email}</span>
            </div>
          </div>
          <button className="vendor-sidebar-signout" type="button" onClick={onSignOut}>
            <LogOut size={18} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </aside>
        {mobileOpen && (
          <button
            className="vendor-sidebar-backdrop"
            type="button"
            aria-label="Close vendor navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}
        <div className="vendor-workspace">
          <header className="vendor-header">
            <button
              className="vendor-menu-toggle"
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close vendor navigation' : 'Open vendor navigation'}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="vendor-header-context">
              <span>Vendor Panel</span>
              <strong>{vendor.businessName}</strong>
            </div>
            <span className="vendor-header-status"><PackageCheck size={15} /> {vendor.status}</span>
          </header>
          <main className="vendor-content">
            <div className="vendor-heading">
              <p className="vendor-eyebrow">{eyebrow}</p>
              <h1>{title}</h1>
            </div>
            {children}
          </main>
        </div>
      </div>
    )
  }

  return (
    <main className="vendor-screen">
      <header className="vendor-header">
        <Link className="vendor-brand" to="/vendor/profile" aria-label="Aha Bazaar vendor workspace">
          <img src="/images/Aha-Bazaar-white-1.webp" alt="Aha Bazaar" />
          <span>Vendor</span>
        </Link>
        {vendor ? (
          <div className="vendor-header-actions">
            <Link to="/vendor/products">My products</Link>
            <Link to="/vendor/profile">Profile</Link>
            <span>{vendor.businessName}</span>
            <button type="button" onClick={onSignOut}><LogOut size={16} /> Sign out</button>
          </div>
        ) : (
          <Link className="vendor-back" to="/"><ArrowLeft size={16} /> Back to store</Link>
        )}
      </header>
      <div className="vendor-content">
        <div className="vendor-heading">
          <p className="vendor-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
        </div>
        {children}
      </div>
    </main>
  )
}

function AuthForm({ mode, onVendor }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    phone: '',
    businessName: '',
    description: '',
    website: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    region: '',
    postalCode: '',
    countryCode: 'GB',
  })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const registerMode = mode === 'register'

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      if (registerMode) {
        const { data } = await apiRequest('/vendor/auth/register', {
          method: 'POST',
          body: form,
        })
        setNotice(`Registration received for ${data.businessName}. Your account is PENDING approval.`)
      } else {
        const { data } = await apiRequest('/vendor/auth/login', {
          method: 'POST',
          body: { email: form.email, password: form.password },
        })
        onVendor(data)
        navigate('/vendor/profile', { replace: true })
      }
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <VendorShell
      title={registerMode ? 'Register your business' : 'Vendor sign in'}
      eyebrow={registerMode ? 'JOIN AHA BAZAAR' : 'APPROVED VENDOR ACCESS'}
    >
      <div className="vendor-auth-grid">
        <aside className="vendor-auth-aside">
          <ShieldCheck size={28} />
          <h2>{registerMode ? 'Tell us about your store' : 'Welcome back'}</h2>
          <p>{registerMode
            ? 'Submit your business details for administrator review. Approval is required before vendor access is granted.'
            : 'Sign in with an approved vendor account.'}</p>
        </aside>
        <form className="vendor-auth-form" onSubmit={submit}>
          {registerMode && (
            <>
              <label>Business name<input required maxLength={191} value={form.businessName} onChange={(event) => update('businessName', event.target.value)} /></label>
              <div className="vendor-form-row">
                <label>First name<input required maxLength={100} value={form.firstName} onChange={(event) => update('firstName', event.target.value)} /></label>
                <label>Last name<input required maxLength={100} value={form.lastName} onChange={(event) => update('lastName', event.target.value)} /></label>
              </div>
              <label>Phone<input required maxLength={32} value={form.phone} onChange={(event) => update('phone', event.target.value)} /></label>
            </>
          )}
          <label>Email address<input type="email" required maxLength={191} value={form.email} onChange={(event) => update('email', event.target.value)} /></label>
          <label>Password<input type="password" required minLength={8} maxLength={200} autoComplete={registerMode ? 'new-password' : 'current-password'} value={form.password} onChange={(event) => update('password', event.target.value)} /></label>
          {registerMode && (
            <>
              <label>Description<textarea rows={4} maxLength={5000} value={form.description} onChange={(event) => update('description', event.target.value)} /></label>
              <label>Website<input type="url" maxLength={2048} value={form.website} onChange={(event) => update('website', event.target.value)} /></label>
              <label>Address line 1<input maxLength={255} value={form.addressLine1} onChange={(event) => update('addressLine1', event.target.value)} /></label>
              <label>Address line 2<input maxLength={255} value={form.addressLine2} onChange={(event) => update('addressLine2', event.target.value)} /></label>
              <div className="vendor-form-row">
                <label>Town or city<input maxLength={100} value={form.city} onChange={(event) => update('city', event.target.value)} /></label>
                <label>Region<input maxLength={100} value={form.region} onChange={(event) => update('region', event.target.value)} /></label>
              </div>
              <div className="vendor-form-row">
                <label>Postcode<input maxLength={24} value={form.postalCode} onChange={(event) => update('postalCode', event.target.value)} /></label>
                <label>Country code<input required minLength={2} maxLength={2} value={form.countryCode} onChange={(event) => update('countryCode', event.target.value.toUpperCase())} /></label>
              </div>
            </>
          )}
          {error && <p className="vendor-error" role="alert">{error}</p>}
          {notice && <p className="vendor-success" role="status">{notice}</p>}
          <button className="vendor-primary-button" type="submit" disabled={saving}>
            {saving ? 'Saving…' : registerMode ? 'Submit registration' : 'Sign in securely'}
          </button>
          <p className="vendor-auth-switch">
            {registerMode
              ? <>Already registered? <Link to="/vendor/login">Sign in</Link></>
              : <>New vendor? <Link to="/vendor/register">Register</Link></>}
          </p>
        </form>
      </div>
    </VendorShell>
  )
}

function VendorProfile({ vendor, onVendor, onSignOut }) {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (vendor) setForm({ ...vendor })
  }, [vendor])

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { data } = await apiRequest('/vendor/profile', {
        method: 'PUT',
        body: {
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          businessName: form.businessName,
          description: form.description,
          website: form.website,
          addressLine1: form.addressLine1,
          addressLine2: form.addressLine2,
          city: form.city,
          region: form.region,
          postalCode: form.postalCode,
          countryCode: form.countryCode,
        },
      })
      onVendor(data)
      setNotice('Vendor profile updated.')
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (!form) return null

  return (
    <VendorShell title="Business profile" eyebrow="YOUR VENDOR ACCOUNT" vendor={vendor} onSignOut={onSignOut}>
      <div className="vendor-product-actions">
        <Link className="vendor-primary-button" to="/vendor/products">Manage products</Link>
        <Link className="vendor-secondary-button" to="/vendor/products/new">Add product</Link>
      </div>
      <div className="vendor-profile-grid">
        <aside className="vendor-profile-summary">
          <div className="vendor-profile-icon"><Building2 size={26} /></div>
          <h2>{vendor.businessName}</h2>
          <p>{vendor.email}</p>
          <span className="vendor-status-badge">{vendor.status}</span>
          <div className="vendor-approved-note"><PackageCheck size={18} /><span>Approved vendor access</span></div>
        </aside>
        <form className="vendor-profile-form" onSubmit={submit}>
          <h2>Profile details</h2>
          <div className="vendor-form-row">
            <label>First name<input required maxLength={100} value={form.firstName || ''} onChange={(event) => update('firstName', event.target.value)} /></label>
            <label>Last name<input required maxLength={100} value={form.lastName || ''} onChange={(event) => update('lastName', event.target.value)} /></label>
          </div>
          <label>Phone<input required maxLength={32} value={form.phone || ''} onChange={(event) => update('phone', event.target.value)} /></label>
          <label>Business name<input required maxLength={191} value={form.businessName || ''} onChange={(event) => update('businessName', event.target.value)} /></label>
          <label>Description<textarea rows={4} maxLength={5000} value={form.description || ''} onChange={(event) => update('description', event.target.value)} /></label>
          <label>Website<input type="url" maxLength={2048} value={form.website || ''} onChange={(event) => update('website', event.target.value)} /></label>
          <label>Address line 1<input maxLength={255} value={form.addressLine1 || ''} onChange={(event) => update('addressLine1', event.target.value)} /></label>
          <label>Address line 2<input maxLength={255} value={form.addressLine2 || ''} onChange={(event) => update('addressLine2', event.target.value)} /></label>
          <div className="vendor-form-row">
            <label>Town or city<input maxLength={100} value={form.city || ''} onChange={(event) => update('city', event.target.value)} /></label>
            <label>Region<input maxLength={100} value={form.region || ''} onChange={(event) => update('region', event.target.value)} /></label>
          </div>
          <div className="vendor-form-row">
            <label>Postcode<input maxLength={24} value={form.postalCode || ''} onChange={(event) => update('postalCode', event.target.value)} /></label>
            <label>Country code<input required minLength={2} maxLength={2} value={form.countryCode || 'GB'} onChange={(event) => update('countryCode', event.target.value.toUpperCase())} /></label>
          </div>
          {error && <p className="vendor-error" role="alert">{error}</p>}
          {notice && <p className="vendor-success" role="status">{notice}</p>}
          <button className="vendor-primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
        </form>
      </div>
    </VendorShell>
  )
}

export default function VendorApp() {
  const location = useLocation()
  const navigate = useNavigate()
  const [vendor, setVendor] = useState(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let active = true
    apiRequest('/vendor/auth/me')
      .then(({ data }) => {
        if (active) setVendor(data)
      })
      .catch(() => {
        if (active) setVendor(null)
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => { active = false }
  }, [])

  async function signOut() {
    await apiRequest('/vendor/auth/logout', { method: 'POST' }).catch(() => {})
    setVendor(null)
    navigate('/vendor/login', { replace: true })
  }

  if (checking) {
    return <main className="vendor-screen vendor-loading">Checking vendor session…</main>
  }

  const path = location.pathname
  if (path.endsWith('/register')) return <AuthForm mode="register" onVendor={setVendor} />
  if (path.endsWith('/login')) return <AuthForm mode="login" onVendor={setVendor} />
  if (!vendor) {
    return <><VendorShell title="Vendor sign in required" eyebrow="VENDOR WORKSPACE"><p className="vendor-error">Sign in with an approved vendor account.</p><Link className="vendor-primary-button" to="/vendor/login">Vendor sign in</Link></VendorShell></>
  }
  if (path === '/vendor' || path === '/vendor/dashboard') {
    return (
      <VendorShell title={`Welcome, ${vendor.businessName}`} eyebrow="YOUR BUSINESS AT A GLANCE" vendor={vendor} onSignOut={signOut}>
        <VendorDashboard vendor={vendor} />
      </VendorShell>
    )
  }
  if (path === '/vendor/profile') {
    return <VendorProfile vendor={vendor} onVendor={setVendor} onSignOut={signOut} />
  }
  if (path === '/vendor/products') {
    return (
      <VendorShell title="My products" eyebrow="CATALOG MANAGEMENT" vendor={vendor} onSignOut={signOut}>
        <VendorProducts />
      </VendorShell>
    )
  }
  if (path === '/vendor/products/new') {
    return (
      <VendorShell title="Add product" eyebrow="CREATE A DRAFT" vendor={vendor} onSignOut={signOut}>
        <VendorProductEditor onDone={() => navigate('/vendor/products')} />
      </VendorShell>
    )
  }
  const productMatch = /^\/vendor\/products\/([^/]+)$/.exec(path)
  if (productMatch) {
    return (
      <VendorShell title="Edit product" eyebrow="PRODUCT DETAILS" vendor={vendor} onSignOut={signOut}>
        <VendorProductEditor productId={productMatch[1]} onDone={() => navigate('/vendor/products')} />
      </VendorShell>
    )
  }
  if (path === '/vendor/approval') {
    return (
      <VendorShell title="Product approval" eyebrow="LISTING REVIEW STATUS" vendor={vendor} onSignOut={signOut}>
        <VendorApproval />
      </VendorShell>
    )
  }
  if (path === '/vendor/support') {
    return (
      <VendorShell title="Support" eyebrow="VENDOR HELP" vendor={vendor} onSignOut={signOut}>
        <section className="vendor-support-card">
          <div className="vendor-support-icon"><ShieldCheck size={24} /></div>
          <div>
            <p className="vendor-eyebrow">SUPPORT PLACEHOLDER</p>
            <h2>Vendor support is coming soon</h2>
            <p>For now, use the existing Aha Bazaar help page for general enquiries.</p>
            <Link className="vendor-secondary-button" to="/contact-us/help-support">
              Visit Help &amp; Support <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      </VendorShell>
    )
  }
  return (
    <VendorShell title={`Welcome, ${vendor.businessName}`} eyebrow="YOUR BUSINESS AT A GLANCE" vendor={vendor} onSignOut={signOut}>
      <VendorDashboard vendor={vendor} />
    </VendorShell>
  )
}
