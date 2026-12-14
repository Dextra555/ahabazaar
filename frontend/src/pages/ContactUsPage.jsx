import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  CircleHelp,
  Handshake,
  PackageCheck,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import CustomerLayout from '../components/CustomerLayout.jsx'
import './ContactUsPage.css'

const serviceCards = [
  {
    title: 'Help & Support',
    description:
      'Get help with an order, payment, product details or anything else we can assist with.',
    to: '/contact-us/help-support',
    icon: CircleHelp,
    tone: 'support',
    link: 'Visit Help & Support',
  },
  {
    title: 'Partner with Us',
    description:
      'Tell us about your brand or business and explore working together with Aha Bazaar.',
    to: '/contact-us/partner-with-us',
    icon: Handshake,
    tone: 'partner',
    link: 'Explore partnerships',
  },
  {
    title: 'Delivery Partner',
    description:
      'Interested in delivering with us? Share a few details and start a conversation.',
    to: '/contact-us/delivery-partner',
    icon: Bike,
    tone: 'delivery',
    link: 'Join the network',
  },
]

function ContactUsPage() {
  return (
    <CustomerLayout>
      <main className="store-page page-shell contact-hub">
        <nav className="contact-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Contact Us</span>
        </nav>

        <section className="contact-hub-hero">
          <div className="contact-hub-copy">
            <p className="contact-hub-eyebrow">
              <Sparkles size={15} aria-hidden="true" />
              AHA BAZAAR CUSTOMER CARE
            </p>
            <h1>We’re Here to Help</h1>
            <p className="contact-hub-intro">
              Bringing home closer means being here when you need us. Choose a
              topic below and we’ll help you find the right next step.
            </p>
            <Link className="contact-hub-cta" to="/contact-us/help-support">
              Visit Help &amp; Support
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <p className="contact-hub-footnote">
              Questions about an order, a product, or working with us? Start here.
            </p>
          </div>

          <div className="contact-hub-art" aria-hidden="true">
            <div className="contact-hub-orbit contact-hub-orbit-outer" />
            <div className="contact-hub-orbit contact-hub-orbit-inner" />
            <div className="contact-hub-center">
              <span className="contact-hub-center-icon"><PackageCheck size={37} /></span>
              <span>Home, a little closer</span>
            </div>
            <span className="contact-hub-float contact-hub-float-one"><CircleHelp size={20} /></span>
            <span className="contact-hub-float contact-hub-float-two"><Handshake size={20} /></span>
            <span className="contact-hub-float contact-hub-float-three"><Bike size={20} /></span>
            <span className="contact-hub-art-caption">Here for every part of your journey</span>
          </div>
        </section>

        <section className="contact-services" aria-labelledby="contact-services-title">
          <div className="contact-section-heading">
            <div>
              <p className="contact-section-kicker">HOW CAN WE HELP?</p>
              <h2 id="contact-services-title">Choose your next step</h2>
            </div>
            <p>
              Whether you’re shopping with us or interested in joining our
              community, we’ll point you in the right direction.
            </p>
          </div>

          <div className="contact-service-grid">
            {serviceCards.map(({ title, description, to, icon: Icon, tone, link }, index) => (
              <Link
                className={`contact-service-card contact-service-${tone}`}
                key={to}
                to={to}
              >
                <span className="contact-service-icon"><Icon size={24} aria-hidden="true" /></span>
                <span className="contact-service-card-content">
                  <span className="contact-service-title">{title}</span>
                  <span className="contact-service-description">{description}</span>
                  <span className="contact-service-link">
                    {link} <ArrowUpRight size={17} aria-hidden="true" />
                  </span>
                </span>
                <span className="contact-service-number" aria-hidden="true">
                  0{index + 1}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="contact-hub-bottom">
          <span className="contact-hub-bottom-icon" aria-hidden="true">
            <PackageCheck size={21} />
          </span>
          <p>Looking for something for home?</p>
          <Link to="/products">
            Explore Aha Bazaar <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </main>
    </CustomerLayout>
  )
}

export default ContactUsPage
