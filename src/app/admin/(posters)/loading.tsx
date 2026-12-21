import { LoadingRegion, Skeleton } from "@/components/site/Skeleton";

/** Toolbar and an A4 sheet, while the QR codes are drawn. */
export default function Loading() {
  return (
    <div className="min-h-dvh bg-sand/60">
      <LoadingRegion label="Loading the poster…" className="mx-auto max-w-5xl px-5 py-6">
        <Skeleton className="mb-6 h-10 w-56 rounded-full" />
        <div className="mx-auto aspect-[210/297] w-full max-w-3xl bg-white shadow-soft" />
      </LoadingRegion>
    </div>
  );
}
