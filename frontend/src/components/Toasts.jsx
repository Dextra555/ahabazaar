import { Check, Info, X } from 'lucide-react'
import { useStore } from '../store.jsx'

export default function Toasts() {
  const { toasts } = useStore()

  if (toasts.length === 0) return null

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div className={`toast toast-${toast.tone || 'success'}`} key={toast.id}>
          {toast.tone === 'info' ? (
            <Info size={16} aria-hidden="true" />
          ) : (
            <Check size={16} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <X size={14} className="toast-x" aria-hidden="true" />
        </div>
      ))}
    </div>
  )
}
