"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, Check, Copy, ExternalLink, Loader2, QrCode, Radio, Share2 } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { cn } from "@/lib/utils";
import { AdminPanel } from "../AdminCard";
import { formatDateTime } from "../table/cells";

type Announcement = { id: string; title: string; source: string; sentBy: string | null; devices: number; createdAt: string };

const defaultMessage = (title: string | null, link: string) =>
  ["🔴 We're LIVE now at RCCG Beautiful Gate!", title ? `\n${title}` : "", `\nJoin the service here: ${link}`].join("\n").replace(/\n{3,}/g, "\n\n");

export default function LivePanel({
  video,
  link,
  recent,
  liveDevices,
  pushReady,
  autoAlert,
  canChangeAuto,
  now,
}: {
  video: { videoId: string; title: string; isLive: boolean } | null;
  link: string;
  recent: Announcement[];
  liveDevices: number;
  pushReady: boolean;
  autoAlert: boolean;
  canChangeAuto: boolean;
  /** Server time of this render */
  now: number;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const live = !!video?.isLive;
  const [message, setMessage] = useState(() => defaultMessage(live ? video!.title : null, link));
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [auto, setAuto] = useState(autoAlert);

  const last = recent[0];
  const recentlySent = last && now - new Date(last.createdAt).getTime() < 3 * 3600_000;

  async function alertApp(again = false) {
    if (again && !confirm("App users were already alerted for this service. Send another alert?")) return;
    setSending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ again }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error ?? "Couldn't send");
      const d = json.data;
      setResult(
        d.already
          ? { ok: true, msg: `Already sent at ${formatDateTime(d.already.createdAt)}, so nothing was sent again.` }
          : { ok: true, msg: `Sent to ${d.sent.devices} ${d.sent.devices === 1 ? "device" : "devices"}.` }
      );
      startTransition(() => router.refresh());
    } catch (e) {
      setResult({ ok: false, msg: e instanceof Error ? e.message : "Couldn't send" });
    } finally {
      setSending(false);
    }
  }

  async function toggleAuto(v: boolean) {
    setAuto(v);
    const res = await fetch("/api/admin/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ liveAutoAlert: v }),
    }).catch(() => null);
    if (!res?.ok) setAuto(!v);
  }

  // The share sheet exists on phones; checked after hydration so server and client HTML match.
  const canShare = useSyncExternalStore(
    () => () => {},
    () => "share" in navigator,
    () => false
  );

  return (
    <div className="grid gap-6 xl:grid-cols-5">
      <div className="space-y-6 xl:col-span-3">
        <AdminPanel className="space-y-4">
          <p
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold tracking-wider uppercase",
              live ? "bg-red-50 text-red-800" : "bg-sand text-stone"
            )}
          >
            <Radio className={cn("size-3.5", live && "animate-pulse")} aria-hidden />
            {live ? "Live on YouTube now" : "Not live on YouTube yet"}
          </p>
          {live ? (
            <p className="font-display text-xl text-ink">{video!.title}</p>
          ) : (
            <p className="text-sm text-stone">
              YouTube can take a minute or two to show a new stream here. You can share the link straight away: it opens the
              player, which starts by itself once the stream shows up.
            </p>
          )}

          <label className="block space-y-1 text-sm text-ink">
            Message
            <textarea
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-hidden transition focus:border-royal focus:ring-4 focus:ring-royal/10"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1f9d55] px-5 text-sm font-semibold text-white transition hover:bg-[#188046]"
            >
              <FaWhatsapp className="size-5" aria-hidden /> Share on WhatsApp
            </a>
            {canShare && (
              <button
                type="button"
                onClick={() => navigator.share({ text: message }).catch(() => undefined)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink transition hover:border-ink/30"
              >
                <Share2 className="size-4" aria-hidden /> Other apps
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(message).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink transition hover:border-ink/30"
            >
              {copied ? <Check className="size-4 text-emerald-700" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </button>
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-1.5 px-2 text-sm font-semibold text-royal hover:underline"
            >
              Open the live page <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>
          <p className="text-xs text-stone">
            WhatsApp opens with the message ready: pick the groups and send (up to 5 chats at a time), then post it on the
            church&apos;s WhatsApp Channel too. The link opens the live player on the website.
          </p>
        </AdminPanel>
      </div>

      <div className="space-y-6 xl:col-span-2">
        <AdminPanel className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-ink">
              <BellRing className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-xl font-medium text-ink">Alert app users</h2>
              <p className="mt-0.5 text-sm text-stone">
                {liveDevices === 0
                  ? "Nobody has turned on live alerts yet."
                  : `${liveDevices} ${liveDevices === 1 ? "device has" : "devices have"} live alerts on.`}{" "}
                People turn them on with “Alert me when we go live” on the website.
              </p>
            </div>
          </div>

          {!pushReady ? (
            <p className="text-sm text-ember">Phone alerts aren&apos;t set up on the server yet (VAPID keys).</p>
          ) : (
            <>
              <button
                type="button"
                disabled={sending}
                onClick={() => alertApp(!!recentlySent)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft disabled:opacity-60"
              >
                {sending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <BellRing className="size-4" aria-hidden />}
                {recentlySent ? "Send another alert" : "Send “We're live” alert"}
              </button>
              {recentlySent && !result && (
                <p className="text-sm text-emerald-700">
                  Already sent {last.source === "auto" ? "automatically" : `by ${last.sentBy ?? "the team"}`} at{" "}
                  {formatDateTime(last.createdAt)} to {last.devices} {last.devices === 1 ? "device" : "devices"}.
                </p>
              )}
              {result && (
                <p role="status" className={cn("text-sm", result.ok ? "text-emerald-700" : "text-ember")}>
                  {result.msg}
                </p>
              )}
              <label className={cn("flex items-start gap-2.5 text-sm text-ink", !canChangeAuto && "opacity-70")}>
                <input
                  type="checkbox"
                  checked={auto}
                  disabled={!canChangeAuto}
                  onChange={(e) => toggleAuto(e.target.checked)}
                  className="mt-1 size-4 accent-ink"
                />
                <span>
                  Send it automatically when YouTube shows the stream as live
                  <span className="block text-xs text-stone">
                    The website checks when people visit it, so the button above is quicker. Each service is announced
                    once.{!canChangeAuto && " Only a super admin can change this."}
                  </span>
                </span>
              </label>
            </>
          )}
        </AdminPanel>

        {recent.length > 0 && (
          <AdminPanel>
            <h2 className="font-display text-lg font-medium text-ink">Recent alerts</h2>
            <ul className="mt-3 divide-y divide-line text-sm">
              {recent.map((a) => (
                <li key={a.id} className="flex justify-between gap-4 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{a.title}</span>
                    <span className="text-xs text-stone">
                      {a.source === "auto" ? "Automatic" : (a.sentBy ?? "Dashboard")} · {a.devices}{" "}
                      {a.devices === 1 ? "device" : "devices"}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-stone">{formatDateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          </AdminPanel>
        )}

        <AdminPanel>
          <h2 className="font-display text-lg font-medium text-ink">Follow us poster</h2>
          <p className="mt-1 text-sm text-stone">
            A printable page with our YouTube, Instagram and Facebook handles and a QR code for each. Also downloads as a
            picture for WhatsApp or the projector.
          </p>
          <Link
            href="/admin/social-poster"
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:border-ink/30"
          >
            <QrCode className="size-4" aria-hidden /> Open the poster
          </Link>
        </AdminPanel>
      </div>
    </div>
  );
}
