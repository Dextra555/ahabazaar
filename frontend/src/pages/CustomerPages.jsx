import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import CustomerLayout from '../components/CustomerLayout.jsx'
import useApiRecord from '../hooks/useApiRecord.js'
import useApiResource from '../hooks/useApiResource.js'
import { apiRequest, resolveMediaUrl } from '../services/api.js'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'
import './StorePages.css'

const currency = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})

function PageHeading({ eyebrow, title, children }) {
  return (
    <div className="store-page-heading">
      <p className="section-kicker">{eyebrow}</p>
      <h1>{title}</h1>
      {children && <p className="section-description">{children}</p>}
    </div>
  )
}

function AccountRequired() {
  const { customer, loading } = useCustomerSession()
  if (loading) return <p className="store-loading">Checking your account…</p>
  if (!customer) return <Navigate to="/login" replace />
  return null
}

function AuthPage({ register = false }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { customer, setCustomer } = useCustomerSession()
  const destination =
    typeof location.state?.from?.pathname === 'string' &&
    location.state.from.pathname.startsWith('/') &&
    !location.state.from.pathname.startsWith('//')
      ? `${location.state.from.pathname}${location.state.from.search || ''}`
      : '/account'
  const [values, setValues] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (customer) return <Navigate to={destination} replace />

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { data } = await apiRequest(
        register ? '/auth/register' : '/auth/login',
        {
          method: 'POST',
          body: register
            ? values
            : { email: values.email, password: values.password },
        },
      )
      setCustomer(data)
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <section className="customer-form-card">
          <PageHeading
            eyebrow="AHA BAZAAR ACCOUNT"
            title={register ? 'Create your account' : 'Welcome back'}
          >
            {register
              ? 'Create an account to save your basket and follow your orders.'
              : 'Sign in to view your account, basket and orders.'}
          </PageHeading>
          <form className="customer-form" onSubmit={submit}>
            {register && (
              <div className="customer-form-row">
                <label>
                  First name
                  <input
                    autoComplete="given-name"
                    maxLength={100}
                    required
                    value={values.firstName}
                    onChange={(event) => setValues({ ...values, firstName: event.target.value })}
                  />
                </label>
                <label>
                  Last name
                  <input
                    autoComplete="family-name"
                    maxLength={100}
                    required
                    value={values.lastName}
                    onChange={(event) => setValues({ ...values, lastName: event.target.value })}
                  />
                </label>
              </div>
            )}
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                maxLength={191}
                required
                value={values.email}
                onChange={(event) => setValues({ ...values, email: event.target.value })}
              />
            </label>
            {register && (
              <label>
                Phone <span className="customer-optional">(optional)</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  maxLength={32}
                  required
                  value={values.phone}
                  onChange={(event) => setValues({ ...values, phone: event.target.value })}
                />
              </label>
            )}
            <label>
              Password
              <input
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={8}
                maxLength={200}
                required
                value={values.password}
                onChange={(event) => setValues({ ...values, password: event.target.value })}
              />
            </label>
            {error && <p className="store-form-error" role="alert">{error}</p>}
            <button className="button button-green" type="submit" disabled={submitting}>
              {submitting ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <p className="customer-form-switch">
            {register ? 'Already have an account?' : 'New to Aha Bazaar?'}{' '}
            <Link
              to={register ? '/login' : '/register'}
              state={location.state?.from ? { from: location.state.from } : undefined}
            >
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </section>
      </main>
    </CustomerLayout>
  )
}

