import { Outlet } from 'react-router-dom'
import { CustomerSessionProvider, useCustomerSession } from '../context/CustomerSessionContext.jsx'
import { StoreProvider } from '../store.jsx'
import CartDrawer from './CartDrawer.jsx'
import ProductComparison from './ProductComparison.jsx'
import Toasts from './Toasts.jsx'

function CustomerSessionAlerts() {
  const {
    sessionError,
    cartError,
    wishlistError,
    retrySessionCheck,
    refreshCartCount,
    refreshWishlist,
  } = useCustomerSession()
  const notices = [
    sessionError && {
      key: 'session',
      message: `Your sign-in status could not be checked: ${sessionError}`,
      retry: retrySessionCheck,
    },
    cartError && {
      key: 'cart',
      message: `Your basket could not be refreshed: ${cartError}`,
      retry: () => { void Promise.allSettled([refreshCartCount()]) },
    },
    wishlistError && {
      key: 'wishlist',
      message: `Your wishlist could not be refreshed: ${wishlistError}`,
      retry: () => { void Promise.allSettled([refreshWishlist()]) },
    },
  ].filter(Boolean)

  if (!notices.length) return null

  return (
    <aside className="customer-session-alerts" aria-label="Account updates">
      {notices.map((notice) => (
        <div className="customer-session-alert" role="alert" key={notice.key}>
          <p>{notice.message}</p>
          <button type="button" onClick={notice.retry}>Retry</button>
        </div>
      ))}
    </aside>
  )
}

function CustomerProviders() {
  return (
    <StoreProvider>
      <CustomerSessionProvider>
        <>
          <CustomerSessionAlerts />
          <Outlet />
          <CartDrawer />
          <ProductComparison />
          <Toasts />
        </>
      </CustomerSessionProvider>
    </StoreProvider>
  )
}

export default CustomerProviders
