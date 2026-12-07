import { Outlet } from 'react-router-dom'
import { CustomerSessionProvider } from '../context/CustomerSessionContext.jsx'
import { StoreProvider } from '../store.jsx'
import CartDrawer from './CartDrawer.jsx'
import ProductComparison from './ProductComparison.jsx'
import Toasts from './Toasts.jsx'

function CustomerProviders() {
  return (
    <StoreProvider>
      <CustomerSessionProvider>
        <>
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
