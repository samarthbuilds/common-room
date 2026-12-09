export default function PostSkeleton({ count = 3 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading campus posts">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-full bg-slate-200" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 rounded bg-slate-200" />
                <div className="h-3 w-20 rounded bg-slate-100" />
              </div>
            </div>
            <div className="flex gap-1.5">
              <div className="h-5 w-16 rounded-full bg-slate-200" />
              <div className="h-5 w-14 rounded-full bg-slate-100" />
            </div>
          </div>

          <div className="mt-4 h-5 w-3/4 rounded bg-slate-200" />
          <div className="mt-2.5 space-y-1.5">
            <div className="h-3.5 w-full rounded bg-slate-100" />
            <div className="h-3.5 w-5/6 rounded bg-slate-100" />
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="h-7 w-24 rounded-xl bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  )
}
