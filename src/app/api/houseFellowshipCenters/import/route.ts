import { z } from "zod";
import prisma from "@/lib/prisma";
import { authorize, fail, json, serverError } from "@/lib/api";

// Upload from the House Fellowships tab. The browser reads the CSV/Excel file and sends rows.
// "replace": the uploaded list becomes the whole list. "merge": rows update the fellowship with
// the same name (case-insensitive) and new names are added; fellowships not in the file stay.

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => v ?? "");
const optionalPhone = z
  .union([z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, "Phone numbers need 7 to 20 digits"), z.literal(""), z.null()])
  .optional()
  .transform((v) => v || null);
const coord = (min: number, max: number) => z.number().min(min).max(max).nullable().optional().transform((v) => v ?? null);

const rowSchema = z.object({
  center: z.string().trim().min(1, "Fellowship name is missing").max(200),
  address: z.string().trim().min(1, "Address is missing").max(500),
  zone: optionalText(200),
  teacher: optionalText(200),
  teacher_phone: optionalPhone,
  host: optionalText(200),
  host_phone: optionalPhone,
  lat: coord(-90, 90),
  lng: coord(-180, 180),
});

const bodySchema = z.object({
  mode: z.enum(["replace", "merge"]),
  rows: z.array(rowSchema).min(1, "The file has no fellowships").max(1000, "At most 1,000 rows"),
});

export async function POST(req: Request) {
  const { denied } = await authorize("manage", "houseFellowships");
  if (denied) return denied;
  const raw = await req.json().catch(() => undefined);
  if (raw === undefined) return fail(400, "Request body must be valid JSON");
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const row = first.path[0] === "rows" && typeof first.path[1] === "number" ? ` (row ${first.path[1] + 2})` : "";
    return fail(422, `${first.message}${row}`);
  }
  const { mode, rows } = parsed.data;

  const names = rows.map((r) => r.center.toLowerCase());
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) return fail(422, `“${rows[names.indexOf(dup)].center}” appears more than once in the file.`);

  // A position given in the file belongs to that address; without one, it's looked up later.
  const toData = (r: z.infer<typeof rowSchema>) => ({
    ...r,
    locatedFor: r.lat !== null && r.lng !== null ? r.address : null,
    lat: r.lat !== null && r.lng !== null ? r.lat : null,
    lng: r.lat !== null && r.lng !== null ? r.lng : null,
  });

  try {
    if (mode === "replace") {
      const [, created] = await prisma.$transaction([prisma.houseFellowship.deleteMany({}), prisma.houseFellowship.createMany({ data: rows.map(toData) })]);
      return json({ success: true, data: { added: created.count, updated: 0, removed: true } });
    }
    const existing = await prisma.houseFellowship.findMany({ select: { id: true, center: true, address: true, lat: true, lng: true, locatedFor: true } });
    const byName = new Map(existing.map((e) => [e.center.trim().toLowerCase(), e]));
    let added = 0;
    let updated = 0;
    for (const r of rows) {
      const found = byName.get(r.center.toLowerCase());
      const data = toData(r);
      if (!found) {
        await prisma.houseFellowship.create({ data });
        added++;
        continue;
      }
      // Same address and no new position in the file: keep the position already found.
      const keepPosition = data.lat === null && found.locatedFor === r.address;
      await prisma.houseFellowship.update({
        where: { id: found.id },
        data: keepPosition ? { ...data, lat: found.lat, lng: found.lng, locatedFor: found.locatedFor } : data,
      });
      updated++;
    }
    return json({ success: true, data: { added, updated, removed: false } });
  } catch (e) {
    return serverError("import house fellowships", e);
  }
}
