import { useEffect, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

const slides = [
  {
    id: 'cookware',
    eyebrow: 'EVERYTHING YOUR KITCHEN NEEDS',
    title: 'Your kitchen. Your way.',
    description:
      'From prep to serve, discover essentials for every day.',
    image: '/images/37e6fbad-812f-40c4-9572-39865a77eab9.png',
    imageAlt:
      'Everything your kitchen needs. Your kitchen. Your way. From prep to serve, discover essentials for every day.',
    href: '#kitchen-appliances',
    linkLabel: 'Shop kitchen essentials',
    imageContainsCopy: true,
  },
  {
    id: 'pantry',
    eyebrow: 'GOOD FOOD, GATHERED WELL',
    title: 'Bring a little more flavour home.',
    description:
      'Discover pantry favourites and ingredients for the meals you love.',
    image: '/images/pantry-market-banner.svg',
    imageAlt: 'Illustration of pantry jars, spices, herbs and fresh produce',
    href: '#daily-essentials',
    linkLabel: 'Shop pantry essentials',
    imageContainsCopy: false,
  },
]

function PromoCarousel() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isInteractionPaused, setIsInteractionPaused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const activeSlide = slides[activeIndex]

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
    if (prefersReducedMotion || isPaused || isInteractionPaused) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      setActiveIndex((currentIndex) => (currentIndex + 1) % slides.length)
    }, 6500)

    return () => window.clearInterval(intervalId)
  }, [isInteractionPaused, isPaused, prefersReducedMotion])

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

  return (
    <section
      className={`promo-section${activeSlide.imageContainsCopy ? ' has-image-copy' : ''}`}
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
          href={activeSlide.href}
          aria-label={activeSlide.linkLabel}
        >
          <img
            key={activeSlide.id}
            className="promo-slide-image"
            src={activeSlide.image}
            alt={activeSlide.imageAlt}
          />
        </a>
        <div className="promo-copy" key={`${activeSlide.id}-copy`}>
          <p className="section-kicker">{activeSlide.eyebrow}</p>
          <h2>{activeSlide.title}</h2>
          <p>{activeSlide.description}</p>
          <a className="button button-light" href={activeSlide.href}>
            {activeSlide.linkLabel} <ArrowRight size={17} aria-hidden="true" />
          </a>
        </div>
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
                className={`promo-slide-dot${index === activeIndex ? ' is-active' : ''}`}
                type="button"
                aria-label={`Show promotion ${index + 1}: ${slide.title}`}
                aria-pressed={index === activeIndex}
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
      </div>
    </section>
  )
}

export default PromoCarousel
