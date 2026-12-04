import { useState } from 'react'
import { ArrowUpRight, Shapes } from 'lucide-react'
import { Link } from 'react-router-dom'
import { resolveMediaUrl } from '../services/api.js'

function CategoryCard({ category, selected, onSelect, to }) {
  const [failedImageUrl, setFailedImageUrl] = useState(null)
  const className = `category-card${selected ? ' is-selected' : ''}`
  const content = (
    <>
      <span className={`category-art ${category.tone || ''}`}>
        {category.imageUrl && failedImageUrl !== category.imageUrl ? (
          <img
            src={resolveMediaUrl(category.imageUrl)}
            alt=""
            loading="lazy"
            onError={() => setFailedImageUrl(category.imageUrl)}
          />
        ) : (
          <Shapes size={37} strokeWidth={1.5} aria-hidden="true" />
        )}
        <span className="category-arrow" aria-hidden="true">
          <ArrowUpRight size={15} />
        </span>
      </span>
      <span className="category-name">{category.name}</span>
    </>
  )

  if (to) {
    return (
      <Link className={className} to={to}>
        {content}
      </Link>
    )
  }

  return (
    <button
      className={className}
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(category)}
    >
      {content}
    </button>
  )
}

export default CategoryCard
