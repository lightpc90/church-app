import { z } from "zod";
import prisma from "@/lib/prisma";
import { authorize, json, parseBody, serverError } from "@/lib/api";
import { getNotificationSettings, publicSettings } from "@/lib/notify";

// Super admins only (the "notifications" resource).

const emails = z
  .array(z.string().trim().toLowerCase().pipe(z.email("One of the emails isn't valid")))
  .max(20, "At most 20 emails")
  .transform((list) => [...new Set(list)]);

const settingsSchema = z.object({
  emailEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  liveAutoAlert: z.boolean(),
  prayerEmails: emails,
  convertEmails: emails,
});

export async function GET() {
  const { denied } = await authorize("view", "notifications");
  if (denied) return denied;
  try {
    return json({ success: true, data: publicSettings(await getNotificationSettings()) });
  } catch (e) {
    return serverError("fetch notification settings", e);
  }
}

export async function PUT(req: Request) {
  const { staff, denied } = await authorize("manage", "notifications");
  if (denied) return denied;
  const body = await parseBody(req, settingsSchema, true);
  if (body.error) return body.error;
  const data = { ...body.data, updatedBy: staff.name };
  try {
    const saved = await prisma.notificationSettings.upsert({
      where: { key: "default" },
      create: { key: "default", ...data },
      update: data,
    });
    return json({ success: true, data: publicSettings(saved) });
  } catch (e) {
    return serverError("save notification settings", e);
  }
}

/** Clears the "last error" banner. */
export async function DELETE() {
  const { denied } = await authorize("manage", "notifications");
  if (denied) return denied;
  await prisma.notificationSettings
    .update({ where: { key: "default" }, data: { lastError: null, lastErrorAt: null } })
    .catch(() => {});
  return json({ success: true });
}
