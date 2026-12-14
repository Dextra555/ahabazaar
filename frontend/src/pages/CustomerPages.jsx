import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Camera, Eye, EyeOff } from 'lucide-react'
import CustomerLayout from '../components/CustomerLayout.jsx'
import { useStore } from '../store.jsx'
import useApiRecord from '../hooks/useApiRecord.js'
import useApiResource from '../hooks/useApiResource.js'
import {
  apiRemoveAvatar,
  apiRequest,
  apiUploadAvatar,
  resolveMediaUrl,
} from '../services/api.js'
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
  const [showPassword, setShowPassword] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoError, setPhotoError] = useState('')
  const photoInputRef = useRef(null)

  useEffect(
    () => () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview)
    },
    [photoPreview],
  )

  if (customer) return <Navigate to={destination} replace />

  function choosePhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    setPhotoError('')
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Choose a JPG, PNG, or WEBP image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Choose an image that is 5 MB or smaller.')
      return
    }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  function clearPhoto() {
    setPhotoFile(null)
    setPhotoPreview('')
    setPhotoError('')
  }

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
      let nextCustomer = data
      if (register && photoFile) {
        try {
          nextCustomer = await apiUploadAvatar(photoFile)
        } catch {
          nextCustomer = data
        }
      }
      setCustomer(nextCustomer)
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
        <section className={`customer-form-card${register ? ' is-register' : ''}`}>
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
              <div className="profile-avatar-field">
                <div className="profile-avatar-preview">
                  {photoPreview ? (
                    <img src={photoPreview} alt="Profile photo preview" />
                  ) : (
                    <Camera size={26} aria-hidden="true" />
                  )}
                </div>
                <div className="profile-avatar-controls">
                  <p className="profile-avatar-title">
                    Profile photo <span className="customer-optional">(optional)</span>
                  </p>
                  <p className="profile-avatar-hint">JPG, PNG or WEBP · up to 5 MB</p>
                  <input
                    ref={photoInputRef}
                    className="visually-hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Upload profile photo"
                    tabIndex={-1}
                    onChange={choosePhoto}
                  />
                  <div className="profile-avatar-buttons">
                    <button
                      className="button button-outline"
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={submitting}
                    >
                      {photoFile ? 'Change photo' : 'Choose photo'}
                    </button>
                    {photoFile && (
                      <button
                        className="button button-outline profile-avatar-remove"
                        type="button"
                        onClick={clearPhoto}
                        disabled={submitting}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {photoError && <p className="store-form-error" role="alert">{photoError}</p>}
                </div>
              </div>
            )}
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
              <span className="password-input">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  minLength={8}
                  maxLength={200}
                  required
                  aria-describedby={register ? 'password-hint' : undefined}
                  value={values.password}
                  onChange={(event) => setValues({ ...values, password: event.target.value })}
                />
                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </span>
              {register && (
                <span id="password-hint" className="field-hint">Use at least 8 characters.</span>
              )}
            </label>
            {error && <p className="store-form-error" role="alert">{error}</p>}
            <button className="button button-green auth-submit" type="submit" disabled={submitting}>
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

const createBlankAddress = () => ({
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
})

