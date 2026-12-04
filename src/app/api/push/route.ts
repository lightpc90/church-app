import { z } from "zod";
import prisma from "@/lib/prisma";
import { fail, json, parseBody, serverError } from "@/lib/api";
import { getStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { pushTo, type Topic } from "@/lib/push";
import { rateLimited } from "@/lib/rate-limit";

// Phone alerts for this browser/device.
// "live" is open to anyone (service alerts); "prayer" and "convert" need a staff role that can see
// prayer requests / follow-ups, and remember the staff email.

const subscription = z.object({
  endpoint: z.url().max(1000).refine((u) => u.startsWith("https://"), "Invalid push endpoint"),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
});

const putSchema = z.object({
  subscription,
  // Only the topics given change; the others keep their current setting.
  topics: z.object({ live: z.boolean(), prayer: z.boolean(), convert: z.boolean() }).partial(),
});

const endpointSchema = z.object({ endpoint: z.string().max(1000) });
const testSchema = endpointSchema.extend({ test: z.literal(true) });

const STAFF_TOPICS = { prayer: "prayerRequests", convert: "followUps" } as const;

/** Which topics this device is subscribed to (for showing the switches). */
export async function POST(req: Request) {
  if (rateLimited(req, "push", 60, 60_000)) return fail(429, "Too many requests. Please wait a minute.");
  const raw = await req.json().catch(() => undefined);

  // "Send a test to this phone" (staff only).
  const test = testSchema.safeParse(raw);
  if (test.success) {
    const staff = await getStaff();
    if (staff.status !== "ok") return fail(403, "Staff only");
    const sub = await prisma.pushSubscription.findUnique({ where: { endpoint: test.data.endpoint } });
    if (!sub) return fail(404, "This phone isn't set up for alerts yet");
    const r = await pushTo([sub], {
      title: "Test alert",
      body: "Alerts are working on this phone.",
      url: "/admin",
      tag: "test",
    });
    return r.sent ? json({ success: true }) : fail(502, r.errors[0] ?? "Couldn't send. Turn alerts off and on again.");
  }

  const body = endpointSchema.safeParse(raw);
  if (!body.success) return fail(422, "Validation failed");
  const sub = await prisma.pushSubscription.findUnique({ where: { endpoint: body.data.endpoint }, select: { topics: true } });
  return json({ success: true, data: { topics: sub?.topics ?? [] } });
}

export async function PUT(req: Request) {
  if (rateLimited(req, "push", 60, 60_000)) return fail(429, "Too many requests. Please wait a minute.");
  const body = await parseBody(req, putSchema);
  if (body.error) return body.error;
  const { subscription: s, topics } = body.data;

  let staffEmail: string | undefined;
  for (const [topic, resource] of Object.entries(STAFF_TOPICS)) {
    if (topics[topic as keyof typeof STAFF_TOPICS] !== true) continue;
    const staff = await getStaff();
    if (staff.status !== "ok" || !can(staff.role, "view", resource)) {
      return fail(403, "You don't have access to these alerts");
    }
    staffEmail = staff.email;
  }

  try {
    const existing = await prisma.pushSubscription.findUnique({ where: { endpoint: s.endpoint } });
    const set = new Set<string>(existing?.topics ?? []);
    for (const [t, on] of Object.entries(topics) as [Topic, boolean | undefined][]) {
      if (on === true) set.add(t);
      if (on === false) set.delete(t);
    }
    const next = [...set];
    if (!next.length) {
      if (existing) await prisma.pushSubscription.delete({ where: { id: existing.id } });
      return json({ success: true, data: { topics: [] } });
    }
    const staffLeft = next.some((t) => t in STAFF_TOPICS);
    const data = {
      p256dh: s.keys.p256dh,
      auth: s.keys.auth,
      topics: next,
      staffEmail: staffLeft ? (staffEmail ?? existing?.staffEmail ?? null) : null,
      userAgent: req.headers.get("user-agent")?.slice(0, 200) ?? null,
    };
    const saved = await prisma.pushSubscription.upsert({
      where: { endpoint: s.endpoint },
      create: { endpoint: s.endpoint, ...data },
      update: data,
    });
    return json({ success: true, data: { topics: saved.topics } });
  } catch (e) {
    return serverError("save push subscription", e);
  }
}

/** Turns off every alert for this device. */
export async function DELETE(req: Request) {
  const body = await parseBody(req, endpointSchema);
  if (body.error) return body.error;
  await prisma.pushSubscription.deleteMany({ where: { endpoint: body.data.endpoint } }).catch(() => {});
  return json({ success: true });
}
