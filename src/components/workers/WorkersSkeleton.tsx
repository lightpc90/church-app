import { LoadingRegion, Skeleton } from "@/components/site/Skeleton";

/** Placeholder for the content panel of WorkersShell: heading, a card, then a second one. */
export function WorkersSkeleton() {
  return (
    <LoadingRegion label="Loading…" className="space-y-6">
      <Skeleton className="h-3 w-32" />
      <Skeleton className="h-10 w-64 max-w-full" />
      <Skeleton className="h-44 rounded-3xl" />
      <Skeleton className="h-36 rounded-3xl" />
    </LoadingRegion>
  );
}

/** Placeholder for Clerk's sign-in and sign-up box while its code downloads. */
export function SignInSkeleton() {
  return (
    <LoadingRegion label="Loading the sign-in form…" className="space-y-5 rounded-2xl border border-line bg-white p-8 shadow-soft">
      <Skeleton className="mx-auto h-6 w-44" />
      <Skeleton className="h-10" />
      <Skeleton className="h-px" />
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10" />
    </LoadingRegion>
  );
}
