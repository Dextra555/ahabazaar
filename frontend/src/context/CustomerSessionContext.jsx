import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api.js'
import { useStore } from '../store.jsx'

const CustomerSessionContext = createContext(null)

function CustomerSessionProvider({ children }) {
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [cartCount, setCartCount] = useState(0)
  const [cartItems, setCartItems] = useState([])
  const [cartError, setCartError] = useState('')
  const [wishlistItems, setWishlistItems] = useState([])
  const [wishlistError, setWishlistError] = useState('')
  const [wishlistSyncFailure, setWishlistSyncFailure] = useState(null)
  const [wishlistSyncAttempt, setWishlistSyncAttempt] = useState(0)
  const [cartSyncFailure, setCartSyncFailure] = useState(null)
  const [cartSyncAttempt, setCartSyncAttempt] = useState(0)
  const [cartRevision, setCartRevision] = useState(0)
  const {
    cart: guestCart,
    clearCart,
    wishlist: guestWishlist,
    clearWishlist,
  } = useStore()
  const cartSyncKey = JSON.stringify(guestCart.map((item) => [
    item.productId || item.id,
    item.variantId || '',
    item.quantity,
  ]))
  const cartSyncError =
    cartSyncFailure?.key === cartSyncKey ? cartSyncFailure.message : ''
  const cartSyncing = Boolean(customer && guestCart.length && !cartSyncError)
  const wishlistSyncKey = JSON.stringify(guestWishlist.map((item) => [
    item.id,
    item.variantId || '',
  ]))
  const wishlistSyncError =
    wishlistSyncFailure?.key === wishlistSyncKey
      ? wishlistSyncFailure.message
      : ''
  const wishlistSyncing = Boolean(
    customer && guestWishlist.length && !wishlistSyncError,
  )

  const refreshCartCount = useCallback(async () => {
    if (!customer) {
      setCartCount(0)
      setCartItems([])
      setCartError('')
      return
    }
    try {
      const { data } = await apiRequest('/cart')
      setCartItems(data.items || [])
      setCartCount(
        data.items.reduce((total, item) => total + item.quantity, 0),
      )
      setCartError('')
    } catch (error) {
      setCartError(error instanceof Error ? error.message : 'Your basket could not be refreshed.')
      throw error
    }
  }, [customer])
  const clearCartCount = useCallback(() => {
    setCartCount(0)
    setCartItems([])
  }, [])

  const refreshWishlist = useCallback(async () => {
    if (!customer) {
      setWishlistItems([])
      setWishlistError('')
      return
    }
    try {
      const { data } = await apiRequest('/wishlist')
      setWishlistItems(data.items || [])
      setWishlistError('')
    } catch (error) {
      setWishlistError(error instanceof Error ? error.message : 'Your wishlist could not be refreshed.')
      throw error
    }
  }, [customer])

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/auth/me', { signal: controller.signal })
      .then(({ data }) => {
        setCustomer(data)
        setSessionError('')
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status === 401) {
          setCustomer(null)
          setSessionError('')
        } else {
          setSessionError(error.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [sessionAttempt])

  useEffect(() => {
    if (!customer) {
      setCartCount(0)
      setCartItems([])
      setWishlistItems([])
      setCartError('')
      setWishlistError('')
      return
    }
    Promise.allSettled([refreshCartCount(), refreshWishlist()])
  }, [customer, refreshCartCount, refreshWishlist])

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
        setCartItems(data.items || [])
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

  useEffect(() => {
    if (!customer || !guestWishlist.length) return undefined
    let active = true
    async function syncWishlist() {
      try {
        for (const item of guestWishlist) {
          let variantId = item.variantId
          if (!variantId) {
            const { data: product } = await apiRequest(
              `/products/${encodeURIComponent(item.id)}`,
            )
            variantId = product.variants?.[0]?.id
          }
          if (!variantId) {
            throw new Error(`“${item.name}” is no longer available to save.`)
          }
          await apiRequest('/wishlist/items', {
            method: 'POST',
            body: { variantId },
          })
        }
        if (!active) return
        await refreshWishlist()
        clearWishlist()
        setWishlistSyncFailure(null)
      } catch (error) {
        if (active) {
          setWishlistSyncFailure({
            key: wishlistSyncKey,
            message: error.message,
          })
        }
      }
    }
    syncWishlist()
    return () => {
      active = false
    }
  }, [
    customer,
    guestWishlist,
    clearWishlist,
    wishlistSyncAttempt,
    wishlistSyncKey,
    refreshWishlist,
  ])

  const value = useMemo(
    () => ({
      customer,
      setCustomer,
      loading,
      sessionError,
      cartError,
      wishlistError,
      cartCount,
      cartItems,
      wishlistItems,
      wishlistSyncError,
      wishlistSyncing,
      cartSyncError,
      cartSyncing,
      cartRevision,
      retryGuestCartSync() {
        setCartSyncFailure(null)
        setCartSyncAttempt((attempt) => attempt + 1)
      },
      refreshCartCount,
      clearCartCount,
      refreshWishlist,
      retryGuestWishlistSync() {
        setWishlistSyncFailure(null)
        setWishlistSyncAttempt((attempt) => attempt + 1)
      },
      retrySessionCheck() {
        setSessionError('')
        setLoading(true)
        setSessionAttempt((attempt) => attempt + 1)
      },
      async toggleServerWishlist(variantId) {
        if (!customer) throw new Error('Sign in to save this product.')
        const exists = wishlistItems.some((item) => item.variantId === variantId)
        await apiRequest(
          exists
            ? `/wishlist/items/${encodeURIComponent(variantId)}`
            : '/wishlist/items',
          {
            method: exists ? 'DELETE' : 'POST',
            body: exists ? undefined : { variantId },
          },
        )
        await refreshWishlist()
      },
      async logout() {
        await apiRequest('/auth/logout', { method: 'POST' })
        setCustomer(null)
        setSessionError('')
        setCartError('')
        setWishlistError('')
        setCartItems([])
        setCartCount(0)
        setWishlistItems([])
        setWishlistSyncFailure(null)
      },
    }),
    [customer, loading, sessionError, cartError, wishlistError, cartCount, cartItems, wishlistItems, wishlistSyncError, wishlistSyncing, cartSyncError, cartSyncing, cartRevision, refreshCartCount, refreshWishlist, clearCartCount],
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
