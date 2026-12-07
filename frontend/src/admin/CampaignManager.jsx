import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Eye, Plus, Trash2, X } from 'lucide-react'
import { apiRequest, apiUploadImage } from '../services/api.js'
import { dateTimeInZoneToIso, formatDateTimeForZone } from '../utils/timeZoneDate.js'

const DEFAULT_TIME_ZONE = 'Europe/London'

function newCampaign() {
  const timeZone = DEFAULT_TIME_ZONE
  const startsAt = new Date()
  startsAt.setMinutes(0, 0, 0)
  const endsAt = new Date(startsAt)
  endsAt.setDate(endsAt.getDate() + 7)
  return {
    name: '',
    slug: '',
    themeKey: 'custom',
    festivalCategory: 'General',
    region: 'International',
    timeZone,
    startsAt: formatDateTimeForZone(startsAt, timeZone),
    endsAt: formatDateTimeForZone(endsAt, timeZone),
    enabled: false,
    sortOrder: 0,
    primaryColor: '#17352b',
    accentColor: '#b59a62',
    backgroundColor: '#f7f5ef',
    heroTitle: '',
    heroSubtitle: '',
    heroImageUrl: '',
    heroMobileImageUrl: '',
    heroCtaLabel: 'Shop the edit',
    offerLabel: '',
    discountCode: '',
    discountPercent: '',
    collectionCategorySlug: '',
    popupEnabled: true,
    popupTitle: '',
    popupDescription: '',
    popupImageUrl: '',
    popupCtaLabel: 'Shop Now',
    promotionalImageUrl: '',
    animationEnabled: true,
    productIds: [],
    selectedProducts: [],
  }
}

function campaignForm(campaign) {
  const timeZone = campaign.timeZone || DEFAULT_TIME_ZONE
  return {
    ...campaign,
    festivalCategory: campaign.festivalCategory || 'General',
    region: campaign.region || 'International',
    timeZone,
    startsAt: formatDateTimeForZone(campaign.startsAt, timeZone),
    endsAt: formatDateTimeForZone(campaign.endsAt, timeZone),
    heroMobileImageUrl: campaign.heroMobileImageUrl || '',
    discountCode: campaign.discountCode || '',
    discountPercent: campaign.discountPercent ?? '',
    popupEnabled: campaign.popupEnabled ?? true,
    popupTitle: campaign.popupTitle || '',
    popupDescription: campaign.popupDescription || '',
    popupImageUrl: campaign.popupImageUrl || '',
    popupCtaLabel: campaign.popupCtaLabel || 'Shop Now',
    promotionalImageUrl: campaign.promotionalImageUrl || '',
    productIds: campaign.productIds || campaign.selectedProducts?.map((product) => product.id) || [],
    selectedProducts: campaign.selectedProducts || [],
  }
}

function errorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

