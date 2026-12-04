import { useState } from 'react'
import { ArrowUpRight, Shapes } from 'lucide-react'

function CategoryCard({ category, selected, onSelect }) {
  const [failedImageUrl, setFailedImageUrl] = useState(null)

  return (
    <button
      className={`category-card${selected ? ' is-selected' : ''}`}
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(category)}
    >
      <span className={`category-art ${category.tone || ''}`}>
        {category.imageUrl && failedImageUrl !== category.imageUrl ? (
          <img
            src={category.imageUrl}
            alt=""
            loading="lazy"
            onError={() => setFailedImageUrl(category.imageUrl)}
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
      <ArrowUpRight className="category-arrow" size={15} aria-hidden="true" />
    </button>
  )
}

export default CategoryCard
