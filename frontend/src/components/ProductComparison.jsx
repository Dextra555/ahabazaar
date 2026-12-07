import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { GitCompareArrows, Package, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStore } from '../store.jsx'

const currency = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
})

function getCategory(product) {
  if (typeof product.category === 'string') return product.category
  return product.category?.name || product.categoryName || '—'
}

function getPrice(product) {
  const price = product.salePrice ?? product.priceRange?.min ?? product.price
  return price === null || price === undefined ? '—' : currency.format(price)
}

export default function ProductComparison() {
  const {
    comparison,
    clearComparison,
    removeFromComparison,
  } = useStore()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (comparison.length === 0) return null

  const rows = [
    { label: 'Price', value: getPrice },
    { label: 'Category', value: getCategory },
    { label: 'Brand', value: (product) => product.brand || '—' },
    {
      label: 'Rating',
      value: (product) =>
        product.rating ? `${product.rating} / 5` : 'Not yet rated',
    },
    {
      label: 'Availability',
      value: (product) =>
        product.availableQuantity === 0 ? 'Out of stock' : 'Available',
    },
    {
      label: 'Description',
      value: (product) => product.description || '—',
    },
  ]

  return (
    <>
      <aside className="comparison-tray" aria-label="Product comparison">
        <div className="comparison-tray-items">
          <strong>
            <GitCompareArrows size={17} aria-hidden="true" />
            Compare products
          </strong>
          {comparison.map((product) => (
            <span className="comparison-tray-item" key={product.id}>
              {product.name}
              <button
                type="button"
                aria-label={`Remove ${product.name} from comparison`}
                onClick={() => removeFromComparison(product.id)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </span>
          ))}
          <span className="comparison-tray-count">{comparison.length}/4</span>
        </div>
        <div className="comparison-tray-actions">
          <button
            type="button"
            className="comparison-open"
            disabled={comparison.length < 2}
            onClick={() => setOpen(true)}
          >
            Compare now
          </button>
          <button
            type="button"
            className="comparison-clear"
            onClick={clearComparison}
          >
            Clear
          </button>
        </div>
      </aside>

      {open &&
        createPortal(
          <div
            className="comparison-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="comparison-title"
          >
            <button
              className="comparison-backdrop"
              type="button"
              aria-label="Close product comparison"
              onClick={() => setOpen(false)}
            />
            <section className="comparison-dialog">
              <header className="comparison-heading">
                <div>
                  <p>SHOP WITH CONFIDENCE</p>
                  <h2 id="comparison-title">Compare products</h2>
                </div>
                <button
                  type="button"
                  aria-label="Close comparison"
                  onClick={() => setOpen(false)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </header>
              <div className="comparison-table-wrap">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th scope="col">Product details</th>
                      {comparison.map((product) => (
                        <th scope="col" key={product.id}>
                          <div className="comparison-product">
                            {product.imageUrl ? (
                              <img src={product.imageUrl} alt="" />
                            ) : (
                              <Package size={32} aria-hidden="true" />
                            )}
                            <Link
                              to={`/products/${encodeURIComponent(product.id)}`}
                              onClick={() => setOpen(false)}
                            >
                              {product.name}
                            </Link>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        {comparison.map((product) => (
                          <td key={product.id}>{row.value(product)}</td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <th scope="row">Actions</th>
                      {comparison.map((product) => (
                        <td key={product.id}>
                          <Link
                            className="comparison-product-link"
                            to={`/products/${encodeURIComponent(product.id)}`}
                            onClick={() => setOpen(false)}
                          >
                            View product
                          </Link>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  )
}
