import { z } from "zod";
import prisma from "@/lib/prisma";
import { fail, json, serverError } from "@/lib/api";
import { distanceKm, geocode } from "@/lib/geocode";
import { rateLimited } from "@/lib/rate-limit";

// Public "find a house fellowship near me". Takes a typed address (looked up on OpenStreetMap,
// not stored) or the phone's position, and returns the closest fellowships: name, community and
// the teacher's and host's phone numbers. Never the street address.

const query = z.union([
  z.object({ q: z.string().trim().min(3, "Type an address or area").max(200) }),
  z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }),
]);
const RESULTS = 3;

export async function GET(req: Request) {
  if (rateLimited(req, "fellowship-near", 15, 60_000)) return fail(429, "Too many searches. Please wait a minute and try again.");
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = query.safeParse(params.q !== undefined ? { q: params.q } : params);
  if (!parsed.success) return fail(422, parsed.error.issues[0].message);

  try {
    let from: { lat: number; lng: number };
    let matched: { label: string; approximate: boolean } | null = null;
    if ("q" in parsed.data) {
      let hit;
      try {
        hit = await geocode(parsed.data.q);
      } catch (e) {
        console.error("[fellowships/near] map search failed:", e);
        return fail(503, "The address search isn't working right now. Tap “Use my current location”, or contact the church below.", { code: "map-down" });
      }
      if (!hit) {
        return fail(404, "We couldn't find that address on the map. Try your area or a landmark, e.g. “Abijo GRA” or “Lakowe”.", { code: "not-found" });
      }
      from = hit;
      matched = { label: hit.label.split(",").slice(0, 3).join(","), approximate: hit.approximate };
    } else {
      from = parsed.data;
    }

    const all = await prisma.houseFellowship.findMany({
      where: { lat: { not: null }, lng: { not: null } },
      select: { id: true, center: true, zone: true, address: true, locatedFor: true, lat: true, lng: true, teacher_phone: true, host_phone: true },
    });
    const nearest = all
      // Only positions found for the current address count.
      .filter((f) => f.locatedFor === f.address)
      .map((f) => ({ f, km: distanceKm(from, { lat: f.lat!, lng: f.lng! }) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, RESULTS)
      .map(({ f, km }) => ({
        id: f.id,
        name: f.center,
        community: f.zone,
        teacherPhone: f.teacher_phone,
        hostPhone: f.host_phone,
        km: Math.round(km * 10) / 10,
      }));
    return json({ success: true, data: nearest, matched });
  } catch (e) {
    return serverError("find house fellowships", e);
  }
}