function AccountPage() {
  const { customer, setCustomer, logout } = useCustomerSession()
  const [values, setValues] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  if (!customer) return <AccountRequired />

  const profile = values || {
    firstName: customer.firstName || '',
    lastName: customer.lastName || '',
    phone: customer.phone || '',
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')
    try {
      const { data } = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: profile,
      })
      setCustomer(data)
      setValues(null)
      setMessage('Your account details have been updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function signOut() {
    try {
      await logout()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <PageHeading eyebrow="YOUR ACCOUNT" title={`Hello${customer.firstName ? `, ${customer.firstName}` : ''}`}>
          Manage your profile and keep track of your shopping.
        </PageHeading>
        <div className="account-grid">
          <nav className="account-nav" aria-label="Account navigation">
            <Link className="is-current" to="/account">Profile</Link>
            <Link to="/account/orders">Your orders</Link>
            <Link to="/account/addresses">Delivery addresses</Link>
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/cart">Basket</Link>
            <button type="button" onClick={signOut}>Sign out</button>
          </nav>
          <form className="customer-form customer-profile-form" onSubmit={saveProfile}>
            <h2>Personal details</h2>
            <label>Email <input type="email" value={customer.email} readOnly /></label>
            <div className="customer-form-row">
              <label>
                First name
                <input
                  autoComplete="given-name"
                  maxLength={100}
                  value={profile.firstName}
                  onChange={(event) => setValues({ ...profile, firstName: event.target.value })}
                />
              </label>
              <label>
                Last name
                <input
                  autoComplete="family-name"
                  maxLength={100}
                  value={profile.lastName}
                  onChange={(event) => setValues({ ...profile, lastName: event.target.value })}
                />
              </label>
            </div>
            <label>
              Phone
              <input
                type="tel"
                autoComplete="tel"
                maxLength={32}
                value={profile.phone}
                onChange={(event) => setValues({ ...profile, phone: event.target.value })}
              />
            </label>
            {message && <p className="store-form-notice" role="status">{message}</p>}
            {error && <p className="store-form-error" role="alert">{error}</p>}
            <button className="button button-green" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save details'}
            </button>
          </form>
        </div>
      </main>
    </CustomerLayout>
  )
}

function CartPage() {
  const {
    customer,
    refreshCartCount,
    cartSyncError,
    retryGuestCartSync,
  } = useCustomerSession()
  const { data: cart, loading, error, retry } = useApiRecord(customer ? '/cart' : '')
  const [actionError, setActionError] = useState('')
  const [busyVariant, setBusyVariant] = useState('')
  if (!customer) return <Navigate to="/login" replace state={{ from: { pathname: '/cart' } }} />

  async function updateItem(variantId, quantity) {
    setBusyVariant(variantId)
    setActionError('')
    try {
      await apiRequest(`/cart/items/${encodeURIComponent(variantId)}`, {
        method: 'PUT',
        body: { quantity },
      })
      await refreshCartCount()
      retry()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setBusyVariant('')
    }
  }

  async function removeItem(variantId) {
    setBusyVariant(variantId)
    setActionError('')
    try {
      await apiRequest(`/cart/items/${encodeURIComponent(variantId)}`, { method: 'DELETE' })
      await refreshCartCount()
      retry()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setBusyVariant('')
    }
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <PageHeading eyebrow="YOUR BASKET" title="Shopping basket" />
        {cartSyncError && (
          <div className="store-state store-error" role="alert">
            <p>Your saved basket could not be added to your account: {cartSyncError}</p>
            <button type="button" onClick={retryGuestCartSync}>Try again</button>
          </div>
        )}
        {loading ? <p className="store-loading">Loading your basket…</p> : error ? (
          <div className="store-state store-error" role="alert">
            <p>We couldn’t load your basket: {error}</p>
            <button type="button" onClick={retry}>Try again</button>
          </div>
        ) : cart?.items?.length ? (
          <>
            <div className="basket-layout">
              <div className="basket-items">
                {cart.items.map((item) => (
                  <article className="basket-item" key={item.variantId}>
                    <Link to={`/products/${item.productSlug}`} className="basket-item-image">
                      {item.imageUrl ? <img src={resolveMediaUrl(item.imageUrl)} alt="" /> : <span aria-hidden="true">AB</span>}
                    </Link>
                    <div className="basket-item-info">
                      <Link to={`/products/${item.productSlug}`}><h2>{item.productName}</h2></Link>
                      <p>{item.variantName}{item.sku ? ` · ${item.sku}` : ''}</p>
                      {!item.available && (
                        <p className="store-form-error">
                          {item.availableQuantity === 0 ? 'Currently unavailable.' : `Only ${item.availableQuantity} available.`}
                        </p>
                      )}
                      <strong>{currency.format(item.price)}</strong>
                      <div className="basket-item-controls">
                        <label>
                          Quantity
                          <select
                            aria-label={`Quantity for ${item.productName}`}
                            value={item.quantity}
                            disabled={busyVariant === item.variantId}
                            onChange={(event) => updateItem(item.variantId, Number(event.target.value))}
                          >
                            {Array.from({
                              length: Math.max(
                                Math.min(item.availableQuantity ?? 99, 99),
                                item.quantity,
                              ),
                            }, (_, index) => index + 1).map((quantity) => (
                              <option key={quantity} value={quantity}>{quantity}</option>
                            ))}
                          </select>
                        </label>
                        <button type="button" onClick={() => removeItem(item.variantId)} disabled={busyVariant === item.variantId}>Remove</button>
                      </div>
                    </div>
                    <strong className="basket-line-total">{currency.format(item.lineTotal)}</strong>
                  </article>
                ))}
                {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
              </div>
              <aside className="basket-summary">
                <h2>Order summary</h2>
                <p><span>Available items</span><strong>{currency.format(cart.total)}</strong></p>
                <p className="basket-shipping-note">Shipping and payment details are confirmed separately.</p>
                {cart.hasUnavailableItems && (
                  <p className="store-form-error">Resolve unavailable items before continuing.</p>
                )}
                <Link
                  className={`button button-green${cart.hasUnavailableItems ? ' is-disabled' : ''}`}
                  aria-disabled={cart.hasUnavailableItems}
                  onClick={(event) => cart.hasUnavailableItems && event.preventDefault()}
                  to="/checkout"
                >
                  Continue to checkout
                </Link>
                <Link className="basket-continue-link" to="/products">Continue shopping</Link>
              </aside>
            </div>
          </>
        ) : (
          <div className="catalog-empty">
            <p>Your basket is empty.</p>
            <Link className="button button-green" to="/products">Browse products</Link>
          </div>
        )}
      </main>
    </CustomerLayout>
  )
}

const blankAddress = {
  label: '',
  recipientName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  region: '',
  postalCode: '',
  countryCode: 'GB',
  isDefaultShipping: false,
}

function CustomerAddressesPage() {
  const { customer } = useCustomerSession()
  const { data: addresses, loading, error, retry } =
    useApiResource(customer ? '/addresses' : '')
  const [editingAddress, setEditingAddress] = useState(null)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyAddressId, setBusyAddressId] = useState('')

  if (!customer) return <AccountRequired />

  async function saveAddress(event) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    setNotice('')
    try {
      const updating = Boolean(editingAddress?.id)
      await apiRequest(
        updating
          ? `/addresses/${encodeURIComponent(editingAddress.id)}`
          : '/addresses',
        {
          method: updating ? 'PUT' : 'POST',
          body: {
            ...editingAddress,
            isDefaultShipping:
              editingAddress.isDefaultShipping || addresses.length === 0,
          },
        },
      )
      setEditingAddress(null)
      setNotice(updating ? 'Delivery address updated.' : 'Delivery address saved.')
      retry()
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function setDefault(address) {
    setBusyAddressId(address.id)
    setFormError('')
    setNotice('')
    try {
      await apiRequest(`/addresses/${encodeURIComponent(address.id)}/default`, {
        method: 'PATCH',
        body: {},
      })
      setNotice(`${address.label || address.recipientName} is now your default delivery address.`)
      retry()
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setBusyAddressId('')
    }
  }

  async function deleteAddress(address) {
    if (!window.confirm(`Delete the address “${address.label || address.recipientName}”?`)) return
    setBusyAddressId(address.id)
    setFormError('')
    setNotice('')
    try {
      await apiRequest(`/addresses/${encodeURIComponent(address.id)}`, {
        method: 'DELETE',
      })
      if (editingAddress?.id === address.id) setEditingAddress(null)
      setNotice('Delivery address deleted.')
      retry()
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setBusyAddressId('')
    }
  }

  function updateField(key, value) {
    setEditingAddress((current) => ({ ...current, [key]: value }))
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <PageHeading eyebrow="YOUR ACCOUNT" title="Delivery addresses">
          Save and manage the addresses you use at checkout.
        </PageHeading>
        <div className="account-grid">
          <nav className="account-nav" aria-label="Account navigation">
            <Link to="/account">Profile</Link>
            <Link to="/account/orders">Your orders</Link>
            <Link className="is-current" to="/account/addresses">Delivery addresses</Link>
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/cart">Basket</Link>
          </nav>
          <section className="customer-addresses">
            {formError && <p className="store-form-error" role="alert">{formError}</p>}
            {notice && <p className="store-form-notice" role="status">{notice}</p>}
            <div className="customer-address-heading">
              <h2>{editingAddress ? (editingAddress.id ? 'Edit address' : 'Add address') : 'Saved addresses'}</h2>
              {!editingAddress && (
                <button
                  className="button button-green"
                  type="button"
                  onClick={() => {
                    setFormError('')
                    setEditingAddress({ ...blankAddress, isDefaultShipping: addresses.length === 0 })
                  }}
                >
                  Add delivery address
                </button>
              )}
            </div>
            {editingAddress ? (
              <form className="customer-form" onSubmit={saveAddress}>
                <label>
                  Address label <span className="customer-optional">(optional)</span>
                  <input maxLength={100} value={editingAddress.label || ''} onChange={(event) => updateField('label', event.target.value)} placeholder="Home, work…" />
                </label>
                <label>
                  Recipient name
                  <input required maxLength={150} autoComplete="name" value={editingAddress.recipientName} onChange={(event) => updateField('recipientName', event.target.value)} />
                </label>
                <label>
                  Phone <span className="customer-optional">(optional)</span>
                  <input type="tel" maxLength={32} autoComplete="tel" value={editingAddress.phone || ''} onChange={(event) => updateField('phone', event.target.value)} />
                </label>
                <label>
                  Address line 1
                  <input required maxLength={255} autoComplete="address-line1" value={editingAddress.line1} onChange={(event) => updateField('line1', event.target.value)} />
                </label>
                <label>
                  Address line 2 <span className="customer-optional">(optional)</span>
                  <input maxLength={255} autoComplete="address-line2" value={editingAddress.line2 || ''} onChange={(event) => updateField('line2', event.target.value)} />
                </label>
                <div className="customer-form-row">
                  <label>
                    Town or city
                    <input required maxLength={100} autoComplete="address-level2" value={editingAddress.city} onChange={(event) => updateField('city', event.target.value)} />
                  </label>
                  <label>
                    County <span className="customer-optional">(optional)</span>
                    <input maxLength={100} autoComplete="address-level1" value={editingAddress.region || ''} onChange={(event) => updateField('region', event.target.value)} />
                  </label>
                </div>
                <div className="customer-form-row">
                  <label>
                    Postcode
                    <input required maxLength={24} autoComplete="postal-code" value={editingAddress.postalCode} onChange={(event) => updateField('postalCode', event.target.value)} />
                  </label>
                  <label>
                    Country code
                    <input required pattern="[A-Za-z]{2}" title="Enter a two-letter country code, such as GB." maxLength={2} autoComplete="country" value={editingAddress.countryCode} onChange={(event) => updateField('countryCode', event.target.value.toUpperCase())} />
                  </label>
                </div>
                <label className="customer-check-label">
                  <input type="checkbox" checked={editingAddress.isDefaultShipping} onChange={(event) => updateField('isDefaultShipping', event.target.checked)} />
                  Make this my default delivery address
                </label>
                <div className="customer-address-form-actions">
                  <button className="button button-outline" type="button" onClick={() => setEditingAddress(null)} disabled={saving}>Cancel</button>
                  <button className="button button-green" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save address'}</button>
                </div>
              </form>
            ) : loading ? (
              <p className="store-loading" role="status">Loading your delivery addresses…</p>
            ) : error ? (
              <div className="store-state store-error" role="alert">
                <p>We couldn’t load your addresses: {error}</p>
                <button type="button" onClick={retry}>Try again</button>
              </div>
            ) : addresses.length ? (
              <div className="customer-address-list">
                {addresses.map((savedAddress) => (
                  <article className="customer-address-card" key={savedAddress.id}>
                    <div>
                      <div className="customer-address-card-heading">
                        <h3>{savedAddress.label || savedAddress.recipientName}</h3>
                        {savedAddress.isDefaultShipping && <span className="order-status">Default</span>}
                      </div>
                      <p>{savedAddress.recipientName}</p>
                      {savedAddress.phone && <p>{savedAddress.phone}</p>}
                      <p>{savedAddress.line1}{savedAddress.line2 ? `, ${savedAddress.line2}` : ''}</p>
                      <p>{savedAddress.city}{savedAddress.region ? `, ${savedAddress.region}` : ''} {savedAddress.postalCode}</p>
                      <p>{savedAddress.countryCode}</p>
                    </div>
                    <div className="customer-address-actions">
                      {!savedAddress.isDefaultShipping && (
                        <button className="admin-text-button" type="button" disabled={busyAddressId === savedAddress.id} onClick={() => setDefault(savedAddress)}>
                          {busyAddressId === savedAddress.id ? 'Saving…' : 'Make default'}
                        </button>
                      )}
                      <button className="admin-text-button" type="button" onClick={() => setEditingAddress({ ...savedAddress })}>Edit</button>
                      <button className="account-remove-button" type="button" disabled={busyAddressId === savedAddress.id} onClick={() => deleteAddress(savedAddress)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="catalog-empty">
                <p>You haven’t saved a delivery address yet.</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </CustomerLayout>
  )
}

function WishlistPage() {
  const { customer } = useCustomerSession()
  const { data: wishlist, loading, error, retry } = useApiRecord(customer ? '/wishlist' : '')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  if (!customer) return <Navigate to="/login" replace />

  async function removeItem(variantId) {
    setActionError('')
    setNotice('')
    try {
      await apiRequest(`/wishlist/items/${encodeURIComponent(variantId)}`, { method: 'DELETE' })
      retry()
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  async function addToCart(item) {
    setActionError('')
    setNotice('')
    try {
      await apiRequest('/cart/items', {
        method: 'POST',
        body: { variantId: item.variantId },
      })
      setNotice(`${item.productName} added to your basket.`)
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <PageHeading eyebrow="SAVED FOR LATER" title="Your wishlist" />
        {loading ? <p className="store-loading">Loading your wishlist…</p> : error ? (
          <div className="store-state store-error" role="alert">
            <p>We couldn’t load your wishlist: {error}</p>
            <button type="button" onClick={retry}>Try again</button>
          </div>
        ) : wishlist?.items?.length ? (
          <div className="account-product-list">
            {wishlist.items.map((item) => (
              <article className="account-product-item" key={item.variantId}>
                <Link className="account-product-image" to={`/products/${item.productSlug}`}>
                  {item.imageUrl ? <img src={resolveMediaUrl(item.imageUrl)} alt="" /> : <span aria-hidden="true">AB</span>}
                </Link>
                <div>
                  <Link to={`/products/${item.productSlug}`}><h2>{item.productName}</h2></Link>
                  <p>{item.variantName} · {currency.format(item.price)}</p>
                  {item.availableQuantity === 0 && <p className="store-form-error">Currently out of stock.</p>}
                </div>
                <div className="account-product-actions">
                  <button className="button button-green" type="button" disabled={item.availableQuantity === 0} onClick={() => addToCart(item)}>Add to basket</button>
                  <button className="account-remove-button" type="button" onClick={() => removeItem(item.variantId)}>Remove</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="catalog-empty">Your wishlist is empty.</p>
        )}
        {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
        {notice && <p className="store-form-notice" role="status">{notice}</p>}
      </main>
    </CustomerLayout>
  )
}

function CheckoutPage() {
  const {
    customer,
    clearCartCount,
    cartSyncError,
    cartSyncing,
    cartRevision,
    retryGuestCartSync,
  } = useCustomerSession()
  const navigate = useNavigate()
  const { data: addresses, loading: addressesLoading, error: addressesError } =
    useApiResource(customer ? '/addresses' : '')
  const [addressSelection, setAddressSelection] = useState(null)
  const [address, setAddress] = useState(null)
  const [saveAddress, setSaveAddress] = useState(false)
  const [actionError, setActionError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const cartResource = useApiRecord(customer ? `/cart?refresh=${cartRevision}` : '')
  const selectedAddress = addressSelection === null
    ? addresses.find((savedAddress) => savedAddress.isDefaultShipping) || addresses[0]
    : addresses.find((savedAddress) => savedAddress.id === addressSelection)
  const addressId = selectedAddress?.id || ''

  const shipping = address || selectedAddress || {
    recipientName: [customer?.firstName, customer?.lastName].filter(Boolean).join(' '),
    phone: customer?.phone || '',
    line1: '',
    line2: '',
    city: '',
    region: '',
    postalCode: '',
    countryCode: 'GB',
  }

  if (!customer) return <Navigate to="/login" replace state={{ from: { pathname: '/checkout' } }} />

  function updateShipping(field, value) {
    setAddressSelection('')
    setAddress({ ...shipping, [field]: value })
  }

  async function placeOrder(event) {
    event.preventDefault()
    setSubmitting(true)
    setActionError('')
    try {
      let selectedAddressId = addressId
      if (!selectedAddressId && saveAddress) {
        const { data: savedAddress } = await apiRequest('/addresses', {
          method: 'POST',
          body: shipping,
        })
        selectedAddressId = savedAddress.id
      }
      const { data } = await apiRequest('/orders', {
        method: 'POST',
        body: selectedAddressId
          ? { addressId: selectedAddressId }
          : { shippingAddress: shipping },
      })
      clearCartCount()
      navigate(`/account/orders/${encodeURIComponent(data.id)}`, { replace: true })
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <PageHeading eyebrow="CHECKOUT" title="Delivery details" />
        {cartSyncing ? <p className="store-loading">Adding your saved basket to your account…</p> : cartSyncError ? (
          <div className="store-state store-error" role="alert">
            <p>Your saved basket could not be added: {cartSyncError}</p>
            <button type="button" onClick={retryGuestCartSync}>Try again</button>
          </div>
        ) : cartResource.loading ? <p className="store-loading">Checking your basket…</p> : cartResource.error ? (
          <div className="store-state store-error" role="alert"><p>{cartResource.error}</p></div>
        ) : !cartResource.data?.items?.length ? (
          <div className="catalog-empty">
            <p>Your basket is empty.</p><Link to="/products">Browse products</Link>
          </div>
        ) : (
          <div className="checkout-layout">
            <form className="customer-form checkout-form" onSubmit={placeOrder}>
              <h2>Shipping address</h2>
              {addresses.length > 0 && (
                <label>
                  Saved address
                  <select
                    value={addressId}
                    onChange={(event) => {
                      setAddressSelection(event.target.value)
                      setAddress(null)
                      setSaveAddress(false)
                    }}
                  >
                    <option value="">Enter a new address</option>
                    {addresses.map((savedAddress) => (
                      <option key={savedAddress.id} value={savedAddress.id}>
                        {savedAddress.label || savedAddress.recipientName} — {savedAddress.line1}, {savedAddress.city}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {addressesLoading && <p className="store-loading">Loading saved addresses…</p>}
              {addressesError && <p className="store-form-error" role="alert">Saved addresses could not be loaded: {addressesError}</p>}
              <label>
                Recipient name
                <input required maxLength={150} autoComplete="name" value={shipping.recipientName} onChange={(event) => updateShipping('recipientName', event.target.value)} />
              </label>
              <label>
                Phone
                <input type="tel" maxLength={32} autoComplete="tel" value={shipping.phone || ''} onChange={(event) => updateShipping('phone', event.target.value)} />
              </label>
              <label>
                Address line 1
                <input required maxLength={255} autoComplete="address-line1" value={shipping.line1 || ''} onChange={(event) => updateShipping('line1', event.target.value)} />
              </label>
              <label>
                Address line 2 <span className="customer-optional">(optional)</span>
                <input maxLength={255} autoComplete="address-line2" value={shipping.line2 || ''} onChange={(event) => updateShipping('line2', event.target.value)} />
              </label>
              <div className="customer-form-row">
                <label>
                  Town or city
                  <input required maxLength={100} autoComplete="address-level2" value={shipping.city || ''} onChange={(event) => updateShipping('city', event.target.value)} />
                </label>
                <label>
                  County <span className="customer-optional">(optional)</span>
                  <input maxLength={100} autoComplete="address-level1" value={shipping.region || ''} onChange={(event) => updateShipping('region', event.target.value)} />
                </label>
              </div>
              <div className="customer-form-row">
                <label>
                  Postcode
                  <input required maxLength={24} autoComplete="postal-code" value={shipping.postalCode || ''} onChange={(event) => updateShipping('postalCode', event.target.value)} />
                </label>
                <label>
                  Country code
                  <input required minLength={2} maxLength={2} autoComplete="country" value={shipping.countryCode || 'GB'} onChange={(event) => updateShipping('countryCode', event.target.value.toUpperCase())} />
                </label>
              </div>
              {!addressId && (
                <label className="customer-check-label">
                  <input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} />
                  Save this address for next time
                </label>
              )}
              {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
              <button className="button button-green" type="submit" disabled={submitting || cartResource.data?.hasUnavailableItems}>
                {submitting ? 'Submitting order…' : 'Place order — payment pending'}
              </button>
              <p className="checkout-payment-note">
                Payment is pending; placing this order does not take payment.
              </p>
            </form>
            <aside className="basket-summary">
              <h2>Order summary</h2>
              {cartResource.data.items.map((item) => (
                <p key={item.variantId}>
                  <span>{item.productName} × {item.quantity}</span>
                  <strong>{currency.format(item.lineTotal)}</strong>
                </p>
              ))}
              <p><span>Subtotal</span><strong>{currency.format(cartResource.data.total)}</strong></p>
              <p><span>Delivery</span><strong>{currency.format(cartResource.data.total >= 50 ? 0 : 4.99)}</strong></p>
              <p className="basket-total"><span>Total</span><strong>{currency.format(cartResource.data.total + (cartResource.data.total >= 50 ? 0 : 4.99))}</strong></p>
              <p className="basket-shipping-note">Free delivery on orders of £50 or more.</p>
              {cartResource.data.hasUnavailableItems && <p className="store-form-error">Your basket includes unavailable items.</p>}
            </aside>
          </div>
        )}
      </main>
    </CustomerLayout>
  )
}

function OrdersPage() {
  const { customer } = useCustomerSession()
  const { data: orders, loading, error, retry } = useApiResource(customer ? '/orders?limit=50' : '')
  if (!customer) return <Navigate to="/login" replace />

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <PageHeading eyebrow="YOUR ACCOUNT" title="Your orders" />
        {loading ? <p className="store-loading">Loading your orders…</p> : error ? (
          <div className="store-state store-error" role="alert">
            <p>We couldn’t load your orders: {error}</p><button type="button" onClick={retry}>Try again</button>
          </div>
        ) : orders.length ? (
          <div className="orders-table-wrap">
            <table className="orders-table">
              <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Delivery address</th><th>Total</th><th>Status</th><th /></tr></thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.orderNumber}</td>
                    <td>{new Date(order.createdAt).toLocaleString('en-GB')}</td>
                    <td>{order.items.map((item) => `${item.productName} × ${item.quantity}`).join(', ')}</td>
                    <td>
                      {order.shippingAddress.recipientName}<br />
                      {order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}<br />
                      {order.shippingAddress.city}{order.shippingAddress.region ? `, ${order.shippingAddress.region}` : ''} {order.shippingAddress.postalCode}, {order.shippingAddress.countryCode}
                    </td>
                    <td>{currency.format(order.grandTotal)}</td>
                    <td><span className="order-status">{order.status}</span><small>{order.paymentStatus.toLowerCase()} payment</small></td>
                    <td><Link to={`/account/orders/${encodeURIComponent(order.id)}`}>View order</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="catalog-empty">You haven’t placed any orders yet.</p>}
      </main>
    </CustomerLayout>
  )
}

function OrderDetailPage() {
  const { id } = useParams()
  const { customer } = useCustomerSession()
  const { data: order, loading, error, retry } = useApiRecord(customer ? `/orders/${encodeURIComponent(id)}` : '')
  if (!customer) return <Navigate to="/login" replace />

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        {loading ? <p className="store-loading">Loading order…</p> : error ? (
          <div className="store-state store-error" role="alert">
            <p>We couldn’t load this order: {error}</p><button type="button" onClick={retry}>Try again</button>
          </div>
        ) : order ? (
          <>
            <PageHeading eyebrow="ORDER DETAILS" title={order.orderNumber}>
              Placed {new Date(order.createdAt).toLocaleString('en-GB')} · {order.status} · {order.paymentStatus.toLowerCase()} payment
            </PageHeading>
            <div className="checkout-layout">
              <section className="customer-form">
                <h2>Items</h2>
                {order.items.map((item) => (
                  <p className="order-detail-item" key={item.id}>
                    <span>{item.productName}{item.variantName ? ` — ${item.variantName}` : ''} × {item.quantity}</span>
                    <strong>{currency.format(item.lineTotal)}</strong>
                  </p>
                ))}
                <p className="basket-total"><span>Subtotal</span><strong>{currency.format(order.subtotal)}</strong></p>
                <p className="basket-total"><span>Delivery</span><strong>{currency.format(order.shippingTotal)}</strong></p>
                <p className="basket-total"><span>Total</span><strong>{currency.format(order.grandTotal)}</strong></p>
                <p className="checkout-payment-note">
                  Payment is pending and no payment has been taken for this order.
                </p>
                <h3>Order status history</h3>
                {order.statusHistory.map((entry, index) => (
                  <p className="order-detail-item" key={`${entry.createdAt}-${index}`}>
                    <span>{entry.fromStatus ? `${entry.fromStatus} → ` : ''}{entry.toStatus}{entry.note ? ` — ${entry.note}` : ''}</span>
                    <time>{new Date(entry.createdAt).toLocaleString('en-GB')}</time>
                  </p>
                ))}
              </section>
              <section className="customer-form">
                <h2>Delivery address</h2>
                <p>{order.shippingAddress.recipientName}</p>
                <p>{order.shippingAddress.line1}</p>
                {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                <p>{order.shippingAddress.city}{order.shippingAddress.region ? `, ${order.shippingAddress.region}` : ''}</p>
                <p>{order.shippingAddress.postalCode}, {order.shippingAddress.countryCode}</p>
                {order.shippingAddress.phone && <p>{order.shippingAddress.phone}</p>}
              </section>
            </div>
          </>
        ) : <p className="catalog-empty">Order not found.</p>}
      </main>
    </CustomerLayout>
  )
}

function AccountOrdersPage() {
  return <OrdersPage />
}

export {
  AccountPage,
  AccountOrdersPage,
  AuthPage,
  CartPage,
  CheckoutPage,
  CustomerAddressesPage,
  OrderDetailPage,
  OrdersPage,
  WishlistPage,
}
