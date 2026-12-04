import { z } from "zod";
import { authorize, json, parseBody, serverError } from "@/lib/api";
import { announceFromDashboard } from "@/lib/live";
import { pushConfigured } from "@/lib/push";
import { getFeaturedVideo } from "@/lib/youtube";

// "Alert app users" on the Go live tab (the "live" resource: super admins, admins, pastors, media).

const schema = z.object({ again: z.boolean().optional() });

export async function POST(req: Request) {
  const { staff, denied } = await authorize("manage", "live");
  if (denied) return denied;
  const body = await parseBody(req, schema);
  if (body.error) return body.error;
  if (!pushConfigured()) return json({ success: false, error: "Phone alerts aren't set up on the server yet (VAPID keys)." }, 503);
  try {
    const video = await getFeaturedVideo();
    const r = await announceFromDashboard(video, staff.name, body.data.again);
    return json({ success: true, data: r });
  } catch (e) {
    return serverError("send live alert", e);
  }
}