function AddressBook() {
  const { data: addresses, loading, error, retry } = useApiResource('/addresses')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  async function saveAddress(event) {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiRequest(
        form.id ? `/addresses/${encodeURIComponent(form.id)}` : '/addresses',
        { method: form.id ? 'PUT' : 'POST', body: form },
      )
      setForm(null)
      setNotice(form.id ? 'Address updated.' : 'Address added.')
      retry()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteAddress(address) {
    setActionError('')
    setNotice('')
    try {
      await apiRequest(`/addresses/${encodeURIComponent(address.id)}`, { method: 'DELETE' })
      setNotice('Address removed.')
      if (form?.id === address.id) setForm(null)
      retry()
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  return (
    <section className="customer-form address-book">
      <div className="address-book-heading">
        <h2>Saved addresses</h2>
        {!form && (
          <button className="button button-outline" type="button" onClick={() => setForm(createBlankAddress())}>
            Add address
          </button>
        )}
      </div>
      {loading ? <p className="store-loading">Loading your saved addresses…</p> : error ? (
        <div className="store-state store-error" role="alert">
          <p>Saved addresses could not be loaded: {error}</p>
          <button type="button" onClick={retry}>Try again</button>
        </div>
      ) : addresses.length ? (
        <div className="address-book-list">
          {addresses.map((address) => (
            <article className="address-book-item" key={address.id}>
              <div>
                <strong>{address.label || address.recipientName}</strong>
                {address.isDefaultShipping && <span className="order-status">Default</span>}
                <p>{address.recipientName}{address.phone ? ` · ${address.phone}` : ''}</p>
                <p>{[address.line1, address.line2, address.city, address.region, address.postalCode, address.countryCode].filter(Boolean).join(', ')}</p>
              </div>
              <div className="address-book-actions">
                <button type="button" onClick={() => setForm({ ...address })}>Edit</button>
                <button type="button" onClick={() => deleteAddress(address)}>Remove</button>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="catalog-empty">No saved addresses yet.</p>}

      {form && (
        <form className="customer-form address-editor" onSubmit={saveAddress}>
          <h3>{form.id ? 'Edit address' : 'New address'}</h3>
          <label>Address label <span className="customer-optional">(optional)</span><input maxLength={100} value={form.label || ''} onChange={(event) => setForm({ ...form, label: event.target.value })} /></label>
          <label>Recipient name<input required maxLength={150} autoComplete="name" value={form.recipientName} onChange={(event) => setForm({ ...form, recipientName: event.target.value })} /></label>
          <label>Phone <span className="customer-optional">(optional)</span><input type="tel" maxLength={32} autoComplete="tel" value={form.phone || ''} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
          <label>Address line 1<input required maxLength={255} autoComplete="address-line1" value={form.line1} onChange={(event) => setForm({ ...form, line1: event.target.value })} /></label>
          <label>Address line 2 <span className="customer-optional">(optional)</span><input maxLength={255} autoComplete="address-line2" value={form.line2 || ''} onChange={(event) => setForm({ ...form, line2: event.target.value })} /></label>
          <div className="customer-form-row">
            <label>Town or city<input required maxLength={100} autoComplete="address-level2" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
            <label>County <span className="customer-optional">(optional)</span><input maxLength={100} autoComplete="address-level1" value={form.region || ''} onChange={(event) => setForm({ ...form, region: event.target.value })} /></label>
          </div>
          <div className="customer-form-row">
            <label>Postcode<input required maxLength={24} autoComplete="postal-code" value={form.postalCode} onChange={(event) => setForm({ ...form, postalCode: event.target.value })} /></label>
            <label>Country code<input required minLength={2} maxLength={2} autoComplete="country" value={form.countryCode} onChange={(event) => setForm({ ...form, countryCode: event.target.value.toUpperCase() })} /></label>
          </div>
          <label className="customer-check-label"><input type="checkbox" checked={form.isDefaultShipping} onChange={(event) => setForm({ ...form, isDefaultShipping: event.target.checked })} /> Set as default shipping address</label>
          {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
          <div className="address-book-actions">
            <button className="button button-green" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save address'}</button>
            <button className="button button-outline" type="button" onClick={() => { setForm(null); setActionError('') }}>Cancel</button>
          </div>
        </form>
      )}
      {notice && <p className="store-form-notice" role="status">{notice}</p>}
      {!form && actionError && <p className="store-form-error" role="alert">{actionError}</p>}
    </section>
  )
}

function AccountPage() {
  const { customer, setCustomer, logout } = useCustomerSession()
  const [values, setValues] = useState(null)
  const [passwordValues, setPasswordValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [saving, setSaving] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarNotice, setAvatarNotice] = useState('')
  const [avatarError, setAvatarError] = useState('')
  const avatarInputRef = useRef(null)
  if (!customer) return <AccountRequired />

  const initials =
    `${customer.firstName?.[0] || ''}${customer.lastName?.[0] || ''}`.toUpperCase() ||
    customer.email?.[0]?.toUpperCase() ||
    'A'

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

  async function uploadAvatar(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setAvatarNotice('')
    setAvatarError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAvatarError('Choose a JPG, PNG, or WEBP image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Choose an image that is 5 MB or smaller.')
      return
    }
    setAvatarUploading(true)
    try {
      const data = await apiUploadAvatar(file)
      setCustomer(data)
      setAvatarNotice('Your profile photo has been updated.')
    } catch (requestError) {
      setAvatarError(requestError.message)
    } finally {
      setAvatarUploading(false)
    }
  }

  async function removePhoto() {
    setAvatarNotice('')
    setAvatarError('')
    setAvatarUploading(true)
    try {
      const data = await apiRemoveAvatar()
      setCustomer(data)
      setAvatarNotice('Your profile photo has been removed.')
    } catch (requestError) {
      setAvatarError(requestError.message)
    } finally {
      setAvatarUploading(false)
    }
  }

  async function changePassword(event) {
    event.preventDefault()
    setPasswordMessage('')
    setPasswordError('')
    if (passwordValues.newPassword !== passwordValues.confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }
    setChangingPassword(true)
    try {
      await apiRequest('/auth/password', {
        method: 'PUT',
        body: {
          currentPassword: passwordValues.currentPassword,
          newPassword: passwordValues.newPassword,
        },
      })
      setPasswordValues({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordMessage('Your password has been changed.')
    } catch (requestError) {
      setPasswordError(requestError.message)
    } finally {
      setChangingPassword(false)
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
            <div className="profile-avatar-field">
              <div className="profile-avatar-preview">
                {customer.avatarUrl ? (
                  <img src={resolveMediaUrl(customer.avatarUrl)} alt="" />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div className="profile-avatar-controls">
                <p className="profile-avatar-title">Profile photo</p>
                <p className="profile-avatar-hint">JPG, PNG or WEBP · up to 5 MB</p>
                <input
                  ref={avatarInputRef}
                  className="visually-hidden"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Upload profile photo"
                  tabIndex={-1}
                  onChange={uploadAvatar}
                  disabled={avatarUploading}
                />
                <div className="profile-avatar-buttons">
                  <button
                    className="button button-outline"
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={avatarUploading}
                  >
                    {avatarUploading
                      ? 'Uploading…'
                      : customer.avatarUrl
                        ? 'Change photo'
                        : 'Upload photo'}
                  </button>
                  {customer.avatarUrl && (
                    <button
                      className="button button-outline profile-avatar-remove"
                      type="button"
                      onClick={removePhoto}
                      disabled={avatarUploading}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {avatarNotice && <p className="store-form-notice" role="status">{avatarNotice}</p>}
                {avatarError && <p className="store-form-error" role="alert">{avatarError}</p>}
              </div>
            </div>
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
          <form className="customer-form account-password-form" onSubmit={changePassword}>
            <h2>Change password</h2>
            <label>
              Current password
              <input
                type="password"
                autoComplete="current-password"
                minLength={8}
                maxLength={200}
                required
                value={passwordValues.currentPassword}
                onChange={(event) => setPasswordValues({ ...passwordValues, currentPassword: event.target.value })}
              />
            </label>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={200}
                required
                value={passwordValues.newPassword}
                onChange={(event) => setPasswordValues({ ...passwordValues, newPassword: event.target.value })}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={200}
                required
                value={passwordValues.confirmPassword}
                onChange={(event) => setPasswordValues({ ...passwordValues, confirmPassword: event.target.value })}
              />
            </label>
            {passwordMessage && <p className="store-form-notice" role="status">{passwordMessage}</p>}
            {passwordError && <p className="store-form-error" role="alert">{passwordError}</p>}
            <button className="button button-green" type="submit" disabled={changingPassword}>
              {changingPassword ? 'Changing password…' : 'Change password'}
            </button>
          </form>
          <AddressBook />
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
  const {
    customer,
    refreshCartCount,
    wishlistSyncError,
    wishlistSyncing,
    retryGuestWishlistSync,
  } = useCustomerSession()
  const { wishlist: guestWishlist, toggleWishlist, addToCart: addGuestToCart, setCartOpen } = useStore()
  const { data: wishlist, loading, error, retry } = useApiRecord(customer ? '/wishlist' : '')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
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
      await refreshCartCount()
      setNotice(`${item.productName} added to your basket.`)
    } catch (requestError) {
      setActionError(requestError.message)
    }
  }

  if (!customer) {
    return (
      <CustomerLayout>
        <main className="store-page page-shell">
          <PageHeading eyebrow="SAVED FOR LATER" title="Your wishlist" />
          {guestWishlist.length ? (
            <>
              <p className="section-description">
                Your saved items stay on this device. Sign in to sync them with your account.
              </p>
              <div className="account-product-list">
                {guestWishlist.map((item) => (
                  <article className="account-product-item" key={item.id}>
                    <Link className="account-product-image" to={`/products/${encodeURIComponent(item.productSlug || item.id)}`}>
                      {item.imageUrl ? <img src={resolveMediaUrl(item.imageUrl)} alt="" /> : <span aria-hidden="true">AB</span>}
                    </Link>
                    <div>
                      <Link to={`/products/${encodeURIComponent(item.productSlug || item.id)}`}><h2>{item.name}</h2></Link>
                      {item.variantName && <p>{item.variantName}</p>}
                      {item.price != null && <strong>{currency.format(item.price)}</strong>}
                    </div>
                    <div className="account-product-actions">
                      <button
                        className="button button-green"
                        type="button"
                        disabled={!item.variantId || item.availableQuantity === 0}
                        onClick={() => {
                          addGuestToCart({
                            id: item.id,
                            slug: item.productSlug,
                            name: item.name,
                            imageUrl: item.imageUrl,
                            price: item.price,
                            variants: item.variantId
                              ? [{ id: item.variantId, name: item.variantName, price: item.price }]
                              : [],
                          })
                          setCartOpen(true)
                        }}
                      >
                        Add to basket
                      </button>
                      <button className="account-remove-button" type="button" onClick={() => toggleWishlist(item)}>Remove</button>
                    </div>
                  </article>
                ))}
              </div>
              <p className="customer-form-switch"><Link to="/login">Sign in</Link> · <Link to="/register">Create an account</Link></p>
            </>
          ) : (
            <div className="catalog-empty">
              <p>Your wishlist is empty.</p>
              <Link className="button button-green" to="/products">Browse products</Link>
            </div>
          )}
        </main>
      </CustomerLayout>
    )
  }

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        <PageHeading eyebrow="SAVED FOR LATER" title="Your wishlist" />
        {wishlistSyncing && <p className="store-loading">Syncing your saved items to your account…</p>}
        {wishlistSyncError && (
          <div className="store-state store-error" role="alert">
            <p>Your saved items could not be synced: {wishlistSyncError}</p>
            <button type="button" onClick={retryGuestWishlistSync}>Try again</button>
            {guestWishlist.map((item) => (
              <p key={item.id}>
                {item.name}{' '}
                <button type="button" onClick={() => toggleWishlist(item)}>
                  Remove this device copy
                </button>
              </p>
            ))}
          </div>
        )}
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
  const [savedAddress, setSavedAddress] = useState(null)
  const [saveAddress, setSaveAddress] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('cash_on_delivery')
  const [actionError, setActionError] = useState('')
  const [addressSaveNotice, setAddressSaveNotice] = useState('')
  const [savingAddress, setSavingAddress] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const cartResource = useApiRecord(customer ? `/cart?refresh=${cartRevision}` : '')
  const {
    data: paymentConfig,
    loading: paymentConfigLoading,
    error: paymentConfigError,
    retry: retryPaymentConfig,
  } = useApiRecord(customer ? '/payments/config' : '')
  const checkoutAddresses = savedAddress && !addresses.some(({ id }) => id === savedAddress.id)
    ? [savedAddress, ...addresses]
    : addresses
  const selectedAddress = addressSelection === null
    ? checkoutAddresses.find((savedAddressRecord) => savedAddressRecord.isDefaultShipping) || checkoutAddresses[0]
    : checkoutAddresses.find((savedAddressRecord) => savedAddressRecord.id === addressSelection)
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

  async function saveShippingAddress(event) {
    if (!event.currentTarget.form?.reportValidity()) return

    setSavingAddress(true)
    setActionError('')
    setAddressSaveNotice('')
    try {
      const { data: createdAddress } = await apiRequest('/addresses', {
        method: 'POST',
        body: { ...shipping, isDefaultShipping: false },
      })
      setSavedAddress(createdAddress)
      setAddressSelection(createdAddress.id)
      setAddress(createdAddress)
      setSaveAddress(false)
      setAddressSaveNotice('Address saved to your account.')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The address could not be saved.')
    } finally {
      setSavingAddress(false)
    }
  }

  async function placeOrder(event) {
    event.preventDefault()
    setSubmitting(true)
    setActionError('')
    try {
      if (paymentMethod === 'stripe') {
        const { data: currentPaymentConfig } = await apiRequest('/payments/config')
        if (!currentPaymentConfig.stripeCheckoutEnabled) {
          throw new Error('Stripe test checkout is not configured. No order was placed.')
        }
      }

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
          ? { addressId: selectedAddressId, paymentMethod }
          : { shippingAddress: shipping, paymentMethod },
      })
      clearCartCount()
      if (paymentMethod === 'cash_on_delivery') {
        navigate(`/account/orders/${encodeURIComponent(data.id)}`, { replace: true })
        return
      }

      try {
        const { data: checkout } = await apiRequest(
          `/payments/orders/${encodeURIComponent(data.id)}/checkout-session`,
          { method: 'POST' },
        )
        if (checkout.alreadyPaid) {
          navigate(`/account/orders/${encodeURIComponent(data.id)}`, { replace: true })
          return
        }
        const checkoutUrl = new URL(checkout.checkoutUrl)
        if (
          checkoutUrl.protocol !== 'https:' ||
          checkoutUrl.hostname !== 'checkout.stripe.com'
        ) {
          throw new Error('Stripe returned an invalid checkout URL.')
        }
        window.location.assign(checkoutUrl.href)
      } catch (paymentError) {
        navigate(`/account/orders/${encodeURIComponent(data.id)}`, {
          replace: true,
          state: { paymentError: paymentError.message },
        })
      }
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
                  Country code <span className="customer-optional">(2 letters; Singapore is SG)</span>
                  <input required minLength={2} maxLength={2} autoComplete="country" placeholder="GB" value={shipping.countryCode || 'GB'} onChange={(event) => updateShipping('countryCode', event.target.value.toUpperCase())} />
                </label>
              </div>
              {!addressId && (
                <label className="customer-check-label">
                  <input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} />
                  Save this address for next time
                </label>
              )}
              {!addressId && saveAddress && !address?.id && (
                <button
                  className="button button-outline"
                  type="button"
                  onClick={saveShippingAddress}
                  disabled={savingAddress || addressesLoading}
                >
                  {savingAddress ? 'Saving address…' : 'Save address now'}
                </button>
              )}
              {addressSaveNotice && <p className="store-form-notice" role="status">{addressSaveNotice}</p>}
              <label>
                Payment method
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                >
                  <option value="cash_on_delivery">Cash on delivery</option>
                  <option value="stripe" disabled={!paymentConfig?.stripeCheckoutEnabled}>
                    Card via Stripe test{paymentConfig?.stripeCheckoutEnabled ? '' : ' (not configured)'}
                  </option>
                </select>
              </label>
              {paymentMethod === 'cash_on_delivery' ? (
                <p className="checkout-payment-note">
                  Pay cash when your order is delivered. GPay, PhonePe, and Paytm online payments need a payment gateway and are not enabled yet.
                </p>
              ) : (
                <>
                  {paymentConfigLoading && <p className="store-loading">Checking Stripe test checkout…</p>}
                  {paymentConfigError && (
                    <p className="store-form-error" role="alert">
                      Payment availability could not be checked: {paymentConfigError}{' '}
                      <button type="button" onClick={retryPaymentConfig}>Try again</button>
                    </p>
                  )}
                  {!paymentConfigLoading && !paymentConfigError && !paymentConfig?.stripeCheckoutEnabled && (
                    <p className="store-form-error" role="alert">
                      Stripe test checkout is disabled. Set STRIPE_SECRET_KEY (sk_test_...) and STRIPE_WEBHOOK_SECRET (whsec_...) in backend/.env, and set FRONTEND_URL to {window.location.origin}. Then restart the backend. Use test-mode keys only.
                    </p>
                  )}
                </>
              )}
              {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
              <button
                className="button button-green"
                type="submit"
                disabled={
                  submitting ||
                  cartResource.data?.hasUnavailableItems ||
                  (paymentMethod === 'stripe' && (
                    paymentConfigLoading ||
                    paymentConfigError ||
                    !paymentConfig?.stripeCheckoutEnabled
                  ))
                }
              >
                {submitting
                  ? paymentMethod === 'cash_on_delivery' ? 'Placing order…' : 'Preparing secure checkout…'
                  : paymentMethod === 'cash_on_delivery' ? 'Place order — pay on delivery' : 'Place order and pay securely'}
              </button>
              <p className="checkout-payment-note">
                {paymentMethod === 'cash_on_delivery'
                  ? 'Cash on delivery orders remain unpaid until cash is received.'
                  : 'Payments are processed securely by Stripe in test mode. Your order is confirmed only after Stripe verifies payment.'}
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
  const navigate = useNavigate()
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
                    <td>
                      <span className="order-status">{order.status}</span>
                      <small>
                        {order.paymentMethod === 'cash_on_delivery' ? 'cash on delivery' : 'online'} · {order.paymentStatus.toLowerCase()}
                      </small>
                    </td>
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
  const location = useLocation()
  const { customer } = useCustomerSession()
  const { data: order, loading, error, retry } = useApiRecord(customer ? `/orders/${encodeURIComponent(id)}` : '')
  const {
    data: paymentConfig,
    loading: paymentConfigLoading,
    error: paymentConfigError,
    retry: retryPaymentConfig,
  } = useApiRecord(customer ? '/payments/config' : '')
  const [cancelling, setCancelling] = useState(false)
  const [paying, setPaying] = useState(false)
  const [actionError, setActionError] = useState('')
  const [paymentError, setPaymentError] = useState(location.state?.paymentError || '')
  const [cancelled, setCancelled] = useState(false)
  const paymentResult = new URLSearchParams(location.search).get('payment')
  if (!customer) return <Navigate to="/login" replace />

  async function payForOrder() {
    setPaying(true)
    setPaymentError('')
    try {
      const { data: currentPaymentConfig } = await apiRequest('/payments/config')
      if (!currentPaymentConfig.stripeCheckoutEnabled) {
        throw new Error('Stripe is not configured. Cancel this unpaid order and place a new order with cash on delivery.')
      }
      const { data } = await apiRequest(
        `/payments/orders/${encodeURIComponent(id)}/checkout-session`,
        { method: 'POST' },
      )
      if (data.alreadyPaid) {
        retry()
        return
      }
      const checkoutUrl = new URL(data.checkoutUrl)
      if (
        checkoutUrl.protocol !== 'https:' ||
        checkoutUrl.hostname !== 'checkout.stripe.com'
      ) {
        throw new Error('Stripe returned an invalid checkout URL.')
      }
      window.location.assign(checkoutUrl.href)
    } catch (requestError) {
      setPaymentError(requestError.message)
    } finally {
      setPaying(false)
    }
  }

  async function cancelOrder(reorderWithCashOnDelivery = false) {
    setCancelling(true)
    setActionError('')
    try {
      await apiRequest(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' })
      setCancelled(true)
      retry()
      if (reorderWithCashOnDelivery) {
        navigate('/checkout', { replace: true })
      }
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setCancelling(false)
    }
  }

  const canReorderWithCashOnDelivery =
    order?.status === 'PENDING' &&
    order.paymentStatus === 'PENDING' &&
    order.paymentMethod !== 'cash_on_delivery' &&
    !paymentConfigLoading &&
    !paymentConfigError &&
    !paymentConfig?.stripeCheckoutEnabled

  return (
    <CustomerLayout>
      <main className="store-page page-shell">
        {loading ? <p className="store-loading">Loading order…</p> : error ? (
          <div className="store-state store-error" role="alert">
            <p>We couldn’t load this order: {error}</p><button type="button" onClick={retry}>Try again</button>
          </div>
        ) : order ? (
          <>
            {order.paymentMethod === 'cash_on_delivery' && order.status !== 'CANCELLED' && (
              <section className="checkout-order-success" role="status" aria-live="polite">
                <h2>Order placed successfully!</h2>
                <p>Your order <strong>{order.orderNumber}</strong> has been received.</p>
                <p>Payment is due in cash when your order is delivered.</p>
                <Link to="/account/orders">View all orders</Link>
              </section>
            )}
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
                  {order.paymentStatus === 'CAPTURED'
                    ? order.paymentMethod === 'cash_on_delivery'
                      ? 'Cash payment was recorded by the store.'
                      : 'Payment was verified by Stripe.'
                    : order.status === 'CANCELLED'
                      ? 'This order was cancelled. No payment was taken.'
                    : order.paymentMethod === 'cash_on_delivery'
                      ? 'Cash on delivery selected. Payment is due when your order arrives.'
                      : 'Payment has not been taken for this order yet.'}
                </p>
                {paymentResult === 'success' && order.paymentStatus !== 'CAPTURED' && (
                  <p className="store-form-notice" role="status">
                    Stripe returned successfully. Refresh the order status while payment confirmation completes.
                    <button className="button button-outline" type="button" onClick={retry}>Refresh status</button>
                  </p>
                )}
                {paymentResult === 'cancelled' && order.paymentStatus !== 'CAPTURED' && (
                  <p className="store-form-notice" role="status">
                    Checkout was cancelled. No payment was taken; you can try again.
                  </p>
                )}
                {paymentError && paymentConfig?.stripeCheckoutEnabled && (
                  <p className="store-form-error" role="alert">{paymentError}</p>
                )}
                {order.status === 'PENDING' &&
                  order.paymentStatus === 'PENDING' &&
                  order.paymentMethod !== 'cash_on_delivery' && (
                    paymentConfigLoading ? (
                      <p className="store-loading">Checking online payment availability…</p>
                    ) : paymentConfigError ? (
                      <p className="store-form-error" role="alert">
                        Payment availability could not be checked: {paymentConfigError}{' '}
                        <button type="button" onClick={retryPaymentConfig}>Try again</button>
                      </p>
                    ) : paymentConfig?.stripeCheckoutEnabled ? (
                      <button
                        className="button button-green"
                        type="button"
                        onClick={payForOrder}
                        disabled={paying}
                      >
                        {paying ? 'Opening Stripe checkout…' : 'Pay securely with Stripe'}
                      </button>
                    ) : (
                      <p className="store-form-error" role="alert">
                        This unpaid order was created before cash on delivery was selected. Use the button below to return its items to your basket and continue to a new cash-on-delivery checkout.
                      </p>
                    )
                )}
                {cancelled && <p className="store-form-notice" role="status">This order has been cancelled.</p>}
                {actionError && <p className="store-form-error" role="alert">{actionError}</p>}
                {['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status) && order.paymentStatus !== 'CAPTURED' && (
                  <button
                    className="button button-outline"
                    type="button"
                    onClick={() => cancelOrder(canReorderWithCashOnDelivery)}
                    disabled={cancelling}
                  >
                    {cancelling
                      ? 'Cancelling…'
                      : canReorderWithCashOnDelivery
                        ? 'Cancel and reorder with cash on delivery'
                        : 'Cancel order'}
                  </button>
                )}
                <h3>Order status history</h3>
                {order.statusHistory.map((entry, index) => (
                  <p className="order-detail-item" key={`${entry.createdAt}-${index}`}>
                    <span>{entry.fromStatus ? `${entry.fromStatus} → ` : ''}{entry.toStatus}{entry.note ? ` — ${entry.note}` : ''}</span>
                    <time>{new Date(entry.createdAt).toLocaleString('en-GB')}</time>
                  </p>
                ))}
                {order.delivery && (
                  <section className="order-delivery-tracking">
                    <h3>Delivery partner tracking</h3>
                    <p><strong>Status:</strong> {order.delivery.status.replaceAll('_', ' ')}</p>
                    <p><strong>Partner:</strong> {order.delivery.partner.name}</p>
                    <p><strong>Assigned:</strong> {new Date(order.delivery.assignedAt).toLocaleString('en-GB')}</p>
                    {order.delivery.failureReason && <p><strong>Delivery update:</strong> {order.delivery.failureReason}</p>}
                    <ol>
                      {order.delivery.statusHistory.map((entry, index) => (
                        <li key={`${entry.createdAt}-${index}`}>
                          <span>{entry.fromStatus ? `${entry.fromStatus.replaceAll('_', ' ')} → ` : ''}{entry.toStatus.replaceAll('_', ' ')}{entry.reason ? ` — ${entry.reason}` : ''}</span>
                          <time>{new Date(entry.createdAt).toLocaleString('en-GB')}</time>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
              </section>
              <section className="customer-form">
                <h2>Delivery address</h2>
                {order.trackingNumber && <p><strong>Tracking number:</strong> {order.trackingNumber}</p>}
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
