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

  function searchProducts(query) {
    if (onSearch) {
      onSearch(query)
      return
    }
    const search = query.trim()
    navigate(search ? `/products?search=${encodeURIComponent(search)}` : '/products')
  }

  return (
    <>
      <Header
        onSearch={searchProducts}
        searchQuery={searchQuery}
        onSearchQueryChange={onSearchQueryChange}
      />
      <Navigation />
      {children}
      <Footer />
    </>
  )
}

export default CustomerLayout
