"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

// Clerk keeps a readable "__client_uat" cookie (optionally with a suffix): "0" or missing when
// signed out, a timestamp when signed in. Reading it avoids loading Clerk on public pages.
function signedIn() {
  return document.cookie.split(/;\s*/).some((c) => {
    const [name, value] = c.split("=");
    return /^__client_uat(_.+)?$/.test(name) && !!value && value !== "0";
  });
}

/** "Sign in", or "My account" (→ dashboard for staff, workers' portal for everyone else). */
export default function NavAccount({ className }: { className?: string }) {
  const isIn = useSyncExternalStore(
    () => () => {},
    signedIn,
    () => false
  );
  return (
    <Link
      href={isIn ? "/account" : "/workers/login?next=account"}
      // Signed in: fetch the "Opening your account…" screen ahead, so it shows on the click.
      prefetch={isIn ? null : false}
      className={cn("rounded-full px-3 py-2 text-sm font-medium transition-colors", className)}
    >
      {isIn ? "My account" : "Sign in"}
    </Link>
  );
}
