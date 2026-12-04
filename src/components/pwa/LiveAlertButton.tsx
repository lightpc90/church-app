"use client";

import { useState } from "react";
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePushAlerts } from "./usePushAlerts";

/** "Tell me when we're live": web push for service alerts on this phone or computer. */
export default function LiveAlertButton({
  vapidPublicKey,
  invert = false,
  className,
}: {
  vapidPublicKey: string | null;
  /** Light text, for dark sections */
  invert?: boolean;
  className?: string;
}) {
  const { state, topics, busy, error, update } = usePushAlerts(vapidPublicKey);
  const [justTurnedOn, setJustTurnedOn] = useState(false);
  const on = topics.includes("live");

  if (state === "loading" || state === "unsupported") return null;

  const note = cn("text-sm", invert ? "text-white/70" : "text-stone");
  if (state === "ios-browser") {
    return (
      <p className={cn(note, className)}>
        <BellRing className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />
        Want an alert when we go live? Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, open the app
        from there and turn on live alerts.
      </p>
    );
  }
  if (state === "blocked") {
    return (
      <p className={cn(note, className)}>
        <BellOff className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />
        Notifications are blocked for this site. Allow them in your browser settings to get live alerts.
      </p>
    );
  }

  return (
    <div className={className}>
      <button
        type="button"
        disabled={busy}
        aria-pressed={on}
        onClick={async () => {
          const ok = await update({ live: !on });
          setJustTurnedOn(ok && !on);
        }}
        className={cn(
          "inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition disabled:opacity-60",
          on
            ? invert
              ? "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15"
              : "bg-sand text-ink ring-1 ring-line hover:bg-sand/70"
            : invert
              ? "bg-gold text-ink hover:bg-gold/90"
              : "bg-ink text-white hover:bg-ink-soft"
        )}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : on ? (
          <BellRing className="size-4" aria-hidden />
        ) : (
          <Bell className="size-4" aria-hidden />
        )}
        {on ? "Live alerts on" : "Alert me when we go live"}
      </button>
      <p className={cn("mt-2 text-xs", invert ? "text-white/60" : "text-stone")} role="status">
        {error ? (
          <span className={invert ? "text-gold" : "text-ember"}>{error}</span>
        ) : on ? (
          justTurnedOn ? "Done. You'll get a notification on this device when a service starts." : "Tap again to turn them off."
        ) : (
          "Free. One notification when a service starts, nothing else."
        )}
      </p>
    </div>
  );
}
