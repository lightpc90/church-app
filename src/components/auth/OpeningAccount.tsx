"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * "Opening your account…", then moves on to `to` when it's known. A server redirect() would leave the
 * page blank until the next one is ready; this message stays up instead.
 */
export default function OpeningAccount({ to }: { to?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (to) router.replace(to);
  }, [router, to]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ivory p-6 text-center">
      <Loader2 className="size-8 text-gold-deep motion-safe:animate-spin" aria-hidden />
      <p role="status" className="font-display text-2xl text-ink">
        Opening your account…
      </p>
      {to && (
        <noscript>
          <a href={to} className="font-semibold text-royal underline">
            Continue
          </a>
        </noscript>
      )}
    </div>
  );
}
