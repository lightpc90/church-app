"use client";

import { useState } from "react";
import { BellRing, Loader2, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePushAlerts, type PushTopic } from "@/components/pwa/usePushAlerts";
import { AdminPanel } from "./AdminCard";

const LABELS: Record<PushTopic, { label: string; detail: string }> = {
  prayer: { label: "New prayer requests", detail: "As soon as someone sends one" },
  convert: { label: "New converts and fellowship requests", detail: "For follow-up" },
  live: { label: "When a service goes live", detail: "Same alert members get" },
};

/** Staff turn on push alerts for the phone or computer they're using. */
export default function PhoneAlertsCard({
  vapidPublicKey,
  allowed,
}: {
  vapidPublicKey: string | null;
  /** Topics this person's role may receive */
  allowed: PushTopic[];
}) {
  const { state, topics, busy, error, update, sendTest } = usePushAlerts(vapidPublicKey);
  const [tested, setTested] = useState(false);
  if (!vapidPublicKey) return null;

  return (
    <AdminPanel className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-ink">
          <BellRing className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-display text-xl font-medium text-ink">Alerts on this phone</h2>
          <p className="mt-0.5 text-sm text-stone">Free notifications on the device you&apos;re using now. Turn them on on each phone you want.</p>
        </div>
      </div>

      {state === "loading" && (
        <p className="flex items-center gap-2 text-sm text-stone">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Checking this phone…
        </p>
      )}
      {state === "unsupported" && <p className="text-sm text-stone">This browser can&apos;t show notifications. Try Chrome on Android, or Safari on iPhone from the Home Screen.</p>}
      {state === "ios-browser" && (
        <p className="text-sm text-stone">
          On iPhone, alerts only work from the Home Screen app: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>, open it from
          there, sign in and come back to this tab.
        </p>
      )}
      {state === "blocked" && <p className="text-sm text-ember">Notifications are blocked for this site. Allow them in the browser or phone settings, then reload.</p>}

      {state === "ready" && (
        <>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {allowed.map((t) => {
              const on = topics.includes(t);
              return (
                <li key={t}>
                  <label className="flex cursor-pointer items-center gap-4 px-4 py-3">
                    <span className="flex-1">
                      <span className="block text-sm font-semibold text-ink">{LABELS[t].label}</span>
                      <span className="block text-xs text-stone">{LABELS[t].detail}</span>
                    </span>
                    <input type="checkbox" role="switch" checked={on} disabled={busy} onChange={() => update({ [t]: !on })} className="peer sr-only" />
                    <span aria-hidden className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-royal/20", on ? "bg-emerald-600" : "bg-stone/30")}>
                      <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", on && "translate-x-5")} />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button
              type="button"
              disabled={busy || !topics.length}
              onClick={async () => setTested(await sendTest())}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-4 font-semibold text-ink transition hover:border-royal hover:text-royal disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              Send a test
            </button>
            <p role="status" className={error ? "text-ember" : "text-emerald-700"}>
              {error ?? (tested ? "Sent. It should pop up in a few seconds." : "")}
            </p>
          </div>
        </>
      )}
    </AdminPanel>
  );
}
