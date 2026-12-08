import { useEffect, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

function campaignHref(campaign) {
  if (campaign.collectionCategorySlug) {
    return `/products?category=${encodeURIComponent(campaign.collectionCategorySlug)}`
  }
  return campaign.productIds?.length ? '#campaign-collection' : '#top-categories'
}

function PromoCarousel({ campaigns = [] }) {
  const slides = campaigns.filter((campaign) => campaign.promotionalImageUrl)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isInteractionPaused, setIsInteractionPaused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const activeSlide = slides[activeIndex % slides.length]

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleMotionPreferenceChange = (event) => {
      setPrefersReducedMotion(event.matches)
    }

    motionPreference.addEventListener('change', handleMotionPreferenceChange)
    return () =>
      motionPreference.removeEventListener('change', handleMotionPreferenceChange)
  }, [])

  useEffect(() => {
    if (
      slides.length < 2 ||
      prefersReducedMotion ||
      isPaused ||
      isInteractionPaused
    ) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      setActiveIndex((currentIndex) => (currentIndex + 1) % slides.length)
    }, 6500)

    return () => window.clearInterval(intervalId)
  }, [isInteractionPaused, isPaused, prefersReducedMotion, slides.length])

  function moveSlide(direction) {
    setActiveIndex(
      (currentIndex) => (currentIndex + direction + slides.length) % slides.length,
    )
  }

  function handleBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsInteractionPaused(false)
    }
  }

  if (!slides.length) return null

  const linkLabel =
    activeSlide.heroCtaLabel || activeSlide.offerLabel || activeSlide.name
  const href = campaignHref(activeSlide)

  return (
    <section
      className="promo-section"
      aria-label="Aha Bazaar promotions"
      aria-roledescription="carousel"
      onMouseEnter={() => setIsInteractionPaused(true)}
      onMouseLeave={() => setIsInteractionPaused(false)}
      onFocusCapture={() => setIsInteractionPaused(true)}
      onBlurCapture={handleBlur}
    >
      <div className="promo-slide-media">
        <a
          className="promo-slide-link"
          href={href}
          aria-label={linkLabel}
        >
          <img
            className="promo-slide-image"
            src={activeSlide.promotionalImageUrl}
            alt={`${activeSlide.name} promotion`}
          />
        </a>
        <div className="promo-copy">
          {(activeSlide.offerLabel || activeSlide.name) && (
            <p className="section-kicker">
              {activeSlide.offerLabel || activeSlide.name}
            </p>
          )}
          <h2>{activeSlide.heroTitle}</h2>
          {activeSlide.heroSubtitle && <p>{activeSlide.heroSubtitle}</p>}
          <a className="button button-light" href={href}>
            {linkLabel} <ArrowRight size={17} aria-hidden="true" />
          </a>
        </div>
        {slides.length > 1 && (
          <div className="promo-slide-controls">
            <button
              className="promo-slide-control promo-slide-previous"
              type="button"
              aria-label="Previous promotion"
              onClick={() => moveSlide(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              className="promo-slide-control promo-slide-next"
              type="button"
              aria-label="Next promotion"
              onClick={() => moveSlide(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <div className="promo-slide-pagination">
              {slides.map((slide, index) => (
                <button
                  key={slide.id}
                  className={`promo-slide-dot${index === activeIndex % slides.length ? ' is-active' : ''}`}
                  type="button"
                  aria-label={`Show promotion ${index + 1}: ${slide.name}`}
                  aria-pressed={index === activeIndex % slides.length}
                  onClick={() => setActiveIndex(index)}
                />
              ))}
            </div>
            {!prefersReducedMotion && (
              <button
                className="promo-slide-control promo-slide-toggle"
                type="button"
                aria-label={isPaused ? 'Play automatic promotions' : 'Pause automatic promotions'}
                onClick={() => setIsPaused((paused) => !paused)}
              >
                {isPaused ? (
                  <Play size={16} aria-hidden="true" />
                ) : (
                  <Pause size={16} aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export default PromoCarousel
