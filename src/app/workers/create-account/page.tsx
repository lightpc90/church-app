import { SignUp } from "@clerk/nextjs";
import WorkersShell from "@/components/workers/WorkersShell";
import { SignInSkeleton } from "@/components/workers/WorkersSkeleton";

export const metadata = { title: "Create a Workers' Account" };

export default function Page() {
  return (
    <WorkersShell>
      <h1 className="mb-6 font-display text-4xl font-medium text-ink">Glad to have you</h1>
      {/* The reverse also happens: Google signs in someone who already has an account. /workers sorts them out. */}
      <SignUp
        fallback={<SignInSkeleton />}
        routing="hash"
        forceRedirectUrl="/workers/register"
        signInForceRedirectUrl="/workers"
        signInUrl="/workers/login"
      />
    </WorkersShell>
  );
}
