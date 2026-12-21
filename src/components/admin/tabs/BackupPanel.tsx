"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Download, Loader2 } from "lucide-react";
import type { LastBackup } from "@/lib/backup";
import { AdminPanel } from "../AdminCard";
import { formatDateTime } from "../table/cells";
import { buttonVariants } from "../../site/primitives";
import { cn } from "@/lib/utils";

const WEEK = 7 * 24 * 60 * 60 * 1000;

type BackupFile = { complete?: boolean; counts?: Record<string, number> };

export default function BackupPanel({ last, now }: { last: LastBackup; now: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [, startTransition] = useTransition();
  const due = !last || now - new Date(last.createdAt).getTime() > WEEK;

  async function download() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/backup", { method: "POST" });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error);
      const text = await res.text();
      // Only save a file that arrived whole.
      const file = JSON.parse(text) as BackupFile;
      if (!file.complete || !file.counts) throw new Error();

      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `beautiful-gate-backup-${new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" })}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);

      const records = Object.values(file.counts).reduce((x, y) => x + y, 0);
      setMessage({ ok: true, text: `Backup downloaded: ${records.toLocaleString("en-NG")} records. Move it somewhere private now.` });
      startTransition(() => router.refresh());
    } catch (e) {
      const reason = e instanceof Error && !(e instanceof SyntaxError) && !(e instanceof TypeError) ? e.message : "";
      setMessage({ ok: false, text: reason || "The backup didn't finish, so nothing was saved. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPanel className="max-w-3xl space-y-6">
      <div className={cn("flex items-start gap-3 rounded-2xl p-4 text-sm", due ? "bg-gold-soft text-ink" : "bg-emerald-50 text-emerald-900")}>
        {due ? <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />}
        <div>
          <p className="font-semibold">{!last ? "No backup yet" : due ? "It's time for a new backup" : "Your backup is up to date"}</p>
          <p className="mt-0.5">
            {last
              ? `Last one: ${formatDateTime(last.createdAt)} by ${last.by} (${last.records.toLocaleString("en-NG")} records).`
              : "Download the first one before you start using the app with real people."}{" "}
            Make one every week, for example after Sunday service.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <button type="button" onClick={download} disabled={busy} className={cn(buttonVariants(), "h-11")}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
          {busy ? "Preparing the backup…" : "Download backup"}
        </button>
        <p role="status" className={cn("text-sm", message?.ok ? "text-emerald-700" : "text-ember")}>
          {message?.text}
        </p>
      </div>

      <div className="rounded-2xl border border-line p-4 text-sm">
        <h3 className="font-semibold text-ink">Keep this file private</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-stone">
          <li>It isn&apos;t locked with a password, and it holds prayer requests, phone numbers and children&apos;s details.</li>
          <li>Keep it in a private Google Drive folder or on a locked computer. Don&apos;t send it on WhatsApp or by email.</li>
          <li>Keep the last four or five, and delete older ones.</li>
          <li>It doesn&apos;t include sign-in accounts (kept by Clerk) or the Instagram connection.</li>
        </ul>
      </div>
    </AdminPanel>
  );
}
