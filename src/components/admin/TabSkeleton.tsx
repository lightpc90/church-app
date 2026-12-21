import { LoadingRegion, Skeleton } from "@/components/site/Skeleton";

/** Placeholder for a dashboard tab's content: number cards for the overview, otherwise a panel of rows. */
export default function TabSkeleton({ cards = false }: { cards?: boolean }) {
  return (
    <LoadingRegion label="Loading this section…" className="space-y-6">
      {cards && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-32 space-y-3 rounded-3xl border border-line bg-white p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-16" />
            </div>
          ))}
        </div>
      )}
      <div className="space-y-4 rounded-3xl border border-line bg-white p-5 sm:p-6">
        <Skeleton className="h-10 w-64 max-w-full rounded-full" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10" />
        ))}
      </div>
    </LoadingRegion>
  );
}
