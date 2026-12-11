import { useEffect, useState } from 'react'
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { apiRequest, apiUploadImage, resolveMediaUrl } from '../services/api.js'
import './AdminDeliveryPartners.css'

const emptyPartner = {
  name: '',
  email: '',
  phone: '',
  password: '',
  profileImageUrl: '',
  address: '',
  vehicleType: '',
  vehicleNumber: '',
  accountStatus: 'ACTIVE',
  availabilityStatus: 'AVAILABLE',
}

function messageOf(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

function AdminDeliveryPartners() {
  const [partners, setPartners] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [form, setForm] = useState(emptyPartner)

  async function loadPartners() {
    setLoading(true)
    setLoadError('')
    try {
      const { data } = await apiRequest('/admin/delivery-partners')
      setPartners(data)
    } catch (error) {
      setLoadError(messageOf(error))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/admin/delivery-partners', { signal: controller.signal })
      .then(({ data }) => setPartners(data))
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(messageOf(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  function startCreate() {
    setEditing(null)
    setForm(emptyPartner)
    setFormOpen(true)
    setSaveError('')
    setNotice('')
  }

  function startEdit(partner) {
    setEditing(partner)
    setForm({ ...emptyPartner, ...partner, password: '' })
    setFormOpen(true)
    setSaveError('')
    setNotice('')
  }

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function uploadProfileImage(file) {
    if (!file) return
    setUploading(true)
    setSaveError('')
    try {
      const profileImageUrl = await apiUploadImage(file)
      setField('profileImageUrl', profileImageUrl)
    } catch (error) {
      setSaveError(messageOf(error))
    } finally {
      setUploading(false)
    }
  }

  async function savePartner(event) {
    event.preventDefault()
    setSaving(true)
    setSaveError('')
    setNotice('')
    const body = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      profileImageUrl: form.profileImageUrl || null,
      address: form.address || null,
      vehicleType: form.vehicleType || null,
      vehicleNumber: form.vehicleNumber || null,
      accountStatus: form.accountStatus,
    }
    if (form.availabilityStatus !== 'BUSY') body.availabilityStatus = form.availabilityStatus
    if (form.password) body.password = form.password
    try {
      await apiRequest(
        editing
          ? `/admin/delivery-partners/${encodeURIComponent(editing.id)}`
          : '/admin/delivery-partners',
        { method: editing ? 'PUT' : 'POST', body },
      )
      setEditing(null)
      setFormOpen(false)
      setNotice(editing ? 'Delivery partner updated.' : 'Delivery partner created.')
      await loadPartners()
    } catch (error) {
      setSaveError(messageOf(error))
    } finally {
      setSaving(false)
    }
  }

  async function changeAccountStatus(partner) {
    const accountStatus = partner.accountStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setSaveError('')
    setNotice('')
    try {
      await apiRequest(`/admin/delivery-partners/${encodeURIComponent(partner.id)}`, {
        method: 'PUT',
        body: { accountStatus },
      })
      setNotice(`Delivery partner ${accountStatus.toLowerCase()}.`)
      await loadPartners()
    } catch (error) {
      setSaveError(messageOf(error))
    }
  }

  async function deletePartner(partner) {
    if (!window.confirm(`Delete delivery partner ${partner.name}? Their order history will be retained.`)) return
    setSaveError('')
    setNotice('')
    try {
      await apiRequest(`/admin/delivery-partners/${encodeURIComponent(partner.id)}`, {
        method: 'DELETE',
      })
      setNotice('Delivery partner deleted.')
      await loadPartners()
    } catch (error) {
      setSaveError(messageOf(error))
    }
  }

  const visiblePartners = partners.filter((partner) => {
    const query = search.trim().toLowerCase()
    if (!query) return true
    return [partner.name, partner.email, partner.phone, partner.vehicleNumber]
      .some((value) => value?.toLowerCase().includes(query))
  })

  return (
    <section className="admin-delivery-partners">
      <header className="admin-delivery-partners-heading">
        <div>
          <p className="admin-eyebrow">FULFILMENT TEAM</p>
          <h2>Delivery partners</h2>
          <p className="admin-muted">Manage partner accounts, vehicles, and availability.</p>
        </div>
        <button className="admin-primary-button" type="button" onClick={startCreate}>
          <Plus size={16} aria-hidden="true" /> Add delivery partner
        </button>
      </header>

      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {saveError && <p className="admin-form-error" role="alert">{saveError}</p>}

      <label className="admin-delivery-partners-search">
        <Search size={16} aria-hidden="true" />
        <input
          aria-label="Search delivery partners"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, email, phone or vehicle"
        />
      </label>

      <div className="admin-table-wrap">
        {loading ? <p className="admin-loading">Loading delivery partners…</p> : loadError ? (
          <p className="admin-form-error" role="alert">{loadError}</p>
        ) : visiblePartners.length ? (
          <table className="admin-table admin-delivery-partners-table">
            <thead>
              <tr><th>Partner</th><th>Phone</th><th>Vehicle</th><th>Account</th><th>Availability</th><th>Address</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {visiblePartners.map((partner) => (
                <tr key={partner.id}>
                  <td>
                    <div className="admin-delivery-partner-identity">
                      {partner.profileImageUrl ? (
                        <img src={resolveMediaUrl(partner.profileImageUrl)} alt="" />
                      ) : <span aria-hidden="true">{partner.name.slice(0, 1).toUpperCase()}</span>}
                      <div><strong>{partner.name}</strong><small>{partner.email}</small></div>
                    </div>
                  </td>
                  <td>{partner.phone}</td>
                  <td>{[partner.vehicleType, partner.vehicleNumber].filter(Boolean).join(' · ') || 'Not provided'}</td>
                  <td><span className={`admin-delivery-badge is-${partner.accountStatus.toLowerCase()}`}>{partner.accountStatus}</span></td>
                  <td><span className={`admin-delivery-badge is-${partner.availabilityStatus.toLowerCase()}`}>{partner.availabilityStatus}</span></td>
                  <td>{partner.address || 'Not provided'}</td>
                  <td>
                    <div className="admin-delivery-partner-actions">
                      <button className="admin-text-button" type="button" onClick={() => startEdit(partner)} aria-label={`Edit ${partner.name}`}>
                        <Pencil size={15} /> Edit
                      </button>
                      <button className="admin-text-button" type="button" onClick={() => changeAccountStatus(partner)}>
                        {partner.accountStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button className="admin-text-button is-danger" type="button" onClick={() => deletePartner(partner)} aria-label={`Delete ${partner.name}`}>
                        <Trash2 size={15} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="admin-empty"><h3>No delivery partners found</h3><p>Add a partner account to assign eligible orders.</p></div>
        )}
      </div>

      {formOpen ? (
        <div className="admin-delivery-partner-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setFormOpen(false)}>
          <form className="admin-delivery-partner-editor" onSubmit={savePartner}>
            <header>
              <div><p className="admin-eyebrow">PARTNER ACCOUNT</p><h2>{editing ? 'Edit delivery partner' : 'Add delivery partner'}</h2></div>
              <button className="admin-icon-button" type="button" onClick={() => setFormOpen(false)} aria-label="Close partner form"><X size={19} /></button>
            </header>
            <div className="admin-delivery-partner-form-grid">
              <label>Partner name<input value={form.name} onChange={(event) => setField('name', event.target.value)} required maxLength={150} /></label>
              <label>Email<input type="email" value={form.email} onChange={(event) => setField('email', event.target.value)} required maxLength={191} /></label>
              <label>Phone<input type="tel" value={form.phone} onChange={(event) => setField('phone', event.target.value)} required maxLength={32} /></label>
              <label>{editing ? 'New password (optional)' : 'Password'}
                <input type="password" value={form.password} onChange={(event) => setField('password', event.target.value)} required={!editing} minLength={8} maxLength={200} autoComplete="new-password" />
              </label>
              <label>Vehicle type<input value={form.vehicleType || ''} onChange={(event) => setField('vehicleType', event.target.value)} maxLength={80} /></label>
              <label>Vehicle number<input value={form.vehicleNumber || ''} onChange={(event) => setField('vehicleNumber', event.target.value)} maxLength={50} /></label>
              <label>Account status
                <select value={form.accountStatus} onChange={(event) => setField('accountStatus', event.target.value)}>
                  <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
                </select>
              </label>
              <label>Availability
                <select value={form.availabilityStatus} onChange={(event) => setField('availabilityStatus', event.target.value)}>
                  <option value="AVAILABLE">Available</option><option value="OFFLINE">Offline</option>
                  {form.availabilityStatus === 'BUSY' && <option value="BUSY">Busy (assigned order)</option>}
                </select>
              </label>
              <label className="is-full">Address<textarea rows={3} value={form.address || ''} onChange={(event) => setField('address', event.target.value)} maxLength={2000} /></label>
              <div className="admin-delivery-profile-image is-full">
                <label htmlFor="delivery-partner-profile-image">Profile image</label>
                <input
                  id="delivery-partner-profile-image"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  disabled={uploading || saving}
                  onChange={(event) => {
                    uploadProfileImage(event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
                {uploading && <small role="status">Uploading image…</small>}
                {form.profileImageUrl && (
                  <div>
                    <img src={resolveMediaUrl(form.profileImageUrl)} alt="Profile preview" />
                    <button className="admin-text-button" type="button" onClick={() => setField('profileImageUrl', '')}>Remove image</button>
                  </div>
                )}
              </div>
            </div>
            {saveError && <p className="admin-form-error" role="alert">{saveError}</p>}
            <footer>
              <button className="admin-secondary-button" type="button" onClick={() => setFormOpen(false)}>Cancel</button>
              <button className="admin-primary-button" type="submit" disabled={saving || uploading}>{saving ? 'Saving…' : 'Save partner'}</button>
            </footer>
          </form>
        </div>
      ) : null}
    </section>
  )
}

export default AdminDeliveryPartners
