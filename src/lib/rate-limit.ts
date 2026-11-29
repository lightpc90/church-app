import "server-only";

// Best-effort, per server instance: enough to stop one visitor hammering a public endpoint
// (each house fellowship search costs a call to OpenStreetMap).
const hits = new Map<string, number[]>();

export function rateLimited(req: Request, bucket: string, max: number, windowMs: number) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.delete(hits.keys().next().value!);
  return recent.length > max;
}
