import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Footer from './Footer.jsx'
import Header from './Header.jsx'
import Navigation from './Navigation.jsx'

function CustomerLayout({
  children,
  onSearch,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange: controlledSearchChange,
}) {
  const navigate = useNavigate()
  const [localSearchQuery, setLocalSearchQuery] = useState('')
  const searchQuery = controlledSearchQuery ?? localSearchQuery
  const onSearchQueryChange = controlledSearchChange ?? setLocalSearchQuery

  function searchProducts(query, categorySlug) {
    if (onSearch) {
      onSearch(query, categorySlug)
      return
    }
    const params = new URLSearchParams()
    if (query.trim()) params.set('search', query.trim())
    if (categorySlug) params.set('category', categorySlug)
    const queryString = params.toString()
    navigate(queryString ? `/products?${queryString}` : '/products')
  }

  return (
    <>
      <div className="storefront-chrome">
        <Header
          onSearch={searchProducts}
          searchQuery={searchQuery}
          onSearchQueryChange={onSearchQueryChange}
        />
        <Navigation />
      </div>
      {children}
      <Footer />
    </>
  )
}

export default CustomerLayout
