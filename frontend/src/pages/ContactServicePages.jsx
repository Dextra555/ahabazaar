import { useState } from 'react'
import {
  ArrowRight,
  Bike,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  CreditCard,
  Handshake,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  ShoppingBasket,
  Store,
  Truck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import CustomerLayout from '../components/CustomerLayout.jsx'
import './ContactServicePages.css'

const contactEmail = 'enquiries@ahabazaar.co.uk'
const contactPhone = '+44 1621 502281'
const contactAddress =
  'Unit 6, Langford Hall Estate, Witham Road, Langford, Maldon CM9 4ST'
const contactMapUrl = 'https://goo.gl/maps/bp336k88X5jH2DUF6'

function ContactBreadcrumbs({ current }) {
  return (
    <nav className="contact-breadcrumbs" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      <ChevronRight size={14} aria-hidden="true" />
      <Link to="/contact-us">Contact Us</Link>
      {current && (
        <>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">{current}</span>
        </>
      )}
    </nav>
  )
}

function ContactSubpage({ eyebrow, title, description, children, variant = '' }) {
  return (
    <CustomerLayout>
      <main className={`store-page page-shell contact-subpage ${variant}`}>
        <ContactBreadcrumbs current={title} />
        <header className="contact-subpage-hero">
          <p className="contact-section-kicker">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        {children}
      </main>
    </CustomerLayout>
  )
}

function ContactInformation() {
  return (
    <section className="contact-information" aria-labelledby="contact-information-title">
      <div className="contact-information-heading">
        <span className="contact-info-mark" aria-hidden="true"><CircleHelp size={20} /></span>
        <div>
          <h2 id="contact-information-title">Contact our team</h2>
          <p>Reach us using the details below.</p>
        </div>
      </div>
      <a className="contact-info-card" href={`mailto:${contactEmail}`}>
        <span className="contact-info-icon" aria-hidden="true"><Mail size={18} /></span>
        <span><small>Email</small><strong>{contactEmail}</strong></span>
        <ArrowRight size={15} aria-hidden="true" />
      </a>
      <a className="contact-info-card" href={`tel:${contactPhone.replace(/\s/g, '')}`}>
        <span className="contact-info-icon" aria-hidden="true"><Phone size={18} /></span>
        <span><small>Phone</small><strong>{contactPhone}</strong></span>
        <ArrowRight size={15} aria-hidden="true" />
      </a>
      <a
        className="contact-info-card contact-info-address"
        href={contactMapUrl}
        target="_blank"
        rel="noreferrer"
      >
        <span className="contact-info-icon" aria-hidden="true"><MapPin size={18} /></span>
        <span>
          <small>Business address</small>
          <strong>{contactAddress}</strong>
          <em>View map</em>
        </span>
        <ArrowRight size={15} aria-hidden="true" />
      </a>
      <a className="contact-info-whatsapp" href="https://wa.me/447930372434" target="_blank" rel="noreferrer">
        Prefer WhatsApp? Chat with our team <ArrowRight size={15} aria-hidden="true" />
      </a>
    </section>
  )
}

function EnquiryForm({ title, intro, subject, fields, submitLabel }) {
  const [formError, setFormError] = useState('')
  const [emailDraft, setEmailDraft] = useState('')

  function prepareEmailDraft(event) {
    event.preventDefault()
    setFormError('')
    setEmailDraft('')

    const form = event.currentTarget
    if (!form.reportValidity()) return

    const formData = new FormData(form)
    const values = fields.map((field) => ({
      ...field,
      value: String(formData.get(field.name) || '').trim(),
    }))
    if (values.some((field) => field.required && !field.value)) {
      setFormError('Please complete each required field before continuing.')
      return
    }

    const subjectValue = values.find((field) => field.name === 'subject')?.value
    const emailSubject = subjectValue ? `${subject}: ${subjectValue}` : subject
    const emailBody = values
      .map((field) => `${field.label}: ${field.value || 'Not provided'}`)
      .join('\n')

    setEmailDraft(
      `mailto:${contactEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`,
    )
  }

  return (
    <section className="contact-form-panel">
      <div className="contact-form-panel-heading">
        <span className="contact-form-panel-icon" aria-hidden="true"><Mail size={19} /></span>
        <div>
          <h2>{title}</h2>
          <p>{intro}</p>
        </div>
      </div>
      <p className="contact-required-note">Fields marked <span>*</span> are required.</p>
      <form
        className="contact-enquiry-form"
        onChange={() => {
          setEmailDraft('')
          setFormError('')
        }}
        onSubmit={prepareEmailDraft}
      >
        <div className="contact-form-fields">
          {fields.map((field) => {
            const fieldId = `contact-${field.name}`
            const fieldClass = `contact-field${field.fullWidth ? ' contact-field-full' : ''}`
            const label = (
              <>
                {field.label}
                {field.required && <span className="contact-required-star" aria-hidden="true"> *</span>}
              </>
            )

            if (field.type === 'textarea') {
              return (
                <label className={fieldClass} htmlFor={fieldId} key={field.name}>
                  {label}
                  <textarea
                    id={fieldId}
                    name={field.name}
                    rows={5}
                    maxLength={field.maxLength || 5000}
                    placeholder={field.placeholder}
                    required={field.required}
                  />
                </label>
              )
            }

            if (field.type === 'select') {
              return (
                <label className={fieldClass} htmlFor={fieldId} key={field.name}>
                  {label}
                  <select id={fieldId} name={field.name} required={field.required} defaultValue="">
                    <option value="" disabled>Select a business type</option>
                    {field.options.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </label>
              )
            }

            return (
              <label className={fieldClass} htmlFor={fieldId} key={field.name}>
                {label}
                <input
                  id={fieldId}
                  name={field.name}
                  type={field.type || 'text'}
                  autoComplete={field.autoComplete}
                  maxLength={field.maxLength || 191}
                  placeholder={field.placeholder}
                  required={field.required}
                />
              </label>
            )
          })}
        </div>

        {formError && <p className="contact-form-error" role="alert">{formError}</p>}
        {emailDraft ? (
          <div className="contact-form-next-step" role="status">
            <p>
              Your enquiry is ready. Open your email app and send it to complete
              your message.
            </p>
            <a className="button button-green" href={emailDraft}>
              <Mail size={16} aria-hidden="true" /> Open your email app
            </a>
          </div>
        ) : (
          <button className="button button-green contact-form-submit" type="submit">
            {submitLabel} <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
        <p className="contact-form-disclaimer">
          This form prepares an email draft on your device. Your enquiry is sent
          only when you send it from your email app.
        </p>
      </form>
    </section>
  )
}

const supportFields = [
  { name: 'name', label: 'Name', autoComplete: 'name', required: true, maxLength: 150, placeholder: 'Your name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', required: true, placeholder: 'you@example.com' },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel', maxLength: 32, placeholder: '+44 (optional)' },
  { name: 'subject', label: 'Subject', required: true, maxLength: 150, placeholder: 'What can we help with?' },
  { name: 'message', label: 'Message', type: 'textarea', required: true, fullWidth: true, placeholder: 'Tell us about your enquiry...' },
]

function SupportTopicCard({ icon: Icon, title, description, to, linkText }) {
  return (
    <article className="support-topic-card">
      <span className="support-topic-icon" aria-hidden="true"><Icon size={20} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      <Link to={to}>{linkText} <ArrowRight size={14} aria-hidden="true" /></Link>
    </article>
  )
}

const supportFaqs = [
  {
    question: 'Where can I check the status of my order?',
    answer: <>Sign in and visit <Link to="/account/orders">Your orders</Link> to review your order details. If you still need help, include your order number in your message.</>,
  },
  {
    question: 'I have a question about a payment or refund. What should I do?',
    answer: <>Contact us with your order number and a short description of the issue. For returns and refund guidance, see our <a href="https://www.ahabazaar.co.uk/returns-policy/" target="_blank" rel="noreferrer">returns policy</a>.</>,
  },
  {
    question: 'Where can I find more information about a product?',
    answer: 'Check the product page for the latest available description and details. If you need clarification, tell us the product name or share its link in your message.',
  },
  {
    question: 'How do I ask about delivery?',
    answer: <>For delivery guidance, start with our <a href="https://www.ahabazaar.co.uk/delivery-information/" target="_blank" rel="noreferrer">delivery information</a>. For a question about a specific order, include its order number when you contact us.</>,
  },
]

function HelpSupportPage() {
  return (
    <ContactSubpage
      eyebrow="CUSTOMER CARE"
      title="Help & Support"
      description="Questions about shopping with Aha Bazaar? Find a useful starting point or send our team a message."
      variant="contact-support-page"
    >
      <section className="support-topics" aria-labelledby="support-topics-title">
        <div className="contact-section-heading">
          <div>
            <p className="contact-section-kicker">HERE FOR THE DETAILS</p>
            <h2 id="support-topics-title">What can we help with?</h2>
          </div>
        </div>
        <div className="support-topic-grid">
          <SupportTopicCard
            icon={PackageCheck}
            title="Orders & delivery"
            description="Find your order details or ask us about a delivery."
            to="/account/orders"
            linkText="View your orders"
          />
          <SupportTopicCard
            icon={CreditCard}
            title="Payments & refunds"
            description="Get guidance on a payment, refund or return."
            to="/contact-us/help-support#contact-form"
            linkText="Ask for assistance"
          />
          <SupportTopicCard
            icon={ShoppingBasket}
            title="Products & shopping"
            description="Ask a question about a product or placing an order."
            to="/products"
            linkText="Browse products"
          />
        </div>
      </section>

      <div className="contact-support-layout">
        <div className="contact-support-main">
          <section className="contact-faq" aria-labelledby="contact-faq-title">
            <div className="contact-section-heading">
              <div>
                <p className="contact-section-kicker">QUICK ANSWERS</p>
                <h2 id="contact-faq-title">Frequently asked questions</h2>
              </div>
            </div>
            <div className="contact-faq-list">
              {supportFaqs.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}<ChevronRight size={17} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>

          <div id="contact-form">
            <EnquiryForm
              title="Send us a message"
              intro="Share a few details so we can understand your question."
              subject="Customer support enquiry"
              fields={supportFields}
              submitLabel="Prepare support email"
            />
          </div>
        </div>
        <ContactInformation />
      </div>
    </ContactSubpage>
  )
}

const partnerFields = [
  { name: 'businessName', label: 'Business Name', required: true, maxLength: 150, placeholder: 'Your business name' },
  { name: 'contactPerson', label: 'Contact Person', required: true, maxLength: 150, autoComplete: 'name', placeholder: 'Your full name' },
  { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email', placeholder: 'you@business.com' },
  { name: 'phone', label: 'Phone', type: 'tel', required: true, autoComplete: 'tel', maxLength: 32, placeholder: '+44' },
  {
    name: 'businessType',
    label: 'Business Type',
    type: 'select',
    required: true,
    options: ['Brand or manufacturer', 'Wholesaler or distributor', 'Independent seller', 'Other'],
  },
  { name: 'message', label: 'Message', type: 'textarea', required: true, fullWidth: true, placeholder: 'Tell us about your business and what you have in mind...' },
]

const partnerBenefits = [
  {
    icon: Store,
    title: 'Showcase your range',
    description: 'Introduce your brand and products to shoppers browsing Aha Bazaar.',
  },
  {
    icon: ShoppingBasket,
    title: 'Reach UK shoppers',
    description: 'Explore how your products could fit into a UK-focused grocery and home collection.',
  },
  {
    icon: Mail,
    title: 'Start a conversation',
    description: 'Share your goals and product details directly with our team.',
  },
]

function PartnerWithUsPage() {
  return (
    <ContactSubpage
      eyebrow="GROW WITH AHA BAZAAR"
      title="Become an Aha Bazaar Partner"
      description="We’re always interested in hearing from brands, makers and businesses with products that bring a little more of home closer."
      variant="contact-partner-page"
    >
      <section className="contact-benefits" aria-labelledby="partner-benefits-title">
        <div className="contact-section-heading">
          <div>
            <p className="contact-section-kicker">BUILT AROUND GOOD FIT</p>
            <h2 id="partner-benefits-title">Let’s explore what we can create together</h2>
          </div>
          <p>Tell us about your business, products and partnership goals.</p>
        </div>
        <div className="contact-benefit-grid">
          {partnerBenefits.map(({ icon: Icon, title, description }) => (
            <article className="contact-benefit-card" key={title}>
              <span className="contact-benefit-icon" aria-hidden="true"><Icon size={21} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <div className="contact-enquiry-layout">
        <aside className="contact-enquiry-aside">
          <span className="contact-aside-icon" aria-hidden="true"><Handshake size={23} /></span>
          <p className="contact-section-kicker">PARTNERSHIP ENQUIRIES</p>
          <h2>Tell us your story.</h2>
          <p>
            Use the form to introduce your business, share the kind of products
            you offer and let us know what partnership you have in mind.
          </p>
          <div className="contact-aside-check"><Check size={16} /> Brand and product enquiries</div>
          <div className="contact-aside-check"><Check size={16} /> Wholesale and distribution conversations</div>
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
        </aside>
        <EnquiryForm
          title="Partner enquiry"
          intro="We’ll prepare your enquiry in your email app."
          subject="Aha Bazaar partnership enquiry"
          fields={partnerFields}
          submitLabel="Prepare partner enquiry"
        />
      </div>
    </ContactSubpage>
  )
}

const deliveryFields = [
  { name: 'fullName', label: 'Full Name', required: true, maxLength: 150, autoComplete: 'name', placeholder: 'Your full name' },
  { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email', placeholder: 'you@example.com' },
  { name: 'phone', label: 'Phone', type: 'tel', required: true, autoComplete: 'tel', maxLength: 32, placeholder: '+44' },
  { name: 'city', label: 'City', required: true, maxLength: 100, autoComplete: 'address-level2', placeholder: 'Your city or area' },
  { name: 'message', label: 'Message', type: 'textarea', required: true, fullWidth: true, placeholder: 'Tell us about your location, availability or experience...' },
]

const deliveryBenefits = [
  {
    icon: MapPin,
    title: 'Local-area focus',
    description: 'Tell us where you’re based and which areas you’re interested in covering.',
  },
  {
    icon: Clock3,
    title: 'Discuss availability',
    description: 'Share when you may be available so the team can understand your interest.',
  },
  {
    icon: Truck,
    title: 'Clear next steps',
    description: 'Ask about the requirements and details involved in delivery work.',
  },
]

function DeliveryPartnerPage() {
  return (
    <ContactSubpage
      eyebrow="DELIVERY PARTNER ENQUIRIES"
      title="Join Our Delivery Network"
      description="Interested in helping deliver Aha Bazaar orders? Tell us a little about yourself and your area to start a conversation with our team."
      variant="contact-delivery-page"
    >
      <section className="contact-benefits" aria-labelledby="delivery-benefits-title">
        <div className="contact-section-heading">
          <div>
            <p className="contact-section-kicker">DELIVER WITH CARE</p>
            <h2 id="delivery-benefits-title">A good place to start</h2>
          </div>
          <p>Share what matters to you and ask about current requirements.</p>
        </div>
        <div className="contact-benefit-grid">
          {deliveryBenefits.map(({ icon: Icon, title, description }) => (
            <article className="contact-benefit-card" key={title}>
              <span className="contact-benefit-icon" aria-hidden="true"><Icon size={21} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <div className="contact-enquiry-layout">
        <aside className="contact-enquiry-aside contact-delivery-aside">
          <span className="contact-aside-icon" aria-hidden="true"><Bike size={23} /></span>
          <p className="contact-section-kicker">A FEW USEFUL DETAILS</p>
          <h2>Let’s get to know you.</h2>
          <p>
            Include your city, the areas you can reach and anything you’d like
            us to know about your delivery experience.
          </p>
          <div className="contact-aside-check"><Check size={16} /> Your location and preferred area</div>
          <div className="contact-aside-check"><Check size={16} /> Your availability and questions</div>
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
        </aside>
        <EnquiryForm
          title="Delivery partner enquiry"
          intro="Share your contact details and we’ll prepare your email enquiry."
          subject="Aha Bazaar delivery partner enquiry"
          fields={deliveryFields}
          submitLabel="Prepare delivery enquiry"
        />
      </div>
    </ContactSubpage>
  )
}

export {
  DeliveryPartnerPage,
  HelpSupportPage,
  PartnerWithUsPage,
}
