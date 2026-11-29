import { z } from "zod";
import prisma from "@/lib/prisma";
import { fail, json, serverError } from "@/lib/api";
import { notifyFellowshipJoin } from "@/lib/notify";
import { rateLimited } from "@/lib/rate-limit";

// "Request to join" from the public finder. Shows on the House Fellowships tab and alerts the
// follow-up contacts (Notifications tab), who connect the person with the fellowship.
const schema = z.object({
  fellowshipId: z.string().regex(/^[a-f0-9]{24}$/i, "Choose a fellowship"),
  fullname: z.string().trim().min(2, "Enter your name").max(120),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number"),
  email: z.union([z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")), z.literal("")]).optional().transform((v) => v || null),
  consent: z.literal(true, "Please tick the box to agree before sending."),
});

export async function POST(req: Request) {
  if (rateLimited(req, "fellowship-join", 5, 10 * 60_000)) return fail(429, "Too many requests. Please try again later.");
  const raw = await req.json().catch(() => undefined);
  if (raw === undefined) return fail(400, "Request body must be valid JSON");
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return fail(422, "Validation failed", z.flattenError(parsed.error).fieldErrors);
  const { fellowshipId, fullname, phone, email } = parsed.data;
  try {
    const f = await prisma.houseFellowship.findUnique({ where: { id: fellowshipId }, select: { id: true, center: true, zone: true } });
    if (!f) return fail(404, "That fellowship is no longer listed. Please search again.");
    const record = await prisma.fellowshipJoinRequest.create({
      data: { fellowshipId: f.id, fellowshipName: f.center, community: f.zone, fullname, phone, email },
    });
    await notifyFellowshipJoin(record).catch((e) => console.error("[fellowship-join] alert failed:", e));
    return json({ success: true, data: { fellowship: f.center } }, 201);
  } catch (e) {
    return serverError("send join request", e);
  }
}
