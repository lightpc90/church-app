import "server-only";
import { site } from "./site";

/**
 * Address → map position with OpenStreetMap's Nominatim service (free). Its usage policy asks
 * for at most one request a second, an identifying User-Agent and caching, so calls are queued
 * one at a time and results are cached in memory. Searches are kept to Nigeria and prefer Lagos.
 */
export type GeoPoint = { lat: number; lng: number };
export type GeoResult = GeoPoint & { label: string; approximate: boolean };

const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = `RCCGBeautifulGateWebsite/1.0 (+${site.url})`;
// Lagos and its neighbours (Lekki–Epe corridor included): left, top, right, bottom.
const VIEWBOX = "2.70,6.75,4.35,6.35";

const cache = new Map<string, GeoResult | null>();
let queue: Promise<unknown> = Promise.resolve();
let last = 0;

/** Runs `fn` after the previous call, at least 1.1 s apart (per server instance). */
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    return fn();
  });
  queue = run.catch(() => {});
  return run;
}

/**
 * One OpenStreetMap search. Several places in Lagos share a name (an "Abijo Close" in Ikoyi as
 * well as Abijo near Lakowe), so it asks for a few matches and takes the one nearest the church.
 */
async function search(q: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const url = `${ENDPOINT}?${new URLSearchParams({ q, format: "jsonv2", limit: "5", countrycodes: "ng", viewbox: VIEWBOX, bounded: "0", "accept-language": "en" })}`;
  const res = await throttled(() => fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(8000) }));
  if (!res.ok) throw new Error(`OpenStreetMap search failed (${res.status})`);
  const hits = ((await res.json()) as { lat: string; lon: string; display_name: string }[]).map((h) => ({
    lat: Number(h.lat),
    lng: Number(h.lon),
    label: h.display_name,
  }));
  if (!hits.length) return null;
  return hits.reduce((best, h) => (distanceKm(h, site.coordinates) < distanceKm(best, site.coordinates) ? h : best));
}

const withLagos = (q: string) => (/lagos/i.test(q) ? q : `${q}, Lagos`);

/**
 * Finds an address. Street addresses in Lagos are often missing from OpenStreetMap, so if the full
 * address isn't found it tries each area named in it on its own ("Badore", then "Ajah"), skipping
 * parts that start with a house number. Up to three tries; `approximate` is true when only an area
 * was found.
 */
export async function geocode(address: string): Promise<GeoResult | null> {
  const clean = address.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  const key = clean.toLowerCase();
  if (cache.has(key)) return cache.get(key)!;

  const parts = clean.split(",").map((p) => p.trim()).filter(Boolean);
  const areas = parts.length > 1 ? parts.filter((p) => !/^\d/.test(p) && !/^lagos( state)?$/i.test(p)) : [];
  const tries = [...new Set([clean, ...areas])].filter((t) => t.length >= 3).slice(0, 3);
  let result: GeoResult | null = null;
  for (const [i, t] of tries.entries()) {
    const hit = await search(withLagos(t));
    if (hit) {
      result = { ...hit, approximate: i > 0 };
      break;
    }
  }
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  cache.set(key, result);
  return result;
}

/** Great-circle distance in km. */
export function distanceKm(a: GeoPoint, b: GeoPoint) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
