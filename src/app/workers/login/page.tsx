import { SignIn } from "@clerk/nextjs";
import WorkersShell from "@/components/workers/WorkersShell";

export const metadata = { title: "Workers' Sign In" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  // Only a fixed list of places to return to, so the link can't be used to send people elsewhere.
  const fromQr = (await searchParams).next === "attendance";
  return (
    <WorkersShell>
      <h1 className="mb-6 font-display text-4xl font-medium text-ink">Welcome back</h1>
      {fromQr && <p className="-mt-3 mb-6 text-stone">Sign in, and you&apos;ll go straight to Sunday check-in.</p>}
      <SignIn routing="hash" forceRedirectUrl={fromQr ? "/workers/attendance" : "/workers"} signUpUrl="/workers/create-account" />
    </WorkersShell>
  );
}
