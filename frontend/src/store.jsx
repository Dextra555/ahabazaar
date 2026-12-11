import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

const StoreContext = createContext(null)

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => readStorage('aha-cart', []))
  const [wishlist, setWishlist] = useState(() => readStorage('aha-wishlist', []))
  const [recentlyViewed, setRecentlyViewed] = useState(() =>
    readStorage('aha-recent', []),
  )
  const [comparison, setComparison] = useState(() =>
    readStorage('aha-comparison', []),
  )
  const [toasts, setToasts] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [theme, setTheme] = useState(() =>
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  )
  const [savedTheme, setSavedTheme] = useState(() =>
    readStorage('aha-theme', null),
  )

  useEffect(() => {
    if (savedTheme) setTheme(savedTheme)
  }, [savedTheme])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => writeStorage('aha-cart', cart), [cart])
  useEffect(() => writeStorage('aha-wishlist', wishlist), [wishlist])
  useEffect(() => writeStorage('aha-recent', recentlyViewed), [recentlyViewed])
  useEffect(() => writeStorage('aha-comparison', comparison), [comparison])

  const pushToast = useCallback((message, tone = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((current) => [...current, { id, message, tone }])
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, 3200)
  }, [])

  const addToCart = useCallback(
    (product, quantity = 1) => {
      const quantityToAdd = Math.max(1, Math.floor(Number(quantity) || 1))
      const variant = product.variants?.[0]
      const variantId = variant?.id || null
      const cartId = variantId || product.id
      setCart((current) => {
        const existing = current.find((item) => item.id === cartId)
        if (existing) {
          return current.map((item) =>
            item.id === cartId
              ? { ...item, quantity: Math.min(99, item.quantity + quantityToAdd) }
              : item,
          )
        }
        return [
          ...current,
          {
            id: cartId,
            productId: product.id,
            variantId,
            productSlug: product.slug || product.id,
            variantName: variant?.name || null,
            name: product.name,
            price: variant?.price ?? product.salePrice ?? product.priceRange?.min ?? product.price,
            imageUrl: product.imageUrl || null,
            quantity: quantityToAdd,
          },
        ]
      })
      pushToast(
        quantityToAdd === 1
          ? `Added “${product.name}” to your basket`
          : `Added ${quantityToAdd} × “${product.name}” to your basket`,
      )
    },
    [pushToast],
  )

  const removeFromCart = useCallback((productId) => {
    setCart((current) => current.filter((item) => item.id !== productId))
  }, [])
  const clearCart = useCallback(() => setCart([]), [])

  const setQuantity = useCallback((productId, quantity) => {
    setCart((current) =>
      current
        .map((item) =>
          item.id === productId
            ? { ...item, quantity: Math.max(0, Math.min(99, quantity)) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    )
  }, [])

  const toggleWishlist = useCallback(
    (product) => {
      setWishlist((current) => {
        const productId = product.productId || product.id
        const exists = current.some((item) => item.id === productId)
        if (exists) {
          pushToast(`Removed “${product.name}” from your wishlist`, 'info')
          return current.filter((item) => item.id !== productId)
        }
        pushToast(`Saved “${product.name}” to your wishlist`)
        const variant = product.variants?.[0]
        return [
          ...current,
          {
            id: productId,
            variantId: product.variantId || variant?.id || null,
            productSlug: product.productSlug || product.slug || productId,
            variantName: product.variantName || variant?.name || null,
            price: product.price ?? variant?.price ?? null,
            availableQuantity: product.availableQuantity ?? null,
            name: product.name || product.productName,
            imageUrl: product.imageUrl || null,
          },
        ]
      })
    },
    [pushToast],
  )
  const clearWishlist = useCallback(() => setWishlist([]), [])

  const trackView = useCallback((product) => {
    setRecentlyViewed((current) => [
      product,
      ...current.filter((item) => item.id !== product.id),
    ].slice(0, 8))
  }, [])

  const toggleComparison = useCallback(
    (product) => {
      setComparison((current) => {
        const exists = current.some((item) => item.id === product.id)
        if (exists) {
          pushToast(`Removed “${product.name}” from comparison`, 'info')
          return current.filter((item) => item.id !== product.id)
        }
        if (current.length >= 4) {
          pushToast('Compare up to 4 products at a time', 'warning')
          return current
        }
        pushToast(`Added “${product.name}” to comparison`)
        return [...current, product]
      })
    },
    [pushToast],
  )

  const removeFromComparison = useCallback((productId) => {
    setComparison((current) => current.filter((item) => item.id !== productId))
  }, [])

  const clearComparison = useCallback(() => setComparison([]), [])

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      setSavedTheme(next)
      writeStorage('aha-theme', next)
      return next
    })
  }, [])

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  )

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + (item.price ?? 0) * item.quantity, 0),
    [cart],
  )

  const value = useMemo(
    () => ({
      cart,
      cartCount,
      cartTotal,
      cartOpen,
      setCartOpen,
      addToCart,
      removeFromCart,
      clearCart,
      setQuantity,
      wishlist,
      toggleWishlist,
      clearWishlist,
      isWishlisted: (id) => wishlist.some((item) => item.id === id),
      recentlyViewed,
      trackView,
      comparison,
      toggleComparison,
      removeFromComparison,
      clearComparison,
      theme,
      toggleTheme,
      toasts,
    }),
    [
      cart,
      cartCount,
      cartTotal,
      cartOpen,
      addToCart,
      removeFromCart,
      clearCart,
      setQuantity,
      wishlist,
      toggleWishlist,
      clearWishlist,
      recentlyViewed,
      trackView,
      comparison,
      toggleComparison,
      removeFromComparison,
      clearComparison,
      theme,
      toggleTheme,
      toasts,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const context = useContext(StoreContext)
  if (!context) throw new Error('useStore must be used inside StoreProvider')
  return context
}
