import { Hammer, HeartHandshake } from 'lucide-react'

export default function KarmaBadges({
  helperKarma = 0,
  builderKarma = 0,
  compact = false,
}) {
  const paddingClass = compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
  const iconClass = compact ? 'h-3 w-3' : 'h-3.5 w-3.5'

  return (
    <div
      className="inline-flex flex-wrap items-center gap-1.5"
      aria-label="Helper and Builder karma"
    >
      <span
        title="Helper Karma (earned by completing favors)"
        className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 font-medium text-amber-800 ${paddingClass}`}
      >
        <HeartHandshake className={iconClass} aria-hidden="true" />
        <span className="tabular-nums">{helperKarma ?? 0}</span>
        <span className="text-amber-700/90">Helper</span>
      </span>

      <span
        title="Builder Karma (earned by completing squads)"
        className={`inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 font-medium text-indigo-800 ${paddingClass}`}
      >
        <Hammer className={iconClass} aria-hidden="true" />
        <span className="tabular-nums">{builderKarma ?? 0}</span>
        <span className="text-indigo-700/90">Builder</span>
      </span>
    </div>
  )
}
