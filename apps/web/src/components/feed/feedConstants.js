export const FEED_TABS = [
  { id: 'all', label: 'All' },
  { id: 'favor', label: 'Favors' },
  { id: 'squad', label: 'Squads' },
  { id: 'notes', label: 'Notes' },
  { id: 'discussion', label: 'Discussions' },
]

export const CATEGORY_META = {
  favor: {
    label: 'Favor',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  squad: {
    label: 'Squad',
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
  notes: {
    label: 'Notes',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  discussion: {
    label: 'Discussion',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
  },
}

export const STATUS_META = {
  open: {
    label: 'Open',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  matched: {
    label: 'Matched',
    badgeClass: 'border-violet-200 bg-violet-50 text-violet-700',
  },
  resolved: {
    label: 'Resolved',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
  },
}

export function formatRelativeTime(isoDate) {
  if (!isoDate) return ''
  const timestamp = new Date(isoDate).getTime()
  if (Number.isNaN(timestamp)) return ''

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))
  if (diffSeconds < 60) return 'just now'
  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 7) return `${diffDays}d ago`

  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

export function getSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.toString()
      : null
  } catch {
    return null
  }
}
