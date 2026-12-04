import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'

const links = [
  { label: 'Shop all', to: '/products' },
  { label: 'Indian groceries', to: '/categories?search=indian' },
  { label: 'Vegetables', to: '/categories?search=vegetable' },
  { label: 'Snacks & sweets', to: '/categories?search=snack' },
  { label: 'Puja essentials', to: '/categories?search=puja' },
  { label: 'Kitchenware', to: '/categories?search=kitchen' },
  { label: 'Sale', to: '/products?onSale=true', featured: true },
]

function Navigation() {
  return (
    <nav className="desktop-navigation" aria-label="Main navigation">
      <div className="navigation-inner">
        {links.map((link) => (
          <Link
            className={link.featured ? 'navigation-sale' : ''}
            to={link.to}
            key={link.label}
          >
            {link.label}
            {link.label === 'Shop all' && (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </Link>
        ))}
      </div>
    </nav>
  )
}

export default Navigation
