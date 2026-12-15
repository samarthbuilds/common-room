import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const TONE_META = {
  success: {
    container: 'border-emerald-200 bg-white text-slate-900 shadow-lg shadow-emerald-950/5',
    iconWrap: 'bg-emerald-50 text-emerald-600',
    Icon: CheckCircle2,
  },
  info: {
    container: 'border-indigo-200 bg-white text-slate-900 shadow-lg shadow-indigo-950/5',
    iconWrap: 'bg-indigo-50 text-indigo-600',
    Icon: Info,
  },
  error: {
    container: 'border-rose-200 bg-white text-slate-900 shadow-lg shadow-rose-950/5',
    iconWrap: 'bg-rose-50 text-rose-600',
    Icon: AlertCircle,
  },
}

export default function ToastBanner({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-full sm:max-w-sm"
    >
      {toasts.map((toast) => {
        const meta = TONE_META[toast.tone] || TONE_META.success
        const Icon = meta.Icon

        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`animate-feed-enter pointer-events-auto flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${meta.container}`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.iconWrap}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-slate-800 sm:text-sm">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => onDismiss?.(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
