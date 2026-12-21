/**
 * Dashboard outline shown while its data loads. Sizes match TabLinks and the page so nothing jumps.
 * It sits in the (dashboard) group so the printable posters under /admin don't show it.
 */
export default function Loading() {
  return (
    <div className="min-h-dvh bg-ivory" role="status">
      <span className="sr-only">Loading the dashboard…</span>
      <div aria-hidden className="motion-safe:animate-pulse">
        <div className="fixed inset-y-0 left-0 w-20 bg-ink px-3 py-5 lg:w-72 lg:px-5">
          <div className="mx-auto mb-8 size-10 rounded-full bg-white/15 lg:mx-2" />
          <div className="space-y-3">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-9 rounded-2xl bg-white/8" />
            ))}
          </div>
        </div>
        <div className="pl-20 lg:pl-72">
          <div className="h-16 border-b border-line" />
          <div className="space-y-6 p-5 sm:p-8">
            <div className="h-9 w-48 max-w-full rounded-lg bg-line" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="h-32 rounded-3xl border border-line bg-white" />
              ))}
            </div>
            <div className="h-72 rounded-3xl border border-line bg-white" />
          </div>
        </div>
      </div>
    </div>
  );
}
