import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { Link } from 'react-router-dom'

const HOME_BANNERS = [
  {
    src: '/images/37e6fbad-812f-40c4-9572-39865a77eab9.png',
    alt: 'Aha Bazaar seasonal banner',
  },
  {
    src: '/images/banner.png',
    alt: 'Aha Bazaar banner',
  },
]

function HomeBannerCarousel({ banners = HOME_BANNERS }) {
  const slides = banners.filter((banner) => banner?.src)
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
    }, 6000)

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

  return (
    <section
      className="promo-section home-banner-carousel"
      aria-label="Featured promotions"
      aria-roledescription="carousel"
      onMouseEnter={() => setIsInteractionPaused(true)}
      onMouseLeave={() => setIsInteractionPaused(false)}
      onFocusCapture={() => setIsInteractionPaused(true)}
      onBlurCapture={handleBlur}
    >
      <div className="promo-slide-media">
        <Link
          className="promo-slide-link"
          to={activeSlide.href || '/products'}
          aria-label={activeSlide.linkLabel || 'Shop featured products'}
        >
          <picture>
            {activeSlide.mobileSrc && (
              <source media="(max-width: 760px)" srcSet={activeSlide.mobileSrc} />
            )}
            <img
              className="promo-slide-image"
              src={activeSlide.src}
              alt={activeSlide.alt || ''}
            />
          </picture>
        </Link>
        {slides.length > 1 && (
          <div className="promo-slide-controls">
            <button
              className="promo-slide-control promo-slide-previous"
              type="button"
              aria-label="Previous banner"
              onClick={() => moveSlide(-1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              className="promo-slide-control promo-slide-next"
              type="button"
              aria-label="Next banner"
              onClick={() => moveSlide(1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <div className="promo-slide-pagination">
              {slides.map((slide, index) => (
                <button
                  key={`${slide.src}-${index}`}
                  className={`promo-slide-dot${index === activeIndex % slides.length ? ' is-active' : ''}`}
                  type="button"
                  aria-label={`Show banner ${index + 1}`}
                  aria-pressed={index === activeIndex % slides.length}
                  onClick={() => setActiveIndex(index)}
                />
              ))}
            </div>
            {!prefersReducedMotion && (
              <button
                className="promo-slide-control promo-slide-toggle"
                type="button"
                aria-label={isPaused ? 'Play automatic banners' : 'Pause automatic banners'}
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

export default HomeBannerCarousel
