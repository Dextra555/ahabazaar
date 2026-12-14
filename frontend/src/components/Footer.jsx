import { ArrowRight, Mail, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <a className="footer-brand" href="/" aria-label="Aha Bazaar home">
            <img
              src="/images/Aha-Bazaar-white-1.webp"
              alt="Aha Bazaar — Bringing home closer"
              loading="lazy"
            />
          </a>
          <p>
            Bringing the tastes, traditions and little comforts of home closer
            to you.
          </p>
          <div className="footer-socials" aria-label="Contact options">
            <a
              href="https://wa.me/447930372434"
              aria-label="Chat with Aha Bazaar on WhatsApp"
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={18} />
            </a>
          </div>
        </div>

        <div className="footer-links">
          <h2>Explore</h2>
          <a href="#top-categories">Shop categories</a>
          <a href="#sale">Featured offers</a>
          <a href="#seasonal-edit">Seasonal edit</a>
          <a href="#latest-arrivals">New arrivals</a>
        </div>

        <div className="footer-links">
          <h2>Contact Us</h2>
          <Link to="/contact-us/help-support">Help &amp; Support</Link>
          <Link to="/contact-us/partner-with-us">Partner with Us</Link>
          <Link to="/contact-us/delivery-partner">Delivery Partner</Link>
          <a href="https://www.ahabazaar.co.uk/delivery-information/" target="_blank" rel="noreferrer">
            Delivery information
          </a>
          <a href="https://www.ahabazaar.co.uk/returns-policy/" target="_blank" rel="noreferrer">
            Returns
          </a>
        </div>

        <div className="footer-contact">
          <h2>Here to help</h2>
          <p>Need a hand? Our customer care team is happy to help.</p>
          <Link to="/contact-us">
            <Mail size={17} aria-hidden="true" /> Get in touch
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <a href="https://wa.me/447930372434" target="_blank" rel="noreferrer">
            <MessageCircle size={17} aria-hidden="true" /> Chat with us
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="footer-trust-row">
        <span>🔒 Secure checkout</span>
        <span>🚚 Tracked UK delivery</span>
        <span>↩️ Easy returns</span>
        <span>🇬🇧 UK-based team</span>
      </div>

      <div className="footer-bottom">
        <span>© Aha Bazaar</span>
        <span>Bringing home closer</span>
      </div>
    </footer>
  )
}

export default Footer
