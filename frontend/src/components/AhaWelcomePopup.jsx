import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, X } from 'lucide-react'
import { getCountries, getCountryCallingCode } from 'libphonenumber-js'
import * as CountryFlags from 'country-flag-icons/react/3x2'
import { useNavigate } from 'react-router-dom'
import { useCustomerSession } from '../context/CustomerSessionContext.jsx'

const popupKey = 'aha-welcome-popup-dismissed'
const phoneKey = 'aha-delivery-phone'
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })
const countries = getCountries()
  .map((code) => ({
    code,
    name: countryNames.of(code) || code,
    callingCode: getCountryCallingCode(code),
    flag: String.fromCodePoint(
      ...code.split('').map((character) => 127397 + character.charCodeAt(0)),
    ),
  }))
  .sort((first, second) => first.name.localeCompare(second.name))

function AhaWelcomePopup({ suppress = false }) {
  const navigate = useNavigate()
  const { customer } = useCustomerSession()
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const [country, setCountry] = useState('IN')
  const CountryFlag = CountryFlags[country]
  const [open, setOpen] = useState(() =>
    !customer &&
    !suppress &&
    sessionStorage.getItem(popupKey) !== 'dismissed',
  )
  const [phone, setPhone] = useState(() =>
    localStorage.getItem(phoneKey) || '',
  )
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || suppress) return undefined

    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.setProperty('overflow', 'hidden')
    closeRef.current?.focus()

    function handleKey(event) {
      if (event.key === 'Escape') dismiss()

      if (event.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), a[href]',
        )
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

    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.setProperty('overflow', previousOverflow)
      window.removeEventListener('keydown', handleKey)
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [open, suppress])

  function dismiss() {
    sessionStorage.setItem(popupKey, 'dismissed')
    setOpen(false)
  }

  function continueShopping(event) {
    event.preventDefault()
    const digits = phone.replace(/\D/g, '')
    if (phone && (digits.length < 10 || digits.length > 15)) {
      setError('Enter a valid phone number.')
      return
    }

    if (digits) {
      localStorage.setItem(
        phoneKey,
        `+${getCountryCallingCode(country)} ${phone.trim()}`,
      )
    }
    dismiss()
  }

  if (!open || suppress) return null

  return (
    <div
      className="aha-welcome-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss()
      }}
    >
      <section
        ref={dialogRef}
        className="aha-welcome-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="aha-welcome-title"
        aria-describedby="aha-welcome-description"
      >
        <button
          ref={closeRef}
          className="aha-welcome-close"
          type="button"
          onClick={dismiss}
          aria-label="Close welcome popup"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div className="aha-welcome-art">
          <p>Aha Bazaar</p>
          <h2 id="aha-welcome-title">
            Home essentials
            <span>delivered with care</span>
          </h2>
          <div className="aha-welcome-illustration" aria-hidden="true">
            <svg viewBox="0 0 420 300" role="img">
              <path d="M56 260c58-75 134-105 236-79 28 7 48 25 62 50H56Z" fill="#dce7d8" />
              <circle cx="206" cy="106" r="58" fill="#273e31" />
              <circle cx="206" cy="96" r="39" fill="#e6ad82" />
              <path d="M169 90c9-39 60-59 79-18-23-4-39 5-79 18Z" fill="#2e302c" />
              <path d="M166 154c19-27 66-30 86 1l16 67H153l13-68Z" fill="#f7f1df" />
              <path d="M98 164c25-31 72-32 92 5l-19 83H76l22-88Z" fill="#9dcb85" />
              <path d="M294 146c-27-16-61-10-78 20l31 74h69l-22-94Z" fill="#f4c76b" />
              <path d="M104 202h210l-18 58H122l-18-58Z" fill="#f9f7ef" />
              <path d="M122 202l47-70 47 70H122Zm88 0 48-91 39 91h-87Z" fill="#e2b65f" />
              <path d="M178 132c15-12 34-12 50 0l-25 70-25-70Z" fill="#c98d42" />
              <path d="M114 245h191" stroke="#7ba36c" strokeWidth="6" strokeLinecap="round" />
              <circle cx="156" cy="220" r="15" fill="#fff" />
              <circle cx="220" cy="220" r="15" fill="#fff" />
              <path d="M143 220h26m38 0h26" stroke="#17352b" strokeWidth="4" strokeLinecap="round" />
              <rect x="235" y="205" width="54" height="36" rx="5" fill="#17352b" />
              <text x="262" y="229" fill="#fff" textAnchor="middle" fontSize="12" fontWeight="700">AHA</text>
            </svg>
          </div>
        </div>

        <div className="aha-welcome-form">
          <p className="aha-welcome-brand">AHA BAZAAR</p>
          <h2>Login to explore more</h2>
          <p id="aha-welcome-description" className="aha-welcome-subtitle">
            Add your mobile number for a smoother delivery experience.
          </p>

          <form onSubmit={continueShopping}>
            <div className="aha-phone-field">
              <span className="aha-phone-country-picker">
                <span className="aha-phone-code" aria-hidden="true">
                  {CountryFlag
                    ? <CountryFlag className="aha-phone-flag" />
                    : <span className="aha-phone-flag">{country}</span>}
                  +{getCountryCallingCode(country)}
                  <ChevronDown size={12} aria-hidden="true" />
                </span>
                <select
                  aria-label="Country calling code"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                >
                  {countries.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.flag} {item.name} (+{item.callingCode})
                    </option>
                  ))}
                </select>
              </span>
              <span className="aha-phone-divider" aria-hidden="true" />
              <span className="aha-phone-input-wrap">
                <span className="aha-phone-label">Phone number</span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value.replace(/[^\d\s()-]/g, ''))
                    setError('')
                  }}
                  placeholder="Enter phone number"
                  aria-label="Phone number"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'aha-phone-error' : undefined}
                />
              </span>
            </div>
            {error && (
              <p id="aha-phone-error" className="aha-phone-error" role="alert">
                {error}
              </p>
            )}

            <button className="aha-welcome-continue" type="submit">
              Continue <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>

          <p className="aha-welcome-terms">
            By continuing, you agree to our{' '}
            <a href="/#customer-care">Terms of Use</a>
            {' '}and{' '}
            <a href="/#customer-care">Privacy Policy</a>.
          </p>

          <button
            className="aha-welcome-account-link"
            type="button"
            onClick={() => {
              dismiss()
              navigate('/login')
            }}
          >
            Sign in with an existing account
          </button>
        </div>
      </section>
    </div>
  )
}

export default AhaWelcomePopup
