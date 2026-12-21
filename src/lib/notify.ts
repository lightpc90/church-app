import "server-only";
import type { FollowUp, NotificationSettings, PrayerRequest } from "@prisma/client";
import prisma from "./prisma";
import { ANONYMOUS, site } from "./site";
import { envRoles } from "./auth";
import { can, isRole, type Resource } from "./roles";
import { emailConfigured, envEmails, sendNotification } from "./email";
import { renderAlertEmail, type AlertEmail } from "./email-template";
import { countByTopic, pushConfigured, pushTo, type PushMessage } from "./push";

/**
 * Team alerts for new prayer requests and new converts.
 *
 * Phone alerts (free): Web Push to staff devices that turned alerts on (Overview tab, "Alerts on
 * this phone"). See push.ts for the server keys. The alert says what came in, not the person's
 * details: the dashboard link opens the record.
 *
 * Email goes through Resend (see email.ts): RESEND_API_KEY + NOTIFY_EMAIL_FROM. Default recipients come
 * from NOTIFY_PRAYER_EMAILS / NOTIFY_CONVERT_EMAILS; addresses a super admin saves on the
 * Notifications tab replace them. Each event is sent with an idempotency key, so it's emailed once.
 *
 * Super admins switch each channel on or off on the Notifications tab.
 */

export type Kind = "prayer" | "convert";
export type Channel = "push" | "email";
type Result = { ok: true } | { ok: false; error: string };

const DEFAULTS: Omit<NotificationSettings, "id" | "updatedAt"> = {
  key: "default",
  emailEnabled: false,
  pushEnabled: true,
  liveAutoAlert: true,
  prayerEmails: [],
  convertEmails: [],
  lastError: null,
  lastErrorAt: null,
  updatedBy: null,
};

const envDefaults = () => ({ prayer: envEmails("NOTIFY_PRAYER_EMAILS"), convert: envEmails("NOTIFY_CONVERT_EMAILS") });

export async function getNotificationSettings() {
  const row = await prisma.notificationSettings.findUnique({ where: { key: "default" } });
  if (row) return row;
  // Never saved on the dashboard yet: email is on if the server has recipients configured.
  const d = envDefaults();
  const emailEnabled = emailConfigured() && (d.prayer.length > 0 || d.convert.length > 0);
  return { ...DEFAULTS, emailEnabled, id: null, updatedAt: null };
}

/** Dashboard list if one is saved, else the server default from env. */
function emailRecipients(kind: Kind, s: { prayerEmails: string[]; convertEmails: string[] }) {
  const saved = kind === "prayer" ? s.prayerEmails : s.convertEmails;
  return saved.length ? saved : envDefaults()[kind];
}

type StoredSettings = Awaited<ReturnType<typeof getNotificationSettings>>;

export const publicSettings = (s: StoredSettings) => s;
export type PublicSettings = StoredSettings;

export async function providerStatus() {
  return {
    push: pushConfigured(),
    pushDevices: await countByTopic().catch(() => ({ live: 0, prayer: 0, convert: 0 })),
    email: emailConfigured(),
    emailDefaults: envDefaults(),
  };
}

export type ProviderStatus = Awaited<ReturnType<typeof providerStatus>>;

const STAFF_RESOURCE: Record<Kind, Resource> = { prayer: "prayerRequests", convert: "followUps" };

/**
 * Staff devices for an alert, limited to people who still have a role that can see it (from the
 * env lists or the Team tab), so removing someone from the team stops their alerts.
 */
