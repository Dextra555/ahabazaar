import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api.js'

const CustomerSessionContext = createContext(null)

function CustomerSessionProvider({ children }) {
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [cartCount, setCartCount] = useState(0)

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

  const value = useMemo(
    () => ({
      customer,
      setCustomer,
      loading,
      sessionError,
      cartCount,
      refreshCartCount,
      clearCartCount,
      async logout() {
        await apiRequest('/auth/logout', { method: 'POST' })
        setCustomer(null)
        setSessionError('')
      },
    }),
    [customer, loading, sessionError, cartCount, refreshCartCount, clearCartCount],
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
