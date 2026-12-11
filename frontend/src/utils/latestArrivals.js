export const latestArrivalsStorageKey = 'aha-latest-arrivals'

export const defaultLatestArrivalsSettings = {
  title: 'The new collection',
  subtitle: 'Recently arrived pantry pieces and seasonal discoveries.',
  productLimit: 4,
  managed: false,
  products: [],
}

export function normalizeLatestArrivalsSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...defaultLatestArrivalsSettings }
  }

  const productLimit = Number(value.productLimit)
  const products = Array.isArray(value.products) ? value.products : []
  const seen = new Set()

  return {
    title:
      typeof value.title === 'string' && value.title.trim()
        ? value.title.trim().slice(0, 100)
        : defaultLatestArrivalsSettings.title,
    subtitle:
      typeof value.subtitle === 'string'
        ? value.subtitle.slice(0, 240)
        : defaultLatestArrivalsSettings.subtitle,
    productLimit:
      Number.isInteger(productLimit) && productLimit >= 1 && productLimit <= 24
        ? productLimit
        : defaultLatestArrivalsSettings.productLimit,
    managed: value.managed === true,
    products: products
      .filter((product) => product && typeof product.productId === 'string')
      .filter((product) => {
        if (seen.has(product.productId)) return false
        seen.add(product.productId)
        return true
      })
      .map((product) => ({
        productId: product.productId,
        enabled: product.enabled !== false,
      })),
  }
}

export function readLatestArrivalsSettings() {
  try {
    const stored = localStorage.getItem(latestArrivalsStorageKey)
    return stored
      ? normalizeLatestArrivalsSettings(JSON.parse(stored))
      : { ...defaultLatestArrivalsSettings }
  } catch {
    return { ...defaultLatestArrivalsSettings }
  }
}

export function saveLatestArrivalsSettings(value) {
  const settings = normalizeLatestArrivalsSettings(value)
  localStorage.setItem(latestArrivalsStorageKey, JSON.stringify(settings))
  window.dispatchEvent(new Event('aha-latest-arrivals-change'))
  return settings
}
