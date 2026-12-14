import { useEffect, useState } from 'react'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../services/api.js'

const approvalStatuses = [
  { value: 'DRAFT', label: 'Draft', detail: 'Saved but not submitted for review.' },
  { value: 'PENDING', label: 'Pending', detail: 'Submitted and awaiting administrator review.' },
  { value: 'APPROVED', label: 'Approved', detail: 'Approved for the customer storefront.' },
  { value: 'REJECTED', label: 'Rejected', detail: 'Review the note and update your listing.' },
]

function messageOf(error) {
  return error instanceof Error ? error.message : 'Could not load product approval statuses.'
}

export default function VendorApproval() {
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all(
      approvalStatuses.map(async ({ value }) => {
        const query = new URLSearchParams({ approvalStatus: value, limit: '1' })
        const result = await apiRequest(`/vendor/products?${query}`)
        return [value, result.pagination.total]
      }),
    )
      .then((entries) => {
        if (active) setCounts(Object.fromEntries(entries))
      })
      .catch((requestError) => {
        if (active) setError(messageOf(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  return (
    <section className="vendor-approval">
      <div className="vendor-approval-intro">
        <div className="vendor-approval-icon"><ClipboardCheck size={23} /></div>
        <div>
          <p className="vendor-eyebrow">LISTING STATUS</p>
          <h2>Track your product reviews</h2>
          <p>Status totals are based on your current product listings.</p>
        </div>
      </div>
      {error && <p className="vendor-error" role="alert">{error}</p>}
      <div className="vendor-approval-grid">
        {approvalStatuses.map((status) => (
          <article className={`vendor-approval-card is-${status.value.toLowerCase()}`} key={status.value}>
            <div className="vendor-approval-card-heading">
              <span>{status.label}</span>
              <strong>{loading ? '—' : counts[status.value] ?? 0}</strong>
            </div>
            <p>{status.detail}</p>
            <Link to={`/vendor/products?approvalStatus=${status.value}`}>
              View products <ArrowRight size={15} />
            </Link>
          </article>
        ))}
      </div>
      <p className="vendor-approval-note">
        New listings begin as drafts. Submit a draft from My Products to request approval.
      </p>
    </section>
  )
}
