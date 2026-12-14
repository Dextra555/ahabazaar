import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { apiRequest } from '../services/api.js'
import './AdminVendors.css'

function messageOf(error) {
  return error instanceof Error ? error.message : 'Vendor information could not be loaded.'
}

function vendorName(vendor) {
  return [vendor.user?.firstName, vendor.user?.lastName].filter(Boolean).join(' ') || vendor.businessName
}

function formatDate(value) {
  return value ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(value)) : '—'
}

export default function AdminVendors() {
  const [vendors, setVendors] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [loadError, setLoadError] = useState({ key: '', message: '' })
  const [notice, setNotice] = useState('')
  const [selectedVendor, setSelectedVendor] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [busyVendorId, setBusyVendorId] = useState('')

  const params = new URLSearchParams({ page: String(page), limit: '20' })
  if (search) params.set('search', search)
  if (status) params.set('status', status)
  const query = params.toString()
  const requestKey = `${query}&refresh=${refreshKey}`
  const loading = loadedKey !== requestKey
  const error = loadError.key === requestKey ? loadError.message : ''

  useEffect(() => {
    const controller = new AbortController()
    apiRequest(`/admin/vendors?${query}`, { signal: controller.signal })
      .then(({ data, pagination: pageInfo }) => {
        setVendors(data)
        setPagination(pageInfo)
        setLoadedKey(requestKey)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setLoadError({ key: requestKey, message: messageOf(requestError) })
          setLoadedKey(requestKey)
        }
      })
    return () => controller.abort()
  }, [query, requestKey])

  async function openVendor(vendorId) {
    setSelectedVendor(null)
    setDetailLoading(true)
    setDetailError('')
    try {
      const { data } = await apiRequest(`/admin/vendors/${encodeURIComponent(vendorId)}`)
      setSelectedVendor(data)
    } catch (requestError) {
      setDetailError(messageOf(requestError))
    } finally {
      setDetailLoading(false)
    }
  }

  async function updateStatus(nextStatus) {
    if (!selectedVendor) return
    let rejectionReason
    let suspendedReason
    if (nextStatus === 'REJECTED') {
      rejectionReason = window.prompt('Enter a rejection reason:')
      if (rejectionReason === null) return
      rejectionReason = rejectionReason.trim()
      if (!rejectionReason) {
        setDetailError('A rejection reason is required.')
        return
      }
    }
    if (nextStatus === 'SUSPENDED') {
      suspendedReason = window.prompt('Enter a suspension reason:')
      if (suspendedReason === null) return
      suspendedReason = suspendedReason.trim()
      if (!suspendedReason) {
        setDetailError('A suspension reason is required.')
        return
      }
    }

    setBusyVendorId(selectedVendor.id)
    setNotice('')
    setDetailError('')
    try {
      const { data } = await apiRequest(
        `/admin/vendors/${encodeURIComponent(selectedVendor.id)}/status`,
        {
          method: 'PATCH',
          body: {
            status: nextStatus,
            ...(rejectionReason ? { rejectionReason } : {}),
            ...(suspendedReason ? { suspendedReason } : {}),
          },
        },
      )
      setSelectedVendor(data)
      setVendors((current) =>
        current.map((entry) => (entry.id === data.id ? data : entry)),
      )
      setNotice(`${data.businessName} status changed to ${data.status}.`)
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      setDetailError(messageOf(requestError))
    } finally {
      setBusyVendorId('')
    }
  }

  function applyFilters(event) {
    event.preventDefault()
    setPage(1)
    setSearch(searchText.trim())
  }

  return (
    <section className="admin-vendors">
      <header className="admin-vendors-heading">
        <div>
          <p className="admin-eyebrow">MARKETPLACE ACCOUNTS</p>
          <h2>Vendors</h2>
          <p className="admin-muted">Review vendor applications and control approval or suspension status.</p>
        </div>
      </header>

      <form className="admin-vendors-filters" onSubmit={applyFilters}>
        <label className="admin-vendors-search">
          Search vendors
          <span>
            <Search size={16} aria-hidden="true" />
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Business, name or email"
              maxLength={120}
            />
          </span>
        </label>
        <label>
          Vendor status
          <select
            value={status}
            onChange={(event) => {
              setPage(1)
              setStatus(event.target.value)
            }}
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </label>
        <button className="admin-primary-button" type="submit">Search</button>
      </form>

      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <div className="admin-table-wrap">
        {loading ? (
          <p className="admin-loading" role="status">Loading vendors…</p>
        ) : error ? null : vendors.length ? (
          <table className="admin-table admin-vendors-table">
            <thead>
              <tr><th>Vendor</th><th>Business</th><th>Phone</th><th>Registered</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {vendors.map((vendor) => (
                <tr key={vendor.id}>
                  <td><strong>{vendorName(vendor)}</strong><small>{vendor.user?.email}</small></td>
                  <td>{vendor.businessName}</td>
                  <td>{vendor.user?.phone || '—'}</td>
                  <td>{formatDate(vendor.createdAt)}</td>
                  <td><span className={`admin-status vendor-status-${vendor.status.toLowerCase()}`}>{vendor.status}</span></td>
                  <td><button className="admin-text-button" type="button" onClick={() => openVendor(vendor.id)}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="admin-empty"><h3>No vendors found</h3><p>Try changing the search or status filter.</p></div>
        )}
      </div>
      {pagination && pagination.totalPages > 1 && (
        <div className="admin-pagination">
          <button className="admin-secondary-button" type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <span>Page {page} of {pagination.totalPages} · {pagination.total} vendors</span>
          <button className="admin-secondary-button" type="button" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
        </div>
      )}

      {(selectedVendor || detailLoading || detailError) && (
        <aside className="admin-vendor-detail" aria-label="Vendor details">
          <button className="admin-vendor-detail-close" type="button" onClick={() => setSelectedVendor(null)} aria-label="Close vendor details"><X size={18} /></button>
          {detailLoading ? <p className="admin-loading">Loading vendor…</p> : detailError ? <p className="admin-form-error" role="alert">{detailError}</p> : selectedVendor && (
            <>
              <p className="admin-eyebrow">VENDOR DETAIL</p>
              <h3>{selectedVendor.businessName}</h3>
              <dl>
                <div><dt>Owner</dt><dd>{vendorName(selectedVendor)}</dd></div>
                <div><dt>Email</dt><dd>{selectedVendor.user?.email}</dd></div>
                <div><dt>Phone</dt><dd>{selectedVendor.user?.phone || '—'}</dd></div>
                <div><dt>Status</dt><dd>{selectedVendor.status}</dd></div>
                <div><dt>Website</dt><dd>{selectedVendor.website || '—'}</dd></div>
                <div><dt>Address</dt><dd>{[selectedVendor.addressLine1, selectedVendor.addressLine2, selectedVendor.city, selectedVendor.region, selectedVendor.postalCode, selectedVendor.countryCode].filter(Boolean).join(', ') || '—'}</dd></div>
              </dl>
              {selectedVendor.description && <p className="admin-vendor-description">{selectedVendor.description}</p>}
              {selectedVendor.rejectionReason && <p className="admin-form-error">Rejected: {selectedVendor.rejectionReason}</p>}
              {selectedVendor.suspendedReason && <p className="admin-form-error">Suspended: {selectedVendor.suspendedReason}</p>}
              <div className="admin-vendor-actions">
                {selectedVendor.status !== 'APPROVED' && (
                  <button className="admin-primary-button" type="button" disabled={busyVendorId === selectedVendor.id} onClick={() => updateStatus('APPROVED')}>Approve</button>
                )}
                {selectedVendor.status !== 'REJECTED' && (
                  <button className="admin-secondary-button" type="button" disabled={busyVendorId === selectedVendor.id} onClick={() => updateStatus('REJECTED')}>Reject</button>
                )}
                {selectedVendor.status !== 'SUSPENDED' && (
                  <button className="admin-secondary-button admin-danger" type="button" disabled={busyVendorId === selectedVendor.id} onClick={() => updateStatus('SUSPENDED')}>Suspend</button>
                )}
              </div>
            </>
          )}
        </aside>
      )}
    </section>
  )
}
