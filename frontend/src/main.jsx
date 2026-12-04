import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import AdminApp from './admin/AdminApp.jsx'
import { CustomerSessionProvider } from './context/CustomerSessionContext.jsx'
import {
  CategoriesPage,
  CategoryPage,
  ProductDetailsPage,
  ProductsPage,
} from './pages/CatalogPages.jsx'
import {
  AccountPage,
  AccountOrdersPage,
  AuthPage,
  CartPage,
  CheckoutPage,
  OrderDetailPage,
  WishlistPage,
} from './pages/CustomerPages.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <CustomerSessionProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/featured" element={<ProductsPage endpoint="/products/featured" title="Featured products" />} />
          <Route path="/products/new-arrivals" element={<ProductsPage endpoint="/products/new-arrivals" title="Latest arrivals" />} />
          <Route path="/products/best-selling" element={<ProductsPage endpoint="/products/best-selling" title="Best sellers" />} />
          <Route path="/products/:id" element={<ProductDetailsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/categories/:slug" element={<CategoryPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/register" element={<AuthPage register />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account/orders" element={<AccountOrdersPage />} />
          <Route path="/account/orders/:id" element={<OrderDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </CustomerSessionProvider>
    </BrowserRouter>
  </StrictMode>,
)
