import { useEffect, useRef, useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { Link } from 'react-router-dom'

function popupSessionKey(campaign) {
  return `aha-festival-popup:${campaign.id}:${campaign.updatedAt || campaign.startsAt}`
}

function FestivalCampaignPopup({ campaign }) {
  const [dismissedKey, setDismissedKey] = useState('')
  const popup = useRef(null)
  const closeButton = useRef(null)
  const key = campaign?.id ? popupSessionKey(campaign) : ''
  const open = Boolean(
    campaign?.popupEnabled &&
    key &&
    dismissedKey !== key &&
    sessionStorage.getItem(key) !== 'dismissed',
  )

  useEffect(() => {
    if (!open) return undefined
    const previousFocus = document.activeElement
    closeButton.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        sessionStorage.setItem(key, 'dismissed')
        setDismissedKey(key)
        return
      }

      if (event.key === 'Tab') {
        const focusable = popup.current?.querySelectorAll('button:not([disabled]), a[href]')
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [key, open])

  if (!open || !campaign?.popupEnabled) return null

  function dismiss() {
    sessionStorage.setItem(key, 'dismissed')
    setDismissedKey(key)
  }

  const hasProductCollection = campaign.productIds?.length > 0
  const href = hasProductCollection
    ? '#campaign-collection'
    : campaign.collectionCategorySlug
      ? `/products?category=${encodeURIComponent(campaign.collectionCategorySlug)}`
      : '#sale'
  const image = campaign.popupImageUrl || campaign.promotionalImageUrl || campaign.heroImageUrl

  return (
    <div
      className={`festival-popup-backdrop${campaign.animationEnabled ? ' has-motion' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss()
      }}
    >
      <section
        ref={popup}
        className="festival-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="festival-popup-title"
        aria-describedby="festival-popup-description"
        style={{
          '--campaign-primary': campaign.primaryColor,
          '--campaign-accent': campaign.accentColor,
          '--campaign-background': campaign.backgroundColor,
        }}
      >
        <button
          ref={closeButton}
          className="festival-popup-close"
          type="button"
          onClick={dismiss}
          aria-label="Close festival offer"
        >
          <X size={18} aria-hidden="true" />
        </button>
        {image && (
          <div className="festival-popup-image">
            <img src={image} alt="" />
          </div>
        )}
        <div className="festival-popup-copy">
          <p className="festival-popup-kicker">
            {campaign.region} · {campaign.festivalCategory}
          </p>
          <h2 id="festival-popup-title">
            {campaign.popupTitle || campaign.name}
          </h2>
          <p id="festival-popup-description">
            {campaign.popupDescription || campaign.heroSubtitle || campaign.offerLabel || 'Discover the collection created for this celebration.'}
          </p>
          {(campaign.discountPercent || campaign.discountCode || campaign.offerLabel) && (
            <div className="festival-popup-offer">
              {campaign.offerLabel && <strong>{campaign.offerLabel}</strong>}
              {campaign.discountPercent && <span>{Number(campaign.discountPercent)}% off</span>}
              {campaign.discountCode && <span>Use code {campaign.discountCode}</span>}
            </div>
          )}
          <Link className="festival-popup-shop" to={href} onClick={dismiss}>
            {campaign.popupCtaLabel || 'Shop Now'} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}

export default FestivalCampaignPopup
