import { useEffect, useState } from 'react'
import { ImagePlus, Plus, Trash2, Upload } from 'lucide-react'
import {
  apiRequest,
  apiUploadVendorImage,
  resolveMediaUrl,
} from '../services/api.js'

const blankVariant = () => ({
  name: '',
  sku: '',
  price: '',
  compareAtPrice: '',
  stockOnHand: '',
  weightGrams: '',
  isActive: true,
})

const blankProduct = () => ({
  name: '',
  slug: '',
  brand: '',
  description: '',
  categoryIds: [],
  imageUrls: [],
  variants: [blankVariant()],
})

function messageOf(error) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

function productForm(product) {
  return {
    name: product.name,
    slug: product.slug,
    brand: product.brand || '',
    description: product.description || '',
    categoryIds: product.categories.map((category) => category.id),
    imageUrls: product.images.map((image) => image.url),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      price: String(variant.price),
      compareAtPrice: variant.compareAtPrice === null ? '' : String(variant.compareAtPrice),
      stockOnHand: variant.stockOnHand === null ? '' : String(variant.stockOnHand),
      weightGrams: variant.weightGrams === null ? '' : String(variant.weightGrams),
      isActive: variant.isActive,
    })),
  }
}

export default function VendorProductEditor({ productId, onDone }) {
  const [form, setForm] = useState(blankProduct)
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(Boolean(productId))
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [categoryResult, productResult] = await Promise.all([
          apiRequest('/categories?limit=100'),
          productId
            ? apiRequest(`/vendor/products/${encodeURIComponent(productId)}`)
            : Promise.resolve(null),
        ])
        if (!active) return
        setCategories(categoryResult.data.filter((category) => category.isActive))
        if (productResult) setForm(productForm(productResult.data))
      } catch (requestError) {
        if (active) setError(messageOf(requestError))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [productId])

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function updateVariant(index, key, value) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [key]: value } : variant,
      ),
    }))
  }

  async function uploadImage(file) {
    setUploading(true)
    setError('')
    try {
      const url = await apiUploadVendorImage(file)
      setForm((current) => ({ ...current, imageUrls: [...current.imageUrls, url] }))
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setUploading(false)
    }
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const body = {
      name: form.name,
      slug: form.slug,
      brand: form.brand,
      description: form.description,
      categoryIds: form.categoryIds,
      imageUrls: form.imageUrls,
      variants: form.variants.map((variant) => ({
        ...variant,
        price: variant.price === '' ? '' : Number(variant.price),
        compareAtPrice: variant.compareAtPrice === '' ? null : Number(variant.compareAtPrice),
        stockOnHand: variant.stockOnHand === '' ? null : Number(variant.stockOnHand),
        weightGrams: variant.weightGrams === '' ? null : Number(variant.weightGrams),
      })),
    }
    try {
      await apiRequest(
        productId ? `/vendor/products/${encodeURIComponent(productId)}` : '/vendor/products',
        { method: productId ? 'PUT' : 'POST', body },
      )
      onDone()
    } catch (requestError) {
      setError(messageOf(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="vendor-products-empty">Loading product…</p>

  return (
    <form className="vendor-product-editor" onSubmit={save}>
      {error && <p className="vendor-error" role="alert">{error}</p>}
      <div className="vendor-product-form-grid">
        <label>Product name<input required maxLength={255} value={form.name} onChange={(event) => updateField('name', event.target.value)} /></label>
        <label>Slug (optional)<input maxLength={191} value={form.slug} onChange={(event) => updateField('slug', event.target.value)} placeholder="Generated from product name" /></label>
        <label>Brand<input maxLength={150} value={form.brand} onChange={(event) => updateField('brand', event.target.value)} /></label>
        <label className="vendor-product-description">Description<textarea rows={4} maxLength={65535} value={form.description} onChange={(event) => updateField('description', event.target.value)} /></label>
      </div>

      <fieldset className="vendor-product-fieldset">
        <legend>Categories</legend>
        {categories.length ? (
          <div className="vendor-category-options">
            {categories.map((category) => (
              <label key={category.id}>
                <input
                  type="checkbox"
                  checked={form.categoryIds.includes(category.id)}
                  onChange={(event) => updateField(
                    'categoryIds',
                    event.target.checked
                      ? [...form.categoryIds, category.id]
                      : form.categoryIds.filter((id) => id !== category.id),
                  )}
                />
                {category.name}
              </label>
            ))}
          </div>
        ) : <p className="vendor-muted">No active categories are available.</p>}
      </fieldset>

      <fieldset className="vendor-product-fieldset">
        <legend>Product images</legend>
        <label className="vendor-upload-button">
          <ImagePlus size={17} /> {uploading ? 'Uploading…' : 'Upload images'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) uploadImage(file)
              event.target.value = ''
            }}
          />
        </label>
        <div className="vendor-image-list">
          {form.imageUrls.map((url, index) => (
            <div className="vendor-image-preview" key={`${url}-${index}`}>
              <img src={resolveMediaUrl(url)} alt={`Product image ${index + 1}`} />
              <button
                type="button"
                aria-label={`Remove product image ${index + 1}`}
                onClick={() => updateField('imageUrls', form.imageUrls.filter((_, itemIndex) => itemIndex !== index))}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="vendor-product-fieldset">
        <legend>Variants and stock</legend>
        <div className="vendor-variant-list">
          {form.variants.map((variant, index) => (
            <div className="vendor-variant-editor" key={variant.id || index}>
              <label>Option name<input required maxLength={150} value={variant.name} onChange={(event) => updateVariant(index, 'name', event.target.value)} /></label>
              <label>SKU<input required maxLength={100} value={variant.sku} onChange={(event) => updateVariant(index, 'sku', event.target.value)} /></label>
              <label>Price (£)<input required type="number" min="0" step="0.01" value={variant.price} onChange={(event) => updateVariant(index, 'price', event.target.value)} /></label>
              <label>Compare-at price (£)<input type="number" min="0" step="0.01" value={variant.compareAtPrice} onChange={(event) => updateVariant(index, 'compareAtPrice', event.target.value)} /></label>
              <label>Stock on hand<input type="number" min="0" step="1" value={variant.stockOnHand} onChange={(event) => updateVariant(index, 'stockOnHand', event.target.value)} /></label>
              <label>Weight (grams)<input type="number" min="0" step="1" value={variant.weightGrams} onChange={(event) => updateVariant(index, 'weightGrams', event.target.value)} /></label>
              {form.variants.length > 1 && (
                <button
                  className="vendor-variant-remove"
                  type="button"
                  onClick={() => updateField('variants', form.variants.filter((_, itemIndex) => itemIndex !== index))}
                >
                  <Trash2 size={15} /> Remove
                </button>
              )}
            </div>
          ))}
        </div>
        <button className="vendor-secondary-button" type="button" onClick={() => updateField('variants', [...form.variants, blankVariant()])}>
          <Plus size={16} /> Add variant
        </button>
      </fieldset>

      <div className="vendor-editor-footer">
        <p>Saving creates or updates a draft. Submit it from My Products when ready for admin review.</p>
        <button className="vendor-primary-button" type="submit" disabled={saving || uploading}>
          <Upload size={16} /> {saving ? 'Saving…' : 'Save draft'}
        </button>
      </div>
    </form>
  )
}
