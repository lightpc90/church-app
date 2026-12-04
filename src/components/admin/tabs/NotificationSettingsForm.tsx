"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BellRing, Loader2, Mail, Send, X } from "lucide-react";
import type { ProviderStatus, PublicSettings } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { AdminPanel } from "../AdminCard";
import { formatDateTime } from "../table/cells";

type Kind = "prayer" | "convert";

const input =
  "h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-hidden transition focus:border-royal focus:ring-4 focus:ring-royal/10";

function Switch({
  checked,
  onChange,
  label,
  description,
  icon,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description: ReactNode;
  icon: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-4 rounded-3xl border border-line bg-white p-5 transition hover:border-ink/20">
      <span className="mt-0.5 text-stone">{icon}</span>
      <span className="flex-1">
        <span className="block font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block text-sm text-stone">{description}</span>
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          "relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-royal/20",
          checked ? "bg-emerald-600" : "bg-stone/30"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-5"
          )}
        />
      </span>
    </label>
  );
}

const splitEmails = (v: string) =>
  v
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);

function TestButton({ kind, disabled }: { kind: Kind; disabled?: boolean }) {
  const [state, setState] = useState<{ busy?: boolean; ok?: boolean; msg?: string }>({});
  async function run() {
    setState({ busy: true });
    const res = await fetch("/api/admin/notifications/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    const json = await res.json().catch(() => null);
    setState(json?.success ? { ok: true, msg: "Sent. Check the inbox." } : { ok: false, msg: json?.error ?? "Failed" });
  }
  return (
    <div className="text-xs">
      <button
        type="button"
        onClick={run}
        disabled={disabled || state.busy}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 font-semibold text-ink transition hover:border-royal hover:text-royal disabled:opacity-50"
      >
        {state.busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
        Send test email
      </button>
      {state.msg && (
        <p role="status" className={cn("mt-1", state.ok ? "text-emerald-700" : "text-ember")}>
          {state.msg}
        </p>
      )}
    </div>
  );
}

function RecipientCard({
  kind,
  title,
  description,
  value,
  onChange,
  dirty,
  defaultEmails,
  devices,
}: {
  kind: Kind;
  title: string;
  description: string;
  value: string;
  onChange: (v: string) => void;
  dirty: boolean;
  /** Server default recipients (env), used while no list is saved here */
  defaultEmails: string[];
  /** Staff phones with this alert turned on */
  devices: number;
}) {
  return (
    <AdminPanel className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-medium text-ink">{title}</h2>
        <p className="mt-1 text-sm text-stone">{description}</p>
      </div>

      <p className="flex items-center gap-2 text-sm text-ink">
        <BellRing className="size-4 text-stone" aria-hidden />
        <span>
          <span className="font-semibold">Phone alerts:</span> {devices === 0 ? "no phones yet" : devices === 1 ? "1 phone" : `${devices} phones`}
        </span>
      </p>

      <fieldset className="space-y-3 border-t border-line pt-5">
        <legend className="sr-only">Email</legend>
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Mail className="size-4 text-stone" aria-hidden /> Email
        </p>
        <label className="block space-y-1 text-sm text-ink">
          Email addresses that receive the alert <span className="text-stone">(separate with commas)</span>
          <textarea
            rows={2}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={defaultEmails.length ? defaultEmails.join(", ") : "pastor@example.com, prayer.team@example.com"}
            className={cn(input, "h-auto py-2")}
          />
        </label>
        {defaultEmails.length > 0 && !value.trim() && (
          <p className="text-xs text-stone">
            Using the server&apos;s default list (shown above in grey). Type addresses to use your own list instead.
          </p>
        )}
        <TestButton kind={kind} disabled={dirty} />
      </fieldset>
    </AdminPanel>
  );
}

export default function NotificationSettingsForm({
  settings: s,
  providers,
}: {
  settings: PublicSettings;
  providers: ProviderStatus;
}) {
  const router = useRouter();
  const initial = {
    pushEnabled: s.pushEnabled,
    emailEnabled: s.emailEnabled,
    prayer: s.prayerEmails.join(", "),
    convert: s.convertEmails.join(", "),
  };
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isRefreshing, startTransition] = useTransition();
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const busy = saving || isRefreshing;

  async function save() {
    setSaving(true);
    setResult(null);
    const body = {
      pushEnabled: form.pushEnabled,
      emailEnabled: form.emailEnabled,
      prayerEmails: splitEmails(form.prayer),
      convertEmails: splitEmails(form.convert),
    };
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        const details = json?.details ? Object.values(json.details).flat().join(" ") : "";
        throw new Error(details || json?.error || "Couldn't save");
      }
      setResult({ ok: true, msg: "Saved." });
      startTransition(() => router.refresh());
    } catch (e) {
      setResult({ ok: false, msg: e instanceof Error ? e.message : "Couldn't save" });
    } finally {
      setSaving(false);
    }
  }

  async function dismissError() {
    await fetch("/api/admin/notifications", { method: "DELETE" });
    startTransition(() => router.refresh());
  }

  // Server re-renders after a save: reset the form to what's now stored.
  const [lastSaved, setLastSaved] = useState(s.updatedAt);
  if (s.updatedAt !== lastSaved) {
    setLastSaved(s.updatedAt);
    setForm(initial);
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-6 pb-24">
      {s.lastError && (
        <div role="alert" className="flex items-start gap-3 rounded-3xl bg-red-50 p-5 text-red-900">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="flex-1 text-sm">
            <p className="font-semibold">
              The last alert couldn&apos;t be sent{s.lastErrorAt && ` (${formatDateTime(s.lastErrorAt)})`}
            </p>
            <p className="mt-1 break-words">{s.lastError}</p>
          </div>
          <button type="button" aria-label="Dismiss" onClick={dismissError} className="rounded-full p-1 hover:bg-red-100">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Switch
          checked={form.pushEnabled}
          onChange={(v) => set("pushEnabled", v)}
          label="Phone alerts"
          icon={<BellRing className="size-5" aria-hidden />}
          description={
            providers.push
              ? form.pushEnabled
                ? "On: alerts go to team phones that turned them on (Overview tab)."
                : "Off: no phone alerts are sent."
              : "Phone alerts aren't set up on the server yet (VAPID keys)."
          }
        />
        <Switch
          checked={form.emailEnabled}
          onChange={(v) => set("emailEnabled", v)}
          label="Email alerts"
          icon={<Mail className="size-5" aria-hidden />}
          description={
            providers.email
              ? form.emailEnabled
                ? "On: alerts go to the email addresses below."
                : "Off: no emails are sent."
              : "Email sending isn't set up on the server yet (RESEND_API_KEY and NOTIFY_EMAIL_FROM)."
          }
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <RecipientCard
          kind="prayer"
          title="New prayer requests"
          description="Who is alerted when someone submits the prayer request form."
          value={form.prayer}
          onChange={(v) => set("prayer", v)}
          dirty={dirty}
          defaultEmails={providers.emailDefaults.prayer}
          devices={providers.pushDevices.prayer}
        />
        <RecipientCard
          kind="convert"
          title="New converts and fellowship requests"
          description="Who is alerted when someone fills in “How can I be saved?” or asks to join a house fellowship."
          value={form.convert}
          onChange={(v) => set("convert", v)}
          dirty={dirty}
          defaultEmails={providers.emailDefaults.convert}
          devices={providers.pushDevices.convert}
        />
      </div>

      <AdminPanel>
        <h2 className="font-display text-xl font-medium text-ink">Getting phone alerts</h2>
        <p className="mt-1 text-sm text-stone">
          Free, and nothing to sign up for. Each team member who should get alerts does this once, on their own phone:
        </p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink">
          <li>
            iPhone: open the site in Safari, tap Share, then <strong>Add to Home Screen</strong>, and open it from there.
            Android: Chrome works as it is (installing the app is optional).
          </li>
          <li>Sign in, open the dashboard&apos;s Overview tab and turn on <strong>Alerts on this phone</strong>.</li>
          <li>Allow notifications when the phone asks, then press “Send a test”.</li>
        </ol>
        <p className="mt-3 text-xs text-stone">
          Phone alerts only say what came in (for example “New prayer request”), never the person&apos;s details. Only
          team members whose role can see that list get them, and removing someone from the team stops their alerts.
        </p>
      </AdminPanel>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-full border border-line bg-white/95 p-2 pl-5 shadow-lift backdrop-blur">
        <p className="mr-auto text-sm text-stone" role="status">
          {result ? (
            <span className={result.ok ? "text-emerald-700" : "text-ember"}>{result.msg}</span>
          ) : dirty ? (
            "You have unsaved changes. Tests use the saved settings."
          ) : s.updatedBy ? (
            `Last changed by ${s.updatedBy}${s.updatedAt ? `, ${formatDateTime(s.updatedAt)}` : ""}`
          ) : (
            "Not set up yet."
          )}
        </p>
        {dirty && (
          <button
            type="button"
            onClick={() => setForm(initial)}
            disabled={busy}
            className="h-10 rounded-full px-4 text-sm font-semibold text-ink hover:bg-ink/5"
          >
            Discard
          </button>
        )}
        <button
          type="button"
          onClick={save}
          disabled={!dirty || busy}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition hover:bg-ink-soft disabled:opacity-50"
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Save changes
        </button>
      </div>
    </div>
  );
}
