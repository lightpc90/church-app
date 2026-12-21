import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** One grey block of a loading placeholder. Give it the size of what it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-lg bg-line", className)} />;
}

/** Wraps placeholder blocks: they pulse gently, and screen readers hear `label` instead. */
export function LoadingRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden className={cn("motion-safe:animate-pulse", className)}>
        {children}
      </div>
    </div>
  );
}
