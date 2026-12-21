import WorkersShell from "@/components/workers/WorkersShell";
import { WorkersSkeleton } from "@/components/workers/WorkersSkeleton";

/** For the portal pages that look the worker up first. Sign-in and the old redirect links sit outside this group. */
export default function Loading() {
  return (
    <WorkersShell>
      <WorkersSkeleton />
    </WorkersShell>
  );
}
