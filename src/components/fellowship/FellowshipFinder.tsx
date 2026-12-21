"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Crosshair, Loader2, MapPin, MessageCircle, Phone, Search, UserPlus } from "lucide-react";
import { whatsappNumber } from "@/lib/phone";
import { fieldClass, labelClass } from "../forms/fields";
import { FieldError } from "../forms/FormBits";
import { buttonVariants } from "../site/primitives";
import { cn } from "@/lib/utils";
import { LoadingRegion, Skeleton } from "@/components/site/Skeleton";

type Result = { id: string; name: string; community: string; teacherPhone: string | null; hostPhone: string | null; km: number };

/** Public "find a house fellowship near me": address or phone location → the closest fellowships. */
export default function FellowshipFinder() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<"search" | "locate" | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [matched, setMatched] = useState<{ label: string; approximate: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null);

  async function run(params: URLSearchParams, kind: "search" | "locate") {
    setBusy(kind);
    setError(null);
    setResults(null);
    setMatched(null);
    setJoining(null);
    try {
      const res = await fetch(`/api/fellowships/near?${params}`);
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) throw new Error(body?.error ?? "Something went wrong. Please try again.");
      setResults(body.data);
      setMatched(body.matched ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function search(e: FormEvent) {
    e.preventDefault();
    if (q.trim().length < 3) return setError("Type your address, street or area.");
    void run(new URLSearchParams({ q: q.trim() }), "search");
  }

  function useLocation() {
    if (!navigator.geolocation) return setError("This phone or browser can't share its location. Type your address instead.");
    setBusy("locate");
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => void run(new URLSearchParams({ lat: String(p.coords.latitude), lng: String(p.coords.longitude) }), "locate"),
      () => {
        setBusy(null);
        setError("We couldn't get your location. Allow location for this site, or type your address instead.");
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
    );
  }

  return (
    <div>
      <form onSubmit={search} className="mt-6 space-y-3">
        <label htmlFor="ff-q" className={labelClass}>
          Your address or area
        </label>
        <div className="flex gap-2">
          <input
            id="ff-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. 5 Example Street, Abijo GRA"
            autoComplete="street-address"
            className={cn(fieldClass, "flex-1")}
          />
          <button type="submit" disabled={!!busy} className={cn(buttonVariants({ size: "lg" }), "shrink-0")} aria-label="Find fellowships">
            {busy === "search" ? <Loader2 className="animate-spin" aria-hidden /> : <Search aria-hidden />}
            <span className="hidden sm:inline">Find</span>
          </button>
        </div>
        <button type="button" onClick={useLocation} disabled={!!busy} className="inline-flex items-center gap-2 text-sm font-semibold text-royal hover:underline disabled:opacity-60">
          {busy === "locate" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Crosshair className="size-4" aria-hidden />} Use my current location
        </button>
        <p className="text-xs text-stone">
          Your address is only used to find it on OpenStreetMap; we don&apos;t save it.
        </p>
      </form>

      <div aria-live="polite">
        {error && (
          <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-900">
            {error}
          </p>
        )}
        {busy && (
          <LoadingRegion label="Looking for fellowships near you…" className="mt-6 space-y-3">
            {[0, 1].map((i) => (
              <div key={i} className="space-y-4 rounded-2xl border border-line bg-white p-5">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-9 rounded-xl" />
                <Skeleton className="h-11 w-40 rounded-full" />
              </div>
            ))}
          </LoadingRegion>
        )}
        {results && (
          <div className="mt-6 space-y-4">
            {matched && (
              <p className="text-sm text-stone">
                <MapPin className="mr-1 inline size-4 text-royal" aria-hidden />
                {matched.approximate ? "Closest we could find: " : "Found: "}
                <span className="font-semibold text-ink">{matched.label}</span>
              </p>
            )}
            {results.length === 0 ? (
              <p className="rounded-2xl bg-sand p-4 text-sm text-ink">
                We couldn&apos;t suggest a fellowship yet. Contact the church below and we&apos;ll connect you with the closest one.
              </p>
            ) : (
              <ul className="space-y-3">
                {results.map((r, i) => (
                  <li key={r.id} className="rounded-2xl border border-line bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        {i === 0 && <p className="text-xs font-semibold tracking-wider text-[#8a6420] uppercase">Closest to you</p>}
                        <h3 className="font-display text-xl font-medium text-ink">{r.name}</h3>
                        {r.community && <p className="text-stone">{r.community}</p>}
                      </div>
                      <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-ink tabular-nums">about {r.km < 1 ? "<1" : r.km} km</span>
                    </div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      <PhoneLine role="Teacher" phone={r.teacherPhone} fellowship={r.name} />
                      <PhoneLine role="Host" phone={r.hostPhone} fellowship={r.name} />
                    </div>
                    {joining === r.id ? (
                      <JoinForm fellowship={r} onCancel={() => setJoining(null)} />
                    ) : (
                      <button type="button" onClick={() => setJoining(r.id)} className={cn(buttonVariants({ size: "lg" }), "mt-4 w-full sm:w-auto")}>
                        <UserPlus aria-hidden /> Request to join
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PhoneLine({ role, phone, fellowship }: { role: string; phone: string | null; fellowship: string }) {
  if (!phone) return null;
  const wa = whatsappNumber(phone);
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-sand/70 px-3 py-2 text-sm">
      <span>
        <span className="text-stone">{role}: </span>
        <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-semibold text-ink hover:underline">
          <Phone className="mr-1 inline size-3.5" aria-hidden />
          {phone}
        </a>
      </span>
      {wa && (
        <a
          href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hello, I found ${fellowship} house fellowship on the Beautiful Gate website and I'd like to join.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp the ${role.toLowerCase()}`}
          className="inline-flex size-8 items-center justify-center rounded-full text-emerald-700 hover:bg-white"
        >
          <MessageCircle className="size-4" aria-hidden />
        </a>
      )}
    </div>
  );
}

function JoinForm({ fellowship, onCancel }: { fellowship: Result; onCancel: () => void }) {
  const [v, setV] = useState({ fullname: "", phone: "", email: "", consent: false });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      const res = await fetch("/api/fellowships/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...v, fellowshipId: fellowship.id }) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        if (body?.details) setErrors(body.details);
        throw new Error(body?.error === "Validation failed" ? "Please check the highlighted fields." : (body?.error ?? "Couldn't send"));
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="mt-4 flex gap-2 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
        <CheckCircle2 className="size-5 shrink-0" aria-hidden /> Thank you! We&apos;ve let the church know you&apos;d like to join {fellowship.name}. Someone will contact you soon.
      </p>
    );
  }
  const id = (k: string) => `jf-${fellowship.id}-${k}`;
  return (
    <form onSubmit={submit} className="mt-4 grid gap-3 rounded-2xl bg-sand/60 p-4 sm:grid-cols-2">
      <p className="text-sm font-semibold text-ink sm:col-span-2">Join {fellowship.name}</p>
      <div>
        <label htmlFor={id("name")} className={labelClass}>Your name</label>
        <input id={id("name")} value={v.fullname} onChange={(e) => setV({ ...v, fullname: e.target.value })} required autoComplete="name" className={fieldClass} />
        <FieldError messages={errors.fullname} />
      </div>
      <div>
        <label htmlFor={id("phone")} className={labelClass}>Phone number</label>
        <input id={id("phone")} type="tel" inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} required autoComplete="tel" className={fieldClass} />
        <FieldError messages={errors.phone} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={id("email")} className={labelClass}>
          Email <span className="font-normal text-stone">(optional)</span>
        </label>
        <input id={id("email")} type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} autoComplete="email" className={fieldClass} />
        <FieldError messages={errors.email} />
      </div>
      <label className="flex items-start gap-3 text-sm text-ink sm:col-span-2">
        <input type="checkbox" checked={v.consent} onChange={(e) => setV({ ...v, consent: e.target.checked })} required className="mt-0.5 size-5 accent-ink" />
        <span>
          I agree that the church may keep my name and contact details to connect me with this house fellowship.{" "}
          <a href="/privacy" target="_blank" className="font-semibold text-royal hover:underline">Privacy policy</a>
        </span>
      </label>
      <FieldError messages={errors.consent} />
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900 sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className={buttonVariants({ size: "lg" })}>
          {busy && <Loader2 className="animate-spin" aria-hidden />} Send request
        </button>
        <button type="button" onClick={onCancel} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancel
        </button>
      </div>
    </form>
  );
}