function displayCampaignDate(value, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timeZone || DEFAULT_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function CampaignImageField({
  field,
  label,
  form,
  update,
  onUpload,
  uploadingField,
  uploadError,
}) {
  return (
    <label className="admin-full-width campaign-image-field">
      {label} image URL
      <input
        value={form[field] || ''}
        onChange={(event) => update(field, event.target.value)}
        placeholder="https://... or /images/..."
      />
      <span>Or upload a JPG, PNG, or WEBP image (up to 5 MB).</span>
      <input
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={(event) => onUpload(field, event)}
        disabled={Boolean(uploadingField)}
      />
      {uploadingField === field && <span role="status">Uploading image…</span>}
      {uploadError && <span className="admin-form-error" role="alert">{uploadError}</span>}
    </label>
  )
}

function CampaignEditor({ initialValue, saving, onCancel, onSave }) {
  const [form, setForm] = useState(initialValue)
  const [error, setError] = useState('')
  const [uploadingField, setUploadingField] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [productSearch, setProductSearch] = useState('')
  const [productOptions, setProductOptions] = useState(initialValue.selectedProducts || [])
  const [productLoading, setProductLoading] = useState(true)
  const [productError, setProductError] = useState('')

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ limit: '100' })
      if (productSearch.trim()) params.set('search', productSearch.trim())
      setProductLoading(true)
      apiRequest(`/products?${params.toString()}`)
        .then(({ data }) => {
          if (!Array.isArray(data)) throw new Error('The product search returned an invalid response.')
          if (!active) return
          setProductOptions((current) => {
            const products = new Map(current.map((product) => [product.id, product]))
            data.forEach((product) => products.set(product.id, product))
            return Array.from(products.values()).slice(0, 200)
          })
          setProductError('')
        })
        .catch((loadError) => {
          if (active) setProductError(errorMessage(loadError))
        })
        .finally(() => {
          if (active) setProductLoading(false)
        })
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [productSearch])

  async function uploadImage(field, event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadingField(field)
    setUploadError('')
    try {
      update(field, await apiUploadImage(file))
    } catch (uploadFailure) {
      setUploadError(errorMessage(uploadFailure))
    } finally {
      setUploadingField('')
    }
  }

  function toggleProduct(product) {
    setForm((current) => {
      const selected = current.productIds.includes(product.id)
      return {
        ...current,
        productIds: selected
          ? current.productIds.filter((id) => id !== product.id)
          : [...current.productIds, product.id],
        selectedProducts: selected
          ? current.selectedProducts.filter((entry) => entry.id !== product.id)
          : [...current.selectedProducts, product],
      }
    })
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      const payload = {
        ...form,
        startsAt: dateTimeInZoneToIso(form.startsAt, form.timeZone),
        endsAt: dateTimeInZoneToIso(form.endsAt, form.timeZone),
        sortOrder: Number(form.sortOrder),
      }
      delete payload.selectedProducts
      await onSave(payload)
    } catch (saveError) {
      setError(errorMessage(saveError))
    }
  }

  const selectedProductIds = new Set(form.productIds)

  return (
    <>
      <form className="admin-editor campaign-editor" onSubmit={submit}>
        <div className="admin-editor-heading">
          <div>
            <p className="admin-eyebrow">FESTIVAL MANAGEMENT</p>
            <h2>{initialValue.id ? 'Edit festival campaign' : 'Create festival campaign'}</h2>
          </div>
          <button className="admin-secondary-button" type="button" onClick={onCancel}>
            <ArrowLeft size={16} /> Back to campaigns
          </button>
        </div>

        <div className="admin-form-grid">
          <label>
            Festival or campaign name
            <input value={form.name} onChange={(event) => update('name', event.target.value)} required maxLength={150} />
          </label>
          <label>
            URL slug
            <input value={form.slug} onChange={(event) => update('slug', event.target.value)} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={191} />
          </label>
          <label>
            Campaign theme key
            <input value={form.themeKey} onChange={(event) => update('themeKey', event.target.value)} required maxLength={50} placeholder="Any festival or seasonal theme" />
          </label>
          <label>
            Festival category
            <input value={form.festivalCategory} onChange={(event) => update('festivalCategory', event.target.value)} required maxLength={100} placeholder="Pooja, harvest, regional new year…" />
          </label>
          <label>
            Region or market
            <input value={form.region} onChange={(event) => update('region', event.target.value)} required maxLength={100} placeholder="Tamil Nadu, South India, International…" />
          </label>
          <label>
            IANA time zone
            <input value={form.timeZone} onChange={(event) => update('timeZone', event.target.value)} required maxLength={100} list="campaign-time-zones" placeholder="Asia/Kolkata" />
            <datalist id="campaign-time-zones">
              <option value="Asia/Kolkata" />
              <option value="Europe/London" />
              <option value="Asia/Dubai" />
              <option value="America/New_York" />
              <option value="UTC" />
            </datalist>
          </label>
          <label>
            Starts at ({form.timeZone})
            <input type="datetime-local" value={form.startsAt} onChange={(event) => update('startsAt', event.target.value)} required />
          </label>
          <label>
            Ends at ({form.timeZone})
            <input type="datetime-local" value={form.endsAt} onChange={(event) => update('endsAt', event.target.value)} required />
          </label>
          <label>
            Display priority (lower wins)
            <input type="number" min="0" max="100000" value={form.sortOrder} onChange={(event) => update('sortOrder', event.target.value)} required />
          </label>
          <label>
            Hero title
            <input value={form.heroTitle} onChange={(event) => update('heroTitle', event.target.value)} required maxLength={255} />
          </label>
          <label>
            Hero button label
            <input value={form.heroCtaLabel} onChange={(event) => update('heroCtaLabel', event.target.value)} required maxLength={80} />
          </label>
          <label className="admin-full-width">
            Hero description
            <textarea value={form.heroSubtitle || ''} onChange={(event) => update('heroSubtitle', event.target.value)} rows={3} maxLength={10000} />
          </label>
          {[
            ['heroImageUrl', 'Desktop hero'],
            ['heroMobileImageUrl', 'Mobile hero'],
            ['popupImageUrl', 'Popup'],
            ['promotionalImageUrl', 'Promotional'],
          ].map(([field, label]) => (
            <CampaignImageField
              key={field}
              field={field}
              label={label}
              form={form}
              update={update}
              onUpload={uploadImage}
              uploadingField={uploadingField}
              uploadError={uploadError}
            />
          ))}
          <label>
            Promotional offer
            <input value={form.offerLabel || ''} onChange={(event) => update('offerLabel', event.target.value)} maxLength={120} placeholder="Festival offers" />
          </label>
          <label>
            Discount percent
            <input type="number" min="0.01" max="100" step="0.01" value={form.discountPercent} onChange={(event) => update('discountPercent', event.target.value)} placeholder="Optional" />
          </label>
          <label>
            Coupon code
            <input value={form.discountCode || ''} onChange={(event) => update('discountCode', event.target.value)} maxLength={100} placeholder="Optional code to display" />
          </label>
          <label>
            Collection category slug
            <input value={form.collectionCategorySlug || ''} onChange={(event) => update('collectionCategorySlug', event.target.value)} maxLength={191} placeholder="Optional existing category slug" />
          </label>
        </div>

        <fieldset className="admin-fieldset campaign-products-fieldset">
          <legend>Festival product collection</legend>
          <label>
            Search active products
            <input
              type="search"
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
              placeholder="Search by product, brand, or description"
              maxLength={120}
            />
          </label>
          <p className="admin-muted">
            {form.productIds.length} of 100 products selected. Selected products appear in the active festival collection.
          </p>
          {productError && <p className="admin-form-error" role="alert">{productError}</p>}
          <div className="campaign-product-options" aria-busy={productLoading}>
            {productOptions.map((product) => (
              <label className="campaign-product-option" key={product.id}>
                <input
                  type="checkbox"
                  checked={selectedProductIds.has(product.id)}
                  disabled={!selectedProductIds.has(product.id) && form.productIds.length >= 100}
                  onChange={() => toggleProduct(product)}
                />
                <span>
                  <strong>{product.name}</strong>
                  <small>{product.brand || 'Aha Bazaar'} · {product.id}</small>
                </span>
              </label>
            ))}
            {!productLoading && productOptions.length === 0 && (
              <p className="admin-muted">No active catalog products match this search.</p>
            )}
          </div>
          {form.productIds.length > 0 && (
            <ul className="campaign-selected-products" aria-label="Selected campaign products">
              {form.productIds.map((id) => {
                const product = form.selectedProducts.find((entry) => entry.id === id)
                return <li key={id}>{product?.name || id}</li>
              })}
            </ul>
          )}
        </fieldset>

        <fieldset className="admin-fieldset">
          <legend>Festival popup</legend>
          <label className="admin-check">
            <input type="checkbox" checked={form.popupEnabled} onChange={(event) => update('popupEnabled', event.target.checked)} />
            <span>Show this popup once per visitor session while the campaign is active</span>
          </label>
          <div className="admin-form-grid">
            <label>
              Popup title
              <input value={form.popupTitle || ''} onChange={(event) => update('popupTitle', event.target.value)} maxLength={150} placeholder={form.name || 'Festival name'} />
            </label>
            <label>
              Popup button label
              <input value={form.popupCtaLabel} onChange={(event) => update('popupCtaLabel', event.target.value)} required maxLength={80} />
            </label>
            <label className="admin-full-width">
              Popup description and offer
              <textarea value={form.popupDescription || ''} onChange={(event) => update('popupDescription', event.target.value)} rows={3} maxLength={10000} />
            </label>
          </div>
        </fieldset>

        <fieldset className="admin-fieldset">
          <legend>Campaign colors</legend>
          <div className="admin-form-grid">
            {[
              ['primaryColor', 'Primary color'],
              ['accentColor', 'Accent color'],
              ['backgroundColor', 'Background color'],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <input type="color" value={form[key]} onChange={(event) => update(key, event.target.value)} />
              </label>
            ))}
          </div>
        </fieldset>

        <section
          className="campaign-live-preview"
          aria-label="Homepage campaign preview"
          style={{
            '--campaign-primary': form.primaryColor,
            '--campaign-accent': form.accentColor,
            '--campaign-background': form.backgroundColor,
          }}
        >
          <p className="admin-eyebrow">HOMEPAGE HERO PREVIEW</p>
          <div className="campaign-preview-hero">
            <div>
              <small>{form.name || 'Campaign name'} · {form.region} · {form.timeZone}</small>
              <h3>{form.heroTitle || 'Your campaign headline'}</h3>
              <p>{form.heroSubtitle || 'Campaign description appears here.'}</p>
              <span>{form.heroCtaLabel || 'Shop the edit'}{form.offerLabel ? ` · ${form.offerLabel}` : ''}</span>
            </div>
            {form.heroImageUrl && <img src={form.heroImageUrl} alt="Campaign hero preview" />}
          </div>
        </section>

        <div className="campaign-options">
          <label className="admin-check">
            <input type="checkbox" checked={form.enabled} onChange={(event) => update('enabled', event.target.checked)} />
            <span>Enable on the scheduled dates</span>
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.animationEnabled} onChange={(event) => update('animationEnabled', event.target.checked)} />
            <span>Enable subtle campaign animations</span>
          </label>
        </div>

        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-form-actions">
          <button className="admin-secondary-button" type="button" onClick={() => setPreviewOpen(true)}>
            <Eye size={16} /> Preview without publishing
          </button>
          <button className="admin-secondary-button" type="button" onClick={onCancel}>Cancel</button>
          <button className="admin-primary-button" type="submit" disabled={saving || Boolean(uploadingField)}>
            {saving ? 'Saving…' : 'Save campaign'}
          </button>
        </div>
      </form>

      {previewOpen && (
        <div
          className="campaign-preview-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOpen(false)
          }}
        >
          <section
            className="campaign-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-preview-title"
            style={{
              '--campaign-primary': form.primaryColor,
              '--campaign-accent': form.accentColor,
              '--campaign-background': form.backgroundColor,
            }}
          >
            <div className="campaign-preview-dialog-heading">
              <div>
                <p className="admin-eyebrow">UNPUBLISHED PREVIEW</p>
                <h2 id="campaign-preview-title">{form.name || 'Festival campaign preview'}</h2>
              </div>
              <button type="button" className="admin-secondary-button" onClick={() => setPreviewOpen(false)} aria-label="Close preview">
                <X size={17} />
              </button>
            </div>
            <div className="campaign-preview-home">
              {form.heroImageUrl && <img src={form.heroImageUrl} alt="" />}
              <div>
                <p>{form.region} · {form.festivalCategory}</p>
                <h3>{form.heroTitle || 'Campaign headline'}</h3>
                <span>{form.heroSubtitle || 'Your festival homepage message.'}</span>
              </div>
            </div>
            {form.popupEnabled && (
              <div className="campaign-preview-popup">
                {form.popupImageUrl && <img src={form.popupImageUrl} alt="" />}
                <div>
                  <p>{form.name || 'Festival offer'}</p>
                  <h3>{form.popupTitle || form.name || 'Celebrate with Aha Bazaar'}</h3>
                  <span>{form.popupDescription || form.offerLabel || 'Explore the festival collection.'}</span>
                  {(form.discountPercent || form.discountCode) && (
                    <strong>
                      {form.discountPercent ? `${form.discountPercent}% off` : ''}
                      {form.discountPercent && form.discountCode ? ' · ' : ''}
                      {form.discountCode ? `Code ${form.discountCode}` : ''}
                    </strong>
                  )}
                  <span className="campaign-preview-popup-cta">{form.popupCtaLabel || 'Shop Now'}</span>
                </div>
              </div>
            )}
            <p className="admin-muted">
              {form.productIds.length} selected products · Scheduled in {form.timeZone}
            </p>
          </section>
        </div>
      )}
    </>
  )
}

