"use client";

import { useCallback, useEffect, useState } from "react";

export type PushTopic = "live" | "prayer" | "convert";

export type PushState =
  | "loading"
  /** This browser can't receive push alerts at all */
  | "unsupported"
  /** iPhone/iPad in the browser: alerts work only from the Home Screen app */
  | "ios-browser"
  /** The visitor blocked notifications for this site */
  | "blocked"
  | "ready";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function keyBytes(base64url: string) {
  const b64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  // Normally registered on page load (production); registering again is harmless.
  await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  return navigator.serviceWorker.ready;
}

async function api(method: "POST" | "PUT" | "DELETE", body: unknown) {
  const res = await fetch("/api/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error ?? "Something went wrong. Please try again.");
  return json.data as { topics?: string[] } | undefined;
}

/** This device's push alerts: which topics are on, and turning them on or off. */
export function usePushAlerts(vapidPublicKey: string | null) {
  const [state, setState] = useState<PushState>("loading");
  const [topics, setTopics] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!vapidPublicKey || !supported) {
        const next = vapidPublicKey && isIos() && !isStandalone() ? "ios-browser" : "unsupported";
        if (!cancelled) setState(next);
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancelled) setState("blocked");
        return;
      }
      try {
        // The browser's push service can be slow to start: don't keep the switches hidden for long.
        const timeout = new Promise<undefined>((resolve) => setTimeout(resolve, 8000));
        const lookup = (async () => {
          const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
          return sub ? await api("POST", { endpoint: sub.endpoint }) : undefined;
        })();
        const data = await Promise.race([lookup, timeout]);
        if (!cancelled) setTopics(data?.topics ?? []);
      } catch {
        /* shown as off */
      }
      if (!cancelled) setState("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [vapidPublicKey]);

  /** Turns the given topics on or off for this device. Asks for permission when needed. */
  const update = useCallback(
    async (changes: Partial<Record<PushTopic, boolean>>) => {
      if (!vapidPublicKey) return false;
      setBusy(true);
      setError(null);
      try {
        const reg = await registration();
        let sub = await reg.pushManager.getSubscription();
        const turningOn = Object.values(changes).some(Boolean);
        if (!sub && !turningOn) return true;
        if (!sub) {
          const permission = await Notification.requestPermission();
          if (permission !== "granted") {
            setState(permission === "denied" ? "blocked" : "ready");
            setError("Notifications weren't allowed.");
            return false;
          }
          try {
            sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidPublicKey) });
          } catch {
            // e.g. private/incognito windows, or the browser's push service is unreachable
            throw new Error("This browser couldn't set up notifications. Private windows can't get them; try a normal window or the installed app.");
          }
        }
        const data = await api("PUT", { subscription: sub.toJSON(), topics: changes });
        const next = data?.topics ?? [];
        setTopics(next);
        // Nothing left on: release the browser subscription too.
        if (!next.length) await sub.unsubscribe().catch(() => undefined);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't change alerts");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [vapidPublicKey]
  );

  const sendTest = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (!sub) throw new Error("Turn alerts on first.");
      await api("POST", { endpoint: sub.endpoint, test: true });
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send a test");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, topics, busy, error, update, sendTest };
}
