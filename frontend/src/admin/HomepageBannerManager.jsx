import { useEffect, useState } from 'react'
import { Image, Pencil, Plus, Trash2 } from 'lucide-react'
import { apiRequest, apiUploadImage, resolveMediaUrl } from '../services/api.js'

const EMPTY_BANNER = {
  name: '',
  imageUrl: '',
  mobileImageUrl: '',
  altText: '',
  linkUrl: '',
  enabled: true,
  sortOrder: 0,
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

function getPreviewUrl(url) {
  try {
    return resolveMediaUrl(url)
  } catch {
    return ''
  }
}

function getUploadedImageFilename(url) {
  try {
    const pathname = new URL(url, window.location.origin).pathname
    const match =
      /^\/api\/uploads\/catalog\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/i.exec(
        pathname,
      )
    return match?.[1] || null
  } catch {
    return null
  }
}

async function cleanupUploadedImages(urls) {
  const failures = []
  for (const url of new Set(urls)) {
    const filename = getUploadedImageFilename(url)
    if (!filename) continue
    try {
      await apiRequest(`/admin/images/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      })
    } catch (error) {
      failures.push(`${filename}: ${getErrorMessage(error)}`)
    }
  }
  if (failures.length) {
    throw new Error(failures.join('; '))
  }
}

function BannerEditor({ initialValue, saving, onCancel, onSave }) {
  const [form, setForm] = useState(initialValue)
  const [error, setError] = useState('')
  const [uploadingField, setUploadingField] = useState('')
  const previewUrl = getPreviewUrl(form.imageUrl)

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function uploadImage(field, event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploadingField(field)
    setError('')
    try {
      update(field, await apiUploadImage(file))
    } catch (uploadError) {
      setError(getErrorMessage(uploadError))
    } finally {
      setUploadingField('')
    }
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      await onSave({
        ...form,
        sortOrder: Number(form.sortOrder),
        mobileImageUrl: form.mobileImageUrl || '',
        altText: form.altText || '',
        linkUrl: form.linkUrl || '',
      })
    } catch (saveError) {
      setError(getErrorMessage(saveError))
    }
  }

  return (
    <form className="admin-editor" onSubmit={submit}>
      <div className="admin-editor-heading">
        <div>
          <p className="admin-eyebrow">HOMEPAGE MANAGEMENT</p>
          <h2>{initialValue.id ? 'Edit homepage banner' : 'Add homepage banner'}</h2>
        </div>
        <button className="admin-secondary-button" type="button" onClick={onCancel}>
          Back to banners
        </button>
      </div>

      <div className="admin-form-grid">
        <label>
          Banner name
          <input
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            maxLength={150}
            required
          />
        </label>
        <label>
          Alternative text
          <input
            value={form.altText}
            onChange={(event) => update('altText', event.target.value)}
            maxLength={255}
            placeholder="Describe the banner for screen readers"
          />
        </label>
        <label className="admin-full-width">
          Desktop banner image URL
          <input
            value={form.imageUrl}
            onChange={(event) => update('imageUrl', event.target.value)}
            placeholder="Upload an image or enter an image URL"
            maxLength={2048}
            required
          />
          <span>Upload JPG, PNG, or WEBP (max 5 MB).</span>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(event) => uploadImage('imageUrl', event)}
            disabled={Boolean(uploadingField)}
          />
        </label>
        <label className="admin-full-width">
          Mobile banner image URL (optional)
          <input
            value={form.mobileImageUrl}
            onChange={(event) => update('mobileImageUrl', event.target.value)}
            placeholder="Upload a mobile version or leave blank"
            maxLength={2048}
          />
          <span>Upload JPG, PNG, or WEBP (max 5 MB).</span>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(event) => uploadImage('mobileImageUrl', event)}
            disabled={Boolean(uploadingField)}
          />
        </label>
        <label>
          Click-through URL (optional)
          <input
            value={form.linkUrl}
            onChange={(event) => update('linkUrl', event.target.value)}
            maxLength={2048}
            placeholder="/products or https://..."
          />
        </label>
        <label>
          Display order (lower number appears first)
          <input
            type="number"
            min="0"
            max="100000"
            value={form.sortOrder}
            onChange={(event) => update('sortOrder', event.target.value)}
            required
          />
        </label>
      </div>

      {previewUrl && (
        <div className="homepage-banner-preview">
          <p className="admin-eyebrow">BANNER PREVIEW</p>
          <img src={previewUrl} alt={form.altText || form.name} />
        </div>
      )}

      <label className="admin-check">
        <input
          type="checkbox"
          checked={form.enabled}
          onChange={(event) => update('enabled', event.target.checked)}
        />
        <span>Show this banner in the homepage slider</span>
      </label>

      {uploadingField && <p className="admin-muted" role="status">Uploading image…</p>}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-form-actions">
        <button className="admin-secondary-button" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          className="admin-primary-button"
          type="submit"
          disabled={saving || Boolean(uploadingField)}
        >
          {saving ? 'Saving…' : 'Save banner'}
        </button>
      </div>
    </form>
  )
}

function HomepageBannerManager() {
  const [banners, setBanners] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true
    apiRequest('/admin/homepage-banners')
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error('The homepage banners response is invalid.')
        }
        if (active) {
          setBanners(data)
          setError('')
        }
      })
      .catch((loadError) => {
        if (active) setError(getErrorMessage(loadError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  async function saveBanner(body) {
    setSaving(true)
    setError('')
    setNotice('')
    const previousImages = editing
      ? [editing.imageUrl, editing.mobileImageUrl].filter(Boolean)
      : []
    try {
      await apiRequest(
        editing?.id
          ? `/admin/homepage-banners/${editing.id}`
          : '/admin/homepage-banners',
        {
          method: editing?.id ? 'PUT' : 'POST',
          body,
        },
      )
      setEditing(null)
      setRefreshKey((key) => key + 1)
      setNotice('Homepage banner saved.')

      const currentImages = new Set([body.imageUrl, body.mobileImageUrl].filter(Boolean))
      try {
        await cleanupUploadedImages(previousImages.filter((url) => !currentImages.has(url)))
      } catch (cleanupError) {
        setError(`Banner saved, but old image cleanup failed: ${getErrorMessage(cleanupError)}`)
      }
    } finally {
      setSaving(false)
    }
  }

  async function deleteBanner(banner) {
    if (!window.confirm(`Delete the “${banner.name}” homepage banner?`)) return
    setError('')
    setNotice('')
    try {
      await apiRequest(`/admin/homepage-banners/${banner.id}`, { method: 'DELETE' })
      setRefreshKey((key) => key + 1)
      setNotice('Homepage banner deleted.')
      try {
        await cleanupUploadedImages([banner.imageUrl, banner.mobileImageUrl].filter(Boolean))
      } catch (cleanupError) {
        setError(`Banner deleted, but old image cleanup failed: ${getErrorMessage(cleanupError)}`)
      }
    } catch (deleteError) {
      setError(getErrorMessage(deleteError))
    }
  }

  if (editing) {
    return (
      <BannerEditor
        key={editing.id || 'new-homepage-banner'}
        initialValue={editing}
        saving={saving}
        onCancel={() => setEditing(null)}
        onSave={saveBanner}
      />
    )
  }

  return (
    <>
      <div className="admin-list-heading">
        <div>
          <p className="admin-eyebrow">HOMEPAGE MANAGEMENT</p>
          <h2>Home Page Banners</h2>
          <p className="admin-muted">
            Upload and order the images shown in the homepage slider. This is separate from festival campaigns.
          </p>
        </div>
        <button
          className="admin-primary-button"
          type="button"
          onClick={() => setEditing({ ...EMPTY_BANNER })}
        >
          <Plus size={17} aria-hidden="true" /> Add banner
        </button>
      </div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-table-wrap">
        {loading ? (
          <p className="admin-loading">Loading homepage banners…</p>
        ) : banners.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Banner</th>
                <th>Display order</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {banners.map((banner) => (
                <tr key={banner.id}>
                  <td className="homepage-banner-cell">
                    <img
                      className="homepage-banner-thumbnail"
                      src={resolveMediaUrl(banner.imageUrl)}
                      alt=""
                    />
                    <span>
                      <strong>{banner.name}</strong>
                      <small className="admin-cell-subtitle">
                        {banner.mobileImageUrl ? 'Mobile image added' : 'Desktop image only'}
                      </small>
                    </span>
                  </td>
                  <td>{banner.sortOrder}</td>
                  <td>
                    <span className={`admin-status ${banner.enabled ? 'status-active' : 'status-archived'}`}>
                      {banner.enabled ? 'VISIBLE' : 'HIDDEN'}
                    </span>
                  </td>
                  <td className="admin-row-actions">
                    <button
                      className="admin-text-button"
                      type="button"
                      onClick={() => setEditing({
                        ...banner,
                        mobileImageUrl: banner.mobileImageUrl || '',
                        altText: banner.altText || '',
                        linkUrl: banner.linkUrl || '',
                      })}
                    >
                      <Pencil size={15} aria-hidden="true" /> Edit
                    </button>
                    <button
                      className="admin-text-button admin-danger"
                      type="button"
                      onClick={() => deleteBanner(banner)}
                      aria-label={`Delete ${banner.name}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="admin-empty">
            <Image size={24} aria-hidden="true" />
            <h3>No homepage banners yet</h3>
            <p>Add a banner here to show it in the homepage slider.</p>
          </div>
        )}
      </div>
    </>
  )
}

export default HomepageBannerManager