function CampaignManager() {
  const [campaigns, setCampaigns] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    apiRequest('/admin/campaigns')
      .then(({ data }) => {
        if (active) {
          setCampaigns(data)
          setError('')
        }
      })
      .catch((loadError) => {
        if (active) setError(errorMessage(loadError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  async function saveCampaign(body) {
    setSaving(true)
    try {
      await apiRequest(
        editing?.id ? `/admin/campaigns/${editing.id}` : '/admin/campaigns',
        { method: editing?.id ? 'PUT' : 'POST', body },
      )
      setEditing(null)
      setRefreshKey((current) => current + 1)
    } finally {
      setSaving(false)
    }
  }

  async function deleteCampaign(campaign) {
    if (!window.confirm(`Delete the “${campaign.name}” campaign?`)) return
    setError('')
    try {
      await apiRequest(`/admin/campaigns/${campaign.id}`, { method: 'DELETE' })
      setRefreshKey((current) => current + 1)
    } catch (deleteError) {
      setError(errorMessage(deleteError))
    }
  }

  if (editing) {
    return (
      <CampaignEditor
        key={editing.id || 'new-campaign'}
        initialValue={editing}
        saving={saving}
        onCancel={() => setEditing(null)}
        onSave={saveCampaign}
      />
    )
  }

  return (
    <>
      <div className="admin-list-heading">
        <div>
          <p className="admin-eyebrow">HOMEPAGE MANAGEMENT</p>
          <h2>Festival & seasonal campaigns</h2>
          <p className="admin-muted">Create campaigns for any festival, region, or season. The highest-priority active campaign controls the storefront; schedules use each campaign’s time zone.</p>
        </div>
        <button className="admin-primary-button" type="button" onClick={() => setEditing(newCampaign())}>
          <Plus size={17} /> Create campaign
        </button>
      </div>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-table-wrap">
        {loading ? (
          <p className="admin-loading">Loading campaigns…</p>
        ) : campaigns.length ? (
          <table className="admin-table">
            <thead>
              <tr><th>Campaign</th><th>Schedule & time zone</th><th>Region</th><th>Theme & priority</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {campaigns.map((campaign) => {
                const live = campaign.enabled && new Date(campaign.startsAt).getTime() <= now && new Date(campaign.endsAt).getTime() > now
                return (
                  <tr key={campaign.id}>
                    <td><strong>{campaign.name}</strong><small className="admin-cell-subtitle">{campaign.festivalCategory || 'General'}</small></td>
                    <td><CalendarDays size={14} aria-hidden="true" /> {displayCampaignDate(campaign.startsAt, campaign.timeZone)}<small className="admin-cell-subtitle">to {displayCampaignDate(campaign.endsAt, campaign.timeZone)} · {campaign.timeZone}</small></td>
                    <td>{campaign.region || 'International'}</td>
                    <td><span className="campaign-color-dot" style={{ backgroundColor: campaign.primaryColor }} />{campaign.themeKey}<small className="admin-cell-subtitle">Priority {campaign.sortOrder}</small></td>
                    <td><span className={`admin-status ${live ? 'status-active' : campaign.enabled ? 'status-draft' : 'status-archived'}`}>{live ? 'LIVE' : campaign.enabled ? 'SCHEDULED' : 'DISABLED'}</span></td>
                    <td className="admin-row-actions">
                      <button className="admin-text-button" type="button" onClick={() => setEditing(campaignForm(campaign))}>Edit</button>
                      <button className="admin-text-button admin-danger" type="button" onClick={() => deleteCampaign(campaign)} aria-label={`Delete ${campaign.name}`}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <div className="admin-empty">
            <h3>No homepage campaigns yet</h3>
            <p>Create a campaign and schedule its dates, theme colors, banner and collection.</p>
          </div>
        )}
      </div>
    </>
  )
}

export default CampaignManager
