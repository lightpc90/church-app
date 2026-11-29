import prisma from "@/lib/prisma";
import { authorize, json, serverError } from "@/lib/api";
import { geocode } from "@/lib/geocode";

// "Find map positions" on the House Fellowships tab. Looks up a few fellowships per call
// (OpenStreetMap allows one lookup a second), so the dashboard calls it repeatedly and shows
// progress. A fellowship needs a position when it has none for its current address.
const PER_CALL = 4;
const FAILED = "not-found:";

export async function POST() {
  const { denied } = await authorize("manage", "houseFellowships");
  if (denied) return denied;
  try {
    const all = await prisma.houseFellowship.findMany({ select: { id: true, center: true, address: true, zone: true, locatedFor: true } });
    const todo = all.filter((f) => f.locatedFor !== f.address && f.locatedFor !== FAILED + f.address);
    const notFound: string[] = [];
    for (const f of todo.slice(0, PER_CALL)) {
      // Try the address; if that fails, the community (zone) gives an approximate position.
      const hit = (await geocode(f.address)) ?? (f.zone ? await geocode(f.zone) : null);
      if (hit) await prisma.houseFellowship.update({ where: { id: f.id }, data: { lat: hit.lat, lng: hit.lng, locatedFor: f.address } });
      else {
        await prisma.houseFellowship.update({ where: { id: f.id }, data: { lat: null, lng: null, locatedFor: FAILED + f.address } });
        notFound.push(f.center);
      }
    }
    return json({ success: true, data: { remaining: Math.max(0, todo.length - PER_CALL), notFound } });
  } catch (e) {
    return serverError("find map positions", e);
  }
}
