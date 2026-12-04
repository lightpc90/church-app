import "server-only";
import { sendNotification, WebPushError } from "web-push";
import prisma from "./prisma";
import { site } from "./site";

/**
 * Phone alerts through the browser / installed web app (Web Push). Free: Google, Apple and Mozilla
 * deliver them. Needs VAPID keys on the server (generate once with `npx web-push generate-vapid-keys`):
 *   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, optional VAPID_SUBJECT (mailto: or https: contact).
 * iPhones only get them once the site is added to the Home Screen (iOS 16.4+).
 */

export const TOPICS = ["live", "prayer", "convert"] as const;
export type Topic = (typeof TOPICS)[number];

export const vapidPublicKey = () => process.env.VAPID_PUBLIC_KEY ?? null;
export const pushConfigured = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

/** What the service worker shows. `url` is opened when the notification is tapped (same site only). */
export type PushMessage = { title: string; body: string; url: string; tag?: string };

type Target = { id: string; endpoint: string; p256dh: string; auth: string };

function vapid() {
  return {
    subject: process.env.VAPID_SUBJECT || site.url,
    publicKey: process.env.VAPID_PUBLIC_KEY!,
    privateKey: process.env.VAPID_PRIVATE_KEY!,
  };
}

/**
 * Sends to each device. Devices the push service says are gone (404/410: uninstalled, permission
 * withdrawn) are deleted. Returns how many were delivered and the other errors.
 */
export async function pushTo(targets: Target[], message: PushMessage, ttlSeconds = 6 * 3600) {
  if (!pushConfigured() || !targets.length) return { sent: 0, errors: [] as string[] };
  const payload = JSON.stringify(message);
  const gone: string[] = [];
  const delivered: string[] = [];
  const errors: string[] = [];

  // Small batches: a big list of members shouldn't open hundreds of sockets at once.
  for (let i = 0; i < targets.length; i += 50) {
    await Promise.all(
      targets.slice(i, i + 50).map(async (t) => {
        try {
          await sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, {
            vapidDetails: vapid(),
            TTL: ttlSeconds,
            urgency: "high",
            timeout: 15_000,
          });
          delivered.push(t.id);
        } catch (e) {
          if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) gone.push(t.id);
          else errors.push(e instanceof WebPushError ? `${e.statusCode} ${e.body || e.message}`.trim() : e instanceof Error ? e.message : String(e));
        }
      })
    );
  }

  if (gone.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } }).catch(() => {});
  if (delivered.length) {
    await prisma.pushSubscription
      .updateMany({ where: { id: { in: delivered } }, data: { lastSentAt: new Date() } })
      .catch(() => {});
  }
  // Same failure on many devices: report it once.
  return { sent: delivered.length, errors: [...new Set(errors)].slice(0, 3) };
}

export async function pushTopic(topic: Topic, message: PushMessage, ttlSeconds?: number) {
  const targets = await prisma.pushSubscription.findMany({
    where: { topics: { has: topic } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  return pushTo(targets, message, ttlSeconds);
}

export async function countByTopic() {
  const counts = await Promise.all(TOPICS.map((t) => prisma.pushSubscription.count({ where: { topics: { has: t } } })));
  return Object.fromEntries(TOPICS.map((t, i) => [t, counts[i]])) as Record<Topic, number>;
}
