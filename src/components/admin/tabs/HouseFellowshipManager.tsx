"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { Download, FileUp, Loader2, MapPin, Plus } from "lucide-react";
import type { FellowshipJoinRequest, HouseFellowship } from "@prisma/client";
import HouseFellowshipForm from "@/components/UILayouts/HouseFellowshipForm";
import { FellowshipJoinTable, HouseFellowshipTable } from "../tables";
import { Dialog } from "../table/cells";
import { AdminPanel } from "../AdminCard";
import { useCan } from "../StaffContext";
import { mapState, parseFellowshipSheet, templateCsv, type ParsedSheet } from "@/lib/fellowship-sheet";
import { cn } from "@/lib/utils";

const pill = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition";

export default function HouseFellowshipManager({ data, joinRequests }: { data: HouseFellowship[]; joinRequests: FellowshipJoinRequest[] }) {
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const router = useRouter();
  const [, startTransition] = useTransition();
  const canManage = useCan()("manage", "houseFellowships");
  const refresh = () => startTransition(() => router.refresh());

  const needPosition = data.filter((f) => mapState(f) === "Not yet").length;
  const notFound = data.filter((f) => mapState(f) === "Not found").length;
  const [locating, setLocating] = useState<{ done: number; total: number } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  /** Looks fellowships up a few at a time, so progress shows and no request runs too long. */
  async function findPositions() {
    setNotice(null);
    const total = needPosition;
    setLocating({ done: 0, total });
    const missed: string[] = [];
    try {
      for (let guard = 0; guard < 400; guard++) {
        const res = await fetch("/api/houseFellowshipCenters/locate", { method: "POST" });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.success) throw new Error(body?.error ?? "Couldn't find map positions");
        missed.push(...body.data.notFound);
        setLocating({ done: total - body.data.remaining, total });
        if (body.data.remaining === 0) break;
      }
      setNotice(
        missed.length
          ? { ok: false, text: `Done. ${missed.length} not found on the map: ${missed.slice(0, 5).join(", ")}${missed.length > 5 ? "…" : ""}. Check their addresses, or add latitude and longitude in the upload sheet.` }
          : { ok: true, text: "Done. Every fellowship is on the map." }
      );
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : "Couldn't find map positions" });
    } finally {
      setLocating(null);
      refresh();
    }
  }

  return (
    <div className="space-y-8">
      {canManage && (needPosition > 0 || notFound > 0 || locating || notice) && (
        <AdminPanel className="flex flex-wrap items-center gap-4">
          <MapPin className="size-5 text-royal" aria-hidden />
          <p className="min-w-[16rem] flex-1 text-sm text-ink">
            {locating
              ? `Finding map positions… ${locating.done} of ${locating.total}`
              : needPosition > 0
                ? `${needPosition} fellowship${needPosition === 1 ? " isn't" : "s aren't"} on the map yet, so the website's “near me” search can't suggest ${needPosition === 1 ? "it" : "them"}.`
                : notFound > 0
                  ? `${notFound} fellowship${notFound === 1 ? " wasn't" : "s weren't"} found on the map. Check the address, or add latitude and longitude in the upload sheet.`
                  : "Every fellowship is on the map."}
          </p>
          {needPosition > 0 && (
            <button type="button" disabled={!!locating} onClick={() => void findPositions()} className={cn(pill, "bg-ink text-white hover:bg-ink-soft disabled:opacity-60")}>
              {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MapPin className="size-4" aria-hidden />} Find map positions
            </button>
          )}
          {notice && (
            <p role="status" className={cn("w-full rounded-2xl p-3 text-sm", notice.ok ? "bg-emerald-50 text-emerald-900" : "bg-gold-soft text-ink")}>
              {notice.text}
            </p>
          )}
        </AdminPanel>
      )}

      <HouseFellowshipTable
        data={data}
        toolbar={
          canManage && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setUploading(true)} className={cn(pill, "border border-line bg-white text-ink hover:border-ink/30")}>
                <FileUp className="size-4" aria-hidden /> Upload CSV / Excel
              </button>
              <button type="button" onClick={() => setAdding(true)} className={cn(pill, "bg-ink text-white hover:bg-ink-soft")}>
                <Plus className="size-4" aria-hidden /> Add center
              </button>
            </div>
          )
        }
      />

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-medium text-ink">Requests to join</h2>
        <p className="text-sm text-stone">From the website&apos;s “Find a fellowship near you”. Call or message them, then mark each one handled.</p>
        <FellowshipJoinTable data={joinRequests} />
      </section>

      <AnimatePresence>
        {adding && (
          <HouseFellowshipForm
            setOpen={setAdding}
            onCreated={() => {
              setAdding(false);
              refresh();
            }}
          />
        )}
      </AnimatePresence>

      <Dialog open={uploading} onClose={() => setUploading(false)} title="Upload house fellowships">
        <UploadForm
          existing={data.length}
          onDone={(text) => {
            setUploading(false);
            setNotice({ ok: true, text });
            refresh();
          }}
        />
      </Dialog>
    </div>
  );
}

