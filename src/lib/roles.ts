// Who can do what in the admin dashboard. Pure module: used by server code (API checks,
// page rendering) and client components (hiding buttons). Server checks are the real gate.

export const ROLES = ["superadmin", "admin", "pastor", "hod", "workerDesk", "childrenDesk", "media"] as const;
export type Role = (typeof ROLES)[number];

export const roleLabels: Record<Role, string> = {
  superadmin: "Super admin",
  admin: "Admin",
  pastor: "Pastor",
  hod: "Head of department",
  workerDesk: "Workers' desk",
  childrenDesk: "Children's desk",
  media: "Media (live)",
};

export const roleDescriptions: Record<Role, string> = {
  superadmin: "Everything, plus managing the team, notifications, integrations and backups.",
  admin: "Everything on the dashboard, including deleting records. Can't manage the team or notifications.",
  pastor: "Sends live service alerts, and sees prayer requests, testimonies, follow-ups, messages, registrations, workers and attendance, and can mark them handled. Can't delete.",
  hod: "Sees registrations and the workers in their own department, approves their workers and sees their attendance.",
  workerDesk: "Only the Workers' desk: checks in workers who can't do it themselves, and registers new workers.",
  childrenDesk: "Only the Children's desk: checks children in, and registers new children.",
  media: "Only the Live tab: shares the live service link on WhatsApp and alerts app users when a service starts.",
};

export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);

/** Higher wins when someone has several sources of access. */
export const roleRank = (r: Role) => ROLES.length - ROLES.indexOf(r);
export const highestRole = (roles: Role[]) =>
  roles.reduce<Role | null>((best, r) => (!best || roleRank(r) > roleRank(best) ? r : best), null);

export type Resource =
  | "overview"
  | "prayerRequests"
  | "testimonies"
  | "followUps"
  | "enquiries"
  | "registrations"
  | "houseFellowships"
  | "workers"
  | "attendance"
  | "deskWorkers"
  | "deskChildren"
  | "events"
  | "churchDetails"
  | "live"
  | "users"
  | "team"
  | "notifications"
  | "integrations"
  | "backup";

/** view: read · handle: mark handled / reopen · manage: create, edit, delete */
export type Action = "view" | "handle" | "manage";

const ALL: Action[] = ["view", "handle", "manage"];
const VIEW: Action[] = ["view"];
const PASTORAL: Action[] = ["view", "handle"];

const permissions: Record<Role, Partial<Record<Resource, Action[]>>> = {
  superadmin: {
    overview: VIEW,
    prayerRequests: ALL,
    testimonies: ALL,
    followUps: ALL,
    enquiries: ALL,
    registrations: ALL,
    houseFellowships: ALL,
    workers: ALL,
    attendance: ALL,
    deskWorkers: ALL,
    deskChildren: ALL,
    events: ALL,
    churchDetails: ALL,
    live: ALL,
    users: ALL,
    team: ALL,
    notifications: ALL,
    integrations: ALL,
    backup: ALL,
  },
  admin: {
    overview: VIEW,
    prayerRequests: ALL,
    testimonies: ALL,
    followUps: ALL,
    enquiries: ALL,
    registrations: ALL,
    houseFellowships: ALL,
    workers: ALL,
    attendance: ALL,
    deskWorkers: ALL,
    deskChildren: ALL,
    events: ALL,
    churchDetails: ALL,
    live: ALL,
    users: ALL,
  },
  pastor: {
    overview: VIEW,
    prayerRequests: PASTORAL,
    testimonies: PASTORAL,
    followUps: PASTORAL,
    enquiries: PASTORAL,
    registrations: VIEW,
    // "handle" = mark house fellowship join requests handled
    houseFellowships: PASTORAL,
    workers: VIEW,
    attendance: VIEW,
    deskWorkers: PASTORAL,
    deskChildren: PASTORAL,
    live: ALL,
  },
  hod: {
    overview: VIEW,
    registrations: VIEW,
    // "handle" = approve or deactivate workers, limited to their own department (scopes.ts)
    workers: PASTORAL,
    attendance: VIEW,
  },
  // Desk roles see only their desk: no overview, no other records.
  workerDesk: {
    deskWorkers: PASTORAL,
  },
  childrenDesk: {
    deskChildren: PASTORAL,
  },
  media: {
    live: ALL,
  },
};

export function can(role: Role | null | undefined, action: Action, resource: Resource) {
  return !!role && !!permissions[role][resource]?.includes(action);
}

/** Maps an admin API collection endpoint to its resource, for client-side button visibility. */
export function resourceForEndpoint(endpoint: string): Resource | null {
  const map: [string, Resource][] = [
    ["/api/prayer-request", "prayerRequests"],
    ["/api/testimony", "testimonies"],
    ["/api/followUps", "followUps"],
    ["/api/enquiry", "enquiries"],
    ["/api/naturalGroups", "registrations"],
    ["/api/ministries", "registrations"],
    ["/api/houseFellowshipCenters", "houseFellowships"],
    ["/api/fellowships", "houseFellowships"],
    ["/api/workers", "workers"],
    ["/api/events", "events"],
    ["/api/users", "users"],
  ];
  return map.find(([prefix]) => endpoint.startsWith(prefix))?.[1] ?? null;
}
