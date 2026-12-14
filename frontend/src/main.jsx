import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './index.css'
import App from './App.jsx'
import AdminApp from './admin/AdminApp.jsx'
import DeliveryApp from './delivery/DeliveryApp.jsx'
import VendorApp from './vendor/VendorApp.jsx'
import CustomerProviders from './components/CustomerProviders.jsx'
import {
  CategoriesPage,
  CategoryPage,
  ProductDetailsPage,
  ProductsPage,
} from './pages/CatalogPages.jsx'
import {
  AccountOrdersPage,
  AccountPage,
  AuthPage,
  CartPage,
  CheckoutPage,
  CustomerAddressesPage,
  OrderDetailPage,
  WishlistPage,
} from './pages/CustomerPages.jsx'
import ContactUsPage from './pages/ContactUsPage.jsx'
import {
  DeliveryPartnerPage,
  HelpSupportPage,
  PartnerWithUsPage,
} from './pages/ContactServicePages.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<CustomerProviders />}>
          <Route path="/" element={<App />} />
          <Route path="/contact-us" element={<ContactUsPage />} />
          <Route path="/contact-us/help-support" element={<HelpSupportPage />} />
          <Route path="/contact-us/partner-with-us" element={<PartnerWithUsPage />} />
          <Route path="/contact-us/delivery-partner" element={<DeliveryPartnerPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/featured" element={<ProductsPage endpoint="/products/featured" title="Featured products" />} />
          <Route path="/products/best-selling" element={<ProductsPage endpoint="/products/best-selling" title="Best sellers" />} />
          <Route path="/products/new-arrivals" element={<ProductsPage endpoint="/products/new-arrivals" title="New arrivals" />} />
          <Route path="/products/:id" element={<ProductDetailsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/categories/:slug" element={<CategoryPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/register" element={<AuthPage register />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account/orders" element={<AccountOrdersPage />} />
          <Route path="/account/addresses" element={<CustomerAddressesPage />} />
          <Route path="/account/orders/:id" element={<OrderDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
        </Route>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="/vendor/*" element={<VendorApp />} />
        <Route path="/delivery/*" element={<DeliveryApp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
