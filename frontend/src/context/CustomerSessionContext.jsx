import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api.js'
import { useStore } from '../store.jsx'

const CustomerSessionContext = createContext(null)

function CustomerSessionProvider({ children }) {
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [cartCount, setCartCount] = useState(0)
  const [cartSyncFailure, setCartSyncFailure] = useState(null)
  const [cartSyncAttempt, setCartSyncAttempt] = useState(0)
  const [cartRevision, setCartRevision] = useState(0)
  const { cart: guestCart, clearCart } = useStore()
  const cartSyncKey = JSON.stringify(guestCart.map((item) => [
    item.productId || item.id,
    item.variantId || '',
    item.quantity,
  ]))
  const cartSyncError =
    cartSyncFailure?.key === cartSyncKey ? cartSyncFailure.message : ''
  const cartSyncing = Boolean(customer && guestCart.length && !cartSyncError)

  const refreshCartCount = useCallback(async () => {
    if (!customer) {
      setCartCount(0)
      return
    }
    const { data } = await apiRequest('/cart')
    setCartCount(
      data.items.reduce((total, item) => total + item.quantity, 0),
    )
  }, [customer])
  const clearCartCount = useCallback(() => setCartCount(0), [])

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        setCustomer(data)
        setSessionError('')
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status !== 401) setSessionError(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!customer) {
      setCartCount(0)
      return
    }
    refreshCartCount().catch(() => setCartCount(0))
  }, [customer, refreshCartCount])

  useEffect(() => {
    if (!customer || !guestCart.length) return undefined
    let active = true
    apiRequest('/cart/guest-sync', {
      method: 'POST',
      body: {
        items: guestCart.map((item) => ({
          productId: item.productId || item.id,
          variantId: item.variantId || undefined,
          quantity: item.quantity,
        })),
      },
    })
      .then(async ({ data }) => {
        if (!active) return
        clearCart()
        setCartSyncFailure(null)
        setCartCount(data.items.reduce((total, item) => total + item.quantity, 0))
        setCartRevision((revision) => revision + 1)
      })
      .catch((error) => {
        if (active) {
          setCartSyncFailure({ key: cartSyncKey, message: error.message })
        }
      })
    return () => {
      active = false
    }
  }, [customer, guestCart, clearCart, cartSyncAttempt, cartSyncKey])

  const value = useMemo(
    () => ({
      customer,
      setCustomer,
      loading,
      sessionError,
      cartCount,
      cartSyncError,
      cartSyncing,
      cartRevision,
      retryGuestCartSync() {
        setCartSyncFailure(null)
        setCartSyncAttempt((attempt) => attempt + 1)
      },
      refreshCartCount,
      clearCartCount,
      async logout() {
        await apiRequest('/auth/logout', { method: 'POST' })
        setCustomer(null)
        setSessionError('')
      },
    }),
    [customer, loading, sessionError, cartCount, cartSyncError, cartSyncing, cartRevision, refreshCartCount, clearCartCount],
  )

  return (
    <CustomerSessionContext.Provider value={value}>
      {children}
    </CustomerSessionContext.Provider>
  )
}

function useCustomerSession() {
  const context = useContext(CustomerSessionContext)
  if (!context) {
    throw new Error('useCustomerSession must be used within CustomerSessionProvider.')
  }
  return context
}

export { CustomerSessionProvider, useCustomerSession }