async function staffTargets(kind: Kind) {
  const subs = await prisma.pushSubscription.findMany({
    where: { topics: { has: kind }, staffEmail: { not: null } },
    select: { id: true, endpoint: true, p256dh: true, auth: true, staffEmail: true },
  });
  if (!subs.length) return [];
  const resource = STAFF_RESOURCE[kind];
  const allowed = new Set(envRoles().filter((r) => can(r.role, "view", resource)).map((r) => r.email));
  const members = await prisma.teamMember.findMany({ where: { email: { in: subs.map((s) => s.staffEmail!) } } });
  for (const m of members) if (isRole(m.role) && can(m.role, "view", resource)) allowed.add(m.email.toLowerCase());
  return subs.filter((s) => allowed.has(s.staffEmail!.toLowerCase()));
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * `eventKey` identifies the event for idempotency, e.g. "prayer-request/<id>". `push` is the phone alert.
 * `email` is the designed version; `text` is the plain copy for email apps that don't show HTML.
 */
type Message = { eventKey: string; subject: string; text: string; email: AlertEmail; push: PushMessage };

function prayerMessage(r: Pick<PrayerRequest, "id" | "fullname" | "phone" | "prayerRequest">): Message {
  const anonymous = r.fullname === ANONYMOUS;
  return {
    eventKey: `prayer-request/${r.id}`,
    push: { title: "🙏 New prayer request", body: "Tap to open it on the dashboard.", url: "/admin?menu=prayer-requests", tag: `prayer-${r.id}` },
    subject: anonymous ? "New anonymous prayer request" : `New prayer request from ${r.fullname}`,
    text: [
      "🙏 New prayer request",
      `Name: ${r.fullname}`,
      `Phone: ${r.phone}`,
      "",
      clip(r.prayerRequest, 1200),
      "",
      `Open the dashboard: ${site.url}/admin?menu=prayer-requests`,
    ].join("\n"),
    email: {
      label: "Prayer request",
      heading: anonymous ? "Someone asked for prayer" : `${r.fullname} asked for prayer`,
      intro: anonymous
        ? "They chose not to give their name, so please don't ask for it if you call."
        : "A new prayer request came in through the church website.",
      fields: [
        { name: "Name", value: r.fullname },
        { name: "Phone", value: r.phone, tel: true },
      ],
      quote: { name: "Their request", text: clip(r.prayerRequest, 1200) },
      button: { label: "Open prayer requests", url: `${site.url}/admin?menu=prayer-requests` },
    },
  };
}

function convertMessage(r: Pick<FollowUp, "id" | "name" | "phone" | "address">): Message {
  return {
    eventKey: `new-convert/${r.id}`,
    push: { title: "✝️ New convert to follow up", body: "Tap to open the follow-up list.", url: "/admin?menu=follow-up", tag: `convert-${r.id}` },
    subject: `New convert to follow up: ${r.name}`,
    text: [
      "✝️ New convert to follow up",
      `Name: ${r.name}`,
      `Phone: ${r.phone}`,
      `Address: ${r.address}`,
      "",
      `Open the dashboard: ${site.url}/admin?menu=follow-up`,
    ].join("\n"),
    email: {
      label: "New convert",
      heading: `${r.name} is ready for follow-up`,
      intro: "A new convert left their details on the church website. A call soon would mean a lot.",
      fields: [
        { name: "Name", value: r.name },
        { name: "Phone", value: r.phone, tel: true },
        { name: "Address", value: r.address },
      ],
      button: { label: "Open the follow-up list", url: `${site.url}/admin?menu=follow-up` },
    },
  };
}

function joinMessage(r: { id: string; fullname: string; phone: string; fellowshipName: string; community: string }): Message {
  const where = r.community ? `${r.fellowshipName} (${r.community})` : r.fellowshipName;
  return {
    eventKey: `fellowship-join/${r.id}`,
    push: {
      title: "🏠 House fellowship join request",
      body: `Someone wants to join ${r.fellowshipName}. Tap to open.`,
      url: "/admin?menu=house-fellowship-centers",
      tag: `join-${r.id}`,
    },
    subject: `${r.fullname} wants to join ${r.fellowshipName} house fellowship`,
    text: [
      "🏠 House fellowship join request",
      `Name: ${r.fullname}`,
      `Phone: ${r.phone}`,
      `Fellowship: ${where}`,
      "",
      `Open the dashboard: ${site.url}/admin?menu=house-fellowship-centers`,
    ].join("\n"),
    email: {
      label: "House fellowship",
      heading: `${r.fullname} wants to join ${r.fellowshipName}`,
      intro: "A new join request came in through the church website.",
      fields: [
        { name: "Name", value: r.fullname },
        { name: "Phone", value: r.phone, tel: true },
        { name: "Fellowship", value: where },
      ],
      button: { label: "Open house fellowships", url: `${site.url}/admin?menu=house-fellowship-centers` },
    },
  };
}

// Test sends get a fresh id each time, so every "Send test" click sends.
const sample = {
  prayer: () => prayerMessage({ id: `test-${crypto.randomUUID()}`, fullname: "Test Person", phone: "0800 000 0000", prayerRequest: "This is a test alert from the church website. No action needed." }),
  convert: () => convertMessage({ id: `test-${crypto.randomUUID()}`, name: "Test Person", phone: "0800 000 0000", address: "This is a test alert from the church website." }),
};

/** Sends one channel for one kind. Ignores the on/off switch (used for "Send test"). */
export async function sendOne(kind: Kind, channel: Channel, message: Message, settings?: StoredSettings): Promise<Result> {
  const s = settings ?? (await getNotificationSettings());
  if (channel === "push") {
    if (!pushConfigured()) return { ok: false, error: "Phone alerts aren't set up on the server (VAPID keys)" };
    const targets = await staffTargets(kind);
    if (!targets.length) return { ok: true }; // nobody has turned them on yet
    const r = await pushTo(targets, message.push, 24 * 3600);
    return r.errors.length && !r.sent ? { ok: false, error: `Phone alerts: ${r.errors.join("; ")}` } : { ok: true };
  }
  const to = emailRecipients(kind, s);
  if (!to.length) return { ok: false, error: "No email recipients are set for this alert" };
  const sent = await sendNotification({
    to,
    subject: message.subject,
    text: message.text,
    html: renderAlertEmail(message.email),
    idempotencyKey: message.eventKey,
    tags: { event: kind === "prayer" ? "prayer_request" : "new_convert" },
  });
  return sent.ok ? { ok: true } : { ok: false, error: sent.error };
}

export const sendTest = (kind: Kind) => sendOne(kind, "email", sample[kind]());

async function dispatch(kind: Kind, message: Message) {
  const s = await getNotificationSettings();
  const jobs: Promise<Result>[] = [];
  if (s.pushEnabled) jobs.push(sendOne(kind, "push", message, s));
  if (s.emailEnabled && emailRecipients(kind, s).length) {
    jobs.push(sendOne(kind, "email", message, s));
  }
  const errors = (await Promise.all(jobs)).flatMap((r) => (r.ok ? [] : [r.error]));
  if (errors.length) {
    console.error(`[notify] ${kind} alert failed:`, errors);
    // Shown on the Notifications tab so a super admin can spot a broken setup.
    const failure = { lastError: errors.join(" · "), lastErrorAt: new Date() };
    await prisma.notificationSettings
      // Creating the row must keep the effective on/off state (email may be on via env defaults).
      .upsert({
        where: { key: "default" },
        update: failure,
        create: { key: "default", emailEnabled: s.emailEnabled, pushEnabled: s.pushEnabled, liveAutoAlert: s.liveAutoAlert, ...failure },
      })
      .catch(() => {});
  }
}

export const notifyPrayerRequest = (record: unknown) => dispatch("prayer", prayerMessage(record as PrayerRequest));
export const notifyNewConvert = (record: unknown) => dispatch("convert", convertMessage(record as FollowUp));
/** House fellowship join requests go to the follow-up (new convert) contacts. */
export const notifyFellowshipJoin = (record: Parameters<typeof joinMessage>[0]) => dispatch("convert", joinMessage(record));
