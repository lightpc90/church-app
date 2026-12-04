import "server-only";
import { Prisma } from "@prisma/client";
import prisma from "./prisma";
import { site } from "./site";
import { getNotificationSettings } from "./notify";
import { pushConfigured, pushTopic } from "./push";
import type { FeaturedVideo } from "./youtube";

/** Where "we're live" links point: the player on the Online Church page. */
export const LIVE_PATH = "/online-church#live";
export const liveUrl = `${site.url}${LIVE_PATH}`;

/** A service is announced once: another alert within this window counts as a repeat. */
const WINDOW_MS = 3 * 3600_000;

export async function recentAnnouncements(take = 5) {
  return prisma.liveAnnouncement.findMany({ orderBy: { createdAt: "desc" }, take });
}

const lastAnnouncement = () =>
  prisma.liveAnnouncement.findFirst({ where: { createdAt: { gte: new Date(Date.now() - WINDOW_MS) } }, orderBy: { createdAt: "desc" } });

async function send(key: string, video: FeaturedVideo | null, source: "auto" | "dashboard", sentBy?: string) {
  const title = video?.isLive ? video.title : "Join the service now";
  // Claim the key first, so two servers noticing the stream at once send one alert.
  const row = await prisma.liveAnnouncement.create({
    data: { key, videoId: video?.isLive ? video.videoId : null, title, source, sentBy },
  });
  // Late delivery is pointless: drop the alert if the phone is offline for over 2 hours.
  const r = await pushTopic("live", { title: "🔴 We're live", body: title, url: LIVE_PATH, tag: "live" }, 2 * 3600);
  await prisma.liveAnnouncement.update({ where: { id: row.id }, data: { devices: r.sent } }).catch(() => {});
  if (r.errors.length) console.error("[live] some alerts failed:", r.errors);
  return { ...row, devices: r.sent };
}

/**
 * Called after the live player renders. If YouTube shows a live stream and nobody has announced
 * this service yet, alert everyone who turned on live alerts.
 */
export async function autoAnnounce(video: FeaturedVideo | null) {
  if (!video?.isLive || !pushConfigured()) return;
  try {
    const settings = await getNotificationSettings();
    if (!settings.liveAutoAlert || (await lastAnnouncement())) return;
    await send(video.videoId, video, "auto");
  } catch (e) {
    // Unique key taken: another request announced this stream first.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return;
    console.error("[live] auto alert failed:", e);
  }
}

/** "Alert app users" on the dashboard. Without `again`, a service already announced isn't repeated. */
export async function announceFromDashboard(video: FeaturedVideo | null, sentBy: string, again = false) {
  if (!again) {
    const last = await lastAnnouncement();
    if (last) return { already: last };
  }
  return { sent: await send(`dashboard-${Date.now()}`, video, "dashboard", sentBy) };
}
