"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import { FUNDS, type BankAccountData, type ChurchDetailsData, type FundKey } from "@/lib/church-details-data";
import { cn } from "@/lib/utils";
import { AdminPanel } from "../AdminCard";
import { formatDateTime } from "../table/cells";

const input =
  "h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-hidden transition focus:border-royal focus:ring-4 focus:ring-royal/10 aria-[invalid=true]:border-ember";
const label = "mb-1.5 block text-sm font-semibold text-ink";

const blankAccount = (fund: FundKey = "titheAndOffering"): BankAccountData => ({ fund, label: "Naira Account", bank: "", accountName: "", accountNumber: "" });

/** "Church details" tab: phone numbers, email, address and the bank accounts on the Give page. */
export default function ChurchDetailsForm({
  initial,
  saved,
  updatedBy,
  updatedAt,
  canEdit,
}: {
  initial: ChurchDetailsData;
  saved: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const err = (path: string) => errors[path]?.[0];

  const setAccount = (i: number, patch: Partial<BankAccountData>) =>
    setV((s) => ({ ...s, bankAccounts: s.bankAccounts.map((a, j) => (j === i ? { ...a, ...patch } : a)) }));

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    setErrors({});
    try {
      const body = { ...v, phones: v.phones.map((p) => p.trim()).filter(Boolean) };
      const res = await fetch("/api/admin/church-details", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const out = await res.json().catch(() => null);
      if (!res.ok || !out?.success) {
        if (out?.details) setErrors(out.details);
        throw new Error(out?.error === "Validation failed" ? "Please fix the highlighted fields." : (out?.error ?? "Couldn't save"));
      }
      setV(out.data);
      setNotice({ ok: true, text: "Saved. The website shows the new details now." });
      router.refresh();
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : "Couldn't save" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      {!saved && (
        <p className="rounded-2xl bg-gold-soft p-4 text-sm text-ink">
          These are the details currently built into the website. Check them, correct anything that&apos;s wrong, and save.
        </p>
      )}

      <AdminPanel className="space-y-5">
        <div>
          <h2 className="font-display text-xl font-medium text-ink">Contact details</h2>
          <p className="mt-1 text-sm text-stone">Shown in the footer, on the Contact page and on the home page.</p>
        </div>
        <div>
          <label htmlFor="cd-address" className={label}>Church address</label>
          <input id="cd-address" value={v.address} disabled={!canEdit} aria-invalid={!!err("address")} onChange={(e) => setV({ ...v, address: e.target.value })} className={input} />
          {err("address") && <p className="mt-1 text-sm text-ember">{err("address")}</p>}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <fieldset>
            <legend className={label}>Phone numbers</legend>
            <div className="space-y-2">
              {v.phones.map((p, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    aria-label={`Phone number ${i + 1}`}
                    type="tel"
                    value={p}
                    disabled={!canEdit}
                    aria-invalid={!!err(`phones.${i}`)}
                    onChange={(e) => setV({ ...v, phones: v.phones.map((x, j) => (j === i ? e.target.value : x)) })}
                    placeholder="+234 803 000 0000"
                    className={input}
                  />
                  {canEdit && v.phones.length > 1 && (
                    <button type="button" onClick={() => setV({ ...v, phones: v.phones.filter((_, j) => j !== i) })} aria-label={`Remove phone number ${i + 1}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-stone hover:bg-sand hover:text-ember">
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {(err("phones") || v.phones.some((_, i) => err(`phones.${i}`))) && (
              <p className="mt-1 text-sm text-ember">{err("phones") ?? v.phones.map((_, i) => err(`phones.${i}`)).find(Boolean)}</p>
            )}
            {canEdit && v.phones.length < 5 && (
              <button type="button" onClick={() => setV({ ...v, phones: [...v.phones, ""] })} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:underline">
                <Plus className="size-4" aria-hidden /> Add a number
              </button>
            )}
          </fieldset>
          <div>
            <label htmlFor="cd-email" className={label}>Email</label>
            <input id="cd-email" type="email" value={v.email} disabled={!canEdit} aria-invalid={!!err("email")} onChange={(e) => setV({ ...v, email: e.target.value })} className={input} />
            {err("email") && <p className="mt-1 text-sm text-ember">{err("email")}</p>}
          </div>
        </div>
      </AdminPanel>

      <AdminPanel className="space-y-5">
        <div>
          <h2 className="font-display text-xl font-medium text-ink">Bank accounts</h2>
          <p className="mt-1 text-sm text-stone">Shown on the Give page, grouped by what they&apos;re for. Double-check every number: people transfer money to these.</p>
        </div>
        {v.bankAccounts.length === 0 && <p className="rounded-2xl bg-sand p-4 text-sm text-stone">No accounts. The Give page will ask people to contact the church office.</p>}
        <ul className="space-y-4">
          {v.bankAccounts.map((a, i) => (
            <li key={i} className="rounded-2xl border border-line bg-white p-4">
              <div className="grid gap-3 md:grid-cols-6">
                <div className="md:col-span-2">
                  <label htmlFor={`ba-fund-${i}`} className={label}>For</label>
                  <select id={`ba-fund-${i}`} value={a.fund} disabled={!canEdit} onChange={(e) => setAccount(i, { fund: e.target.value as FundKey })} className={input}>
                    {FUNDS.map((f) => (
                      <option key={f.key} value={f.key}>{f.title}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor={`ba-label-${i}`} className={label}>Account type</label>
                  <input id={`ba-label-${i}`} value={a.label} disabled={!canEdit} aria-invalid={!!err(`bankAccounts.${i}.label`)} onChange={(e) => setAccount(i, { label: e.target.value })} placeholder="Naira Account" className={input} />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor={`ba-bank-${i}`} className={label}>Bank</label>
                  <input id={`ba-bank-${i}`} value={a.bank} disabled={!canEdit} aria-invalid={!!err(`bankAccounts.${i}.bank`)} onChange={(e) => setAccount(i, { bank: e.target.value })} placeholder="Zenith Bank" className={input} />
                </div>
                <div className="md:col-span-3">
                  <label htmlFor={`ba-name-${i}`} className={label}>Account name</label>
                  <input id={`ba-name-${i}`} value={a.accountName} disabled={!canEdit} aria-invalid={!!err(`bankAccounts.${i}.accountName`)} onChange={(e) => setAccount(i, { accountName: e.target.value })} className={input} />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor={`ba-num-${i}`} className={label}>Account number</label>
                  <input
                    id={`ba-num-${i}`}
                    inputMode="numeric"
                    value={a.accountNumber}
                    disabled={!canEdit}
                    aria-invalid={!!err(`bankAccounts.${i}.accountNumber`)}
                    onChange={(e) => setAccount(i, { accountNumber: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                    placeholder="10 digits"
                    className={cn(input, "font-mono tracking-wider")}
                  />
                </div>
                {canEdit && (
                  <div className="flex items-end md:col-span-1">
                    <button type="button" onClick={() => setV({ ...v, bankAccounts: v.bankAccounts.filter((_, j) => j !== i) })} className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line text-sm font-semibold text-stone hover:border-ember hover:text-ember">
                      <Trash2 className="size-4" aria-hidden /> Remove
                    </button>
                  </div>
                )}
              </div>
              {["fund", "label", "bank", "accountName", "accountNumber"].map((k) => err(`bankAccounts.${i}.${k}`)).filter(Boolean).slice(0, 1).map((m) => (
                <p key={m} className="mt-2 text-sm text-ember">{m}</p>
              ))}
            </li>
          ))}
        </ul>
        {canEdit && (
          <button type="button" onClick={() => setV({ ...v, bankAccounts: [...v.bankAccounts, blankAccount()] })} className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink hover:border-ink/30">
            <Plus className="size-4" aria-hidden /> Add an account
          </button>
        )}
      </AdminPanel>

      {notice && (
        <p role="status" className={cn("flex items-center gap-2 rounded-2xl p-3 text-sm", notice.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900")}>
          {notice.ok && <CheckCircle2 className="size-4" aria-hidden />} {notice.text}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {canEdit && (
          <button type="submit" disabled={busy} className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-white hover:bg-ink-soft disabled:opacity-60">
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Save details
          </button>
        )}
        {saved && updatedAt && (
          <p className="text-sm text-stone">
            Last saved {formatDateTime(new Date(updatedAt))}
            {updatedBy && ` by ${updatedBy}`}
          </p>
        )}
      </div>
    </form>
  );
}