function UploadForm({ existing, onDone }: { existing: number; onDone: (message: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function read(file: File) {
    setError(null);
    setSheet(null);
    setFileName(file.name);
    try {
      let cells: unknown[][];
      if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import("read-excel-file/browser");
        cells = (await readSheet(file)) as unknown[][];
      } else if (/\.csv$/i.test(file.name)) {
        const Papa = (await import("papaparse")).default;
        const text = await file.text();
        cells = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: "greedy" }).data;
      } else {
        throw new Error("Choose a .csv or .xlsx file. (Old .xls files: open in Excel and “Save as” .xlsx first.)");
      }
      setSheet(parseFellowshipSheet(cells));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that file");
    }
  }

  async function upload() {
    if (!sheet) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/houseFellowshipCenters/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode, rows: sheet.rows }) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) throw new Error(body?.error ?? "Upload failed");
      const { added, updated, removed } = body.data;
      onDone(
        removed
          ? `Uploaded: the list now has ${added} fellowship${added === 1 ? "" : "s"}. Next, use “Find map positions” so the website can suggest them.`
          : `Uploaded: ${added} added, ${updated} updated. Use “Find map positions” for any new or moved fellowships.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([templateCsv()], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "house-fellowships-template.csv" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const ok = sheet && !sheet.missingColumns.length && !sheet.errors.length && sheet.rows.length > 0;

  return (
    <div className="space-y-5 text-sm">
      <p className="text-stone">
        A CSV or Excel (.xlsx) file with one fellowship per row. Columns: <b className="text-ink">Fellowship name</b> and{" "}
        <b className="text-ink">Address</b> (required), plus Community, Teacher, Teacher phone, Host, Host phone, and optionally Latitude and
        Longitude.{" "}
        <button type="button" onClick={downloadTemplate} className="inline-flex items-center gap-1 font-semibold text-royal hover:underline">
          <Download className="size-3.5" aria-hidden /> Download a template
        </button>
      </p>

      <div>
        <input ref={fileRef} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" id="hf-file" onChange={(e) => e.target.files?.[0] && void read(e.target.files[0])} />
        <label htmlFor="hf-file" className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-white px-4 py-6 font-semibold text-ink hover:border-royal">
          <FileUp className="size-5" aria-hidden /> {fileName || "Choose a file"}
        </label>
      </div>

      {sheet?.missingColumns.length ? (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-red-900">
          The file needs a column called {sheet.missingColumns.map((c) => `“${c}”`).join(" and ")}. Check the first row has the column names.
        </p>
      ) : null}
      {sheet && sheet.errors.length > 0 && (
        <div role="alert" className="rounded-2xl bg-red-50 p-3 text-red-900">
          <p className="font-semibold">Fix these in the file, then choose it again:</p>
          <ul className="mt-1 list-disc pl-5">
            {sheet.errors.slice(0, 8).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          {sheet.errors.length > 8 && <p className="mt-1">…and {sheet.errors.length - 8} more.</p>}
        </div>
      )}

      {ok && (
        <>
          <div className="max-h-56 overflow-auto rounded-2xl border border-line bg-white">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-sand text-stone">
                <tr>
                  <th className="px-3 py-2">Fellowship</th>
                  <th className="px-3 py-2">Community</th>
                  <th className="px-3 py-2">Teacher</th>
                  <th className="px-3 py-2">Host</th>
                </tr>
              </thead>
              <tbody>
                {sheet.rows.map((r) => (
                  <tr key={r.center} className="border-t border-line">
                    <td className="px-3 py-2 font-semibold text-ink">{r.center}</td>
                    <td className="px-3 py-2">{r.zone}</td>
                    <td className="px-3 py-2">{r.teacher} {r.teacher_phone && <span className="text-stone">· {r.teacher_phone}</span>}</td>
                    <td className="px-3 py-2">{r.host} {r.host_phone && <span className="text-stone">· {r.host_phone}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1 font-semibold text-ink">{sheet.rows.length} fellowships in the file. What should happen?</legend>
            <label className="flex items-start gap-3 rounded-2xl border border-line bg-white p-3 has-[:checked]:border-ink">
              <input type="radio" name="hf-mode" checked={mode === "merge"} onChange={() => setMode("merge")} className="mt-0.5 size-4 accent-ink" />
              <span>
                <b className="text-ink">Update and add.</b> Fellowships with the same name are updated, new ones are added, and the
                others stay as they are.
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-2xl border border-line bg-white p-3 has-[:checked]:border-ink">
              <input type="radio" name="hf-mode" checked={mode === "replace"} onChange={() => setMode("replace")} className="mt-0.5 size-4 accent-ink" />
              <span>
                <b className="text-ink">Replace the whole list.</b> The {existing} fellowship{existing === 1 ? "" : "s"} on the dashboard now{" "}
                {existing === 1 ? "is" : "are"} removed and replaced by this file.
              </span>
            </label>
          </fieldset>
        </>
      )}

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-red-900">
          {error}
        </p>
      )}
      <button type="button" disabled={!ok || busy} onClick={() => void upload()} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-semibold text-white hover:bg-ink-soft disabled:opacity-50">
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {mode === "replace" ? "Replace the list" : "Upload"}
      </button>
    </div>
  );
}
