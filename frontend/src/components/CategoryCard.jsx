import { useState } from 'react'
import { ArrowUpRight, Check, Shapes } from 'lucide-react'
import { Link } from 'react-router-dom'
import getCategoryArtwork from '../utils/categoryArtwork.js'

function CategoryCard({ category, selected, onSelect, to }) {
  const [failedImageUrl, setFailedImageUrl] = useState(null)
  const imageUrl = getCategoryArtwork(category)
  const className = `category-card${selected ? ' is-selected' : ''}`
  const ariaLabel = `${category.name}${category.productCount ? `, ${category.productCount} items` : ''}${selected ? ', selected' : ''}`

  const content = (
    <>
      <span
        className={`category-art ${category.tone || ''}${imageUrl && failedImageUrl !== imageUrl ? ' has-image' : ''}`}
      >
        {imageUrl && failedImageUrl !== imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            onError={() => setFailedImageUrl(imageUrl)}
          />
        ) : (
          <Shapes size={34} strokeWidth={1.5} aria-hidden="true" />
        )}
      </span>
      <span className="category-text">
        <span className="category-name">{category.name}</span>
        {category.productCount != null && category.productCount > 0 && (
          <span className="category-count">
            {category.productCount} items
          </span>
        )}
      </span>
      {selected ? (
        <Check className="category-arrow category-selected-mark" size={15} aria-hidden="true" />
      ) : (
        <ArrowUpRight className="category-arrow" size={15} aria-hidden="true" />
      )}
    </>
  )

  if (to) {
    return (
      <Link className={className} to={to} aria-label={ariaLabel}>
        {content}
      </Link>
    )
  }

  return (
    <button
      className={className}
      type="button"
      aria-pressed={selected}
      aria-label={ariaLabel}
      onClick={() => onSelect(category)}
    >
      {content}
    </button>
  )
}

export default CategoryCard
