import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { getStaff, envRoles, type StaffMember } from "@/lib/auth";
import { adminQueries, approvedWorker, getOpenCounts, getOverview, loadAttendance, loadChildrenDesk, loadWorkerDesk } from "@/lib/admin-data";
import { getNotificationSettings, providerStatus, publicSettings } from "@/lib/notify";
import { can } from "@/lib/roles";
import prisma from "@/lib/prisma";
import { departmentOptions } from "@/lib/departments";
import { workerScope } from "@/lib/scopes";
import TabLinks, { type TabBadges } from "@/components/admin/TabLinks";
import { AdminTabs } from "@/components/admin/tabs-config";
import { AdminPanel, AdminSection } from "@/components/admin/AdminCard";
import TabSkeleton from "@/components/admin/TabSkeleton";
import { StaffProvider } from "@/components/admin/StaffContext";
import { TabParamsEnum } from "@/components/enums/Enums";
import Overview from "@/components/admin/tabs/Overview";
import Registrations, { loadRegistrations } from "@/components/admin/tabs/Registrations";
import HouseFellowshipManager from "@/components/admin/tabs/HouseFellowshipManager";
import AttendanceReport from "@/components/admin/tabs/AttendanceReport";
import IntegrationsPanel from "@/components/admin/tabs/IntegrationsPanel";
import WorkersManager from "@/components/admin/tabs/WorkersManager";
import ChildrenDeskTab from "@/components/admin/tabs/ChildrenDeskTab";
import WorkerDesk from "@/components/desk/WorkerDesk";
import EventsManager from "@/components/admin/tabs/EventsManager";
import BackupPanel from "@/components/admin/tabs/BackupPanel";
import { lastBackup } from "@/lib/backup";
import { instagramStatus } from "@/lib/instagram";
import TeamManager from "@/components/admin/tabs/TeamManager";
import NotificationSettingsForm from "@/components/admin/tabs/NotificationSettingsForm";
import ChurchDetailsForm from "@/components/admin/tabs/ChurchDetailsForm";
import LivePanel from "@/components/admin/tabs/LivePanel";
import PhoneAlertsCard from "@/components/admin/PhoneAlertsCard";
import type { PushTopic } from "@/components/pwa/usePushAlerts";
import { countByTopic, pushConfigured, vapidPublicKey } from "@/lib/push";
import { liveUrl, recentAnnouncements } from "@/lib/live";
import { getFeaturedVideo } from "@/lib/youtube";
import { DEFAULT_CHURCH_DETAILS, type FundKey } from "@/lib/church-details-data";
import {
  EnquiriesTable,
  FollowUpTable,
  PrayerRequestsTable,
  TestimoniesTable,
} from "@/components/admin/tables";

export const metadata = { title: "Admin Dashboard", robots: { index: false } };
// Always show the latest submissions.
export const dynamic = "force-dynamic";

const descriptions: Partial<Record<TabParamsEnum, string>> = {
  [TabParamsEnum.OVERVIEW]: "What's come in through the website.",
  [TabParamsEnum.PRAYER_REQUESTS]: "Requests for the pastoral and prayer team. Treat these as confidential.",
  [TabParamsEnum.TESTIMONIES]: "Testimonies shared through the website.",
  [TabParamsEnum.FOLLOW_UP]: "New converts from “How can I be saved?”. Reach out to each person.",
  [TabParamsEnum.ENQUIRIES]: "Messages from the contact form.",
  [TabParamsEnum.REGISTRATIONS]: "Sign-ups for natural groups and ministries.",
  [TabParamsEnum.HOUSE_FELLOWSHIP]: "Fellowship centers, and requests to join from the website's “near me” search. Upload a CSV or Excel file to update the list.",
  [TabParamsEnum.WORKERS]: "Members serving across departments. New registrations from the Workers' portal need approval.",
  [TabParamsEnum.WORKER_DESK]: "Check in workers who can't do it on their own phone, and register new workers. Works through network drops.",
  [TabParamsEnum.CHILDREN_DESK]: "Check children in, and register new children with their parent or guardian present.",
  [TabParamsEnum.EVENTS]: "Events shown on the public Events page.",
  [TabParamsEnum.CHURCH_DETAILS]: "The church's phone numbers, email, address and the bank accounts on the Give page.",
  [TabParamsEnum.ATTENDANCE]: "Sunday check-ins from the Workers' portal (6:30 to 8:00 AM, within 100 m of the church).",
  [TabParamsEnum.TEAM]: "Who can sign in to this dashboard, and what each person can see and do.",
  [TabParamsEnum.INTEGRATIONS]: "Connections to other services, like the Instagram feed on the home page.",
  [TabParamsEnum.BACKUP]: "Download a copy of everything saved in the app, so nothing is lost if the database fails.",
  [TabParamsEnum.NOTIFICATIONS]: "Alert the team on their phones or by email when a prayer request or new convert comes in.",
  [TabParamsEnum.LIVE]: "When a service starts: share the live link to WhatsApp groups, and alert everyone who turned on live alerts.",
};

async function renderTab(menu: TabParamsEnum, staff: StaffMember, group?: string, date?: string): Promise<ReactNode> {
  switch (menu) {
    case TabParamsEnum.PRAYER_REQUESTS:
      return <PrayerRequestsTable data={await adminQueries.prayerRequests()} />;
    case TabParamsEnum.TESTIMONIES:
      return <TestimoniesTable data={await adminQueries.testimonies()} />;
    case TabParamsEnum.FOLLOW_UP:
      return <FollowUpTable data={await adminQueries.followUps()} />;
    case TabParamsEnum.ENQUIRIES:
      return <EnquiriesTable data={await adminQueries.enquiries()} />;
    case TabParamsEnum.REGISTRATIONS:
      return <Registrations data={await loadRegistrations(group)} />;
    case TabParamsEnum.HOUSE_FELLOWSHIP:
      return (
        <HouseFellowshipManager
          data={await adminQueries.houseFellowships()}
          joinRequests={await prisma.fellowshipJoinRequest.findMany({ orderBy: { createdAt: "desc" }, take: 500 })}
        />
      );
    case TabParamsEnum.WORKERS:
      return (
        <WorkersManager
          data={await adminQueries.workers(staff)}
          canAdd={can(staff.role, "manage", "workers") || (staff.role === "hod" && !!staff.dept)}
          defaultDept={staff.role === "hod" ? staff.dept : null}
        />
      );
    case TabParamsEnum.WORKER_DESK:
      return <WorkerDesk {...await loadWorkerDesk()} defaultDept={null} />;
    case TabParamsEnum.CHILDREN_DESK:
      return <ChildrenDeskTab data={await loadChildrenDesk(date)} />;
    case TabParamsEnum.EVENTS:
      return <EventsManager events={await prisma.event.findMany({ orderBy: { createdAt: "desc" } })} now={Date.now()} />;
    case TabParamsEnum.CHURCH_DETAILS: {
      const row = await prisma.churchDetails.findUnique({ where: { key: "default" } });
      return (
        <ChurchDetailsForm
          initial={row ? { address: row.address, phones: row.phones, email: row.email, bankAccounts: row.bankAccounts.map((a) => ({ ...a, fund: a.fund as FundKey })) } : DEFAULT_CHURCH_DETAILS}
          saved={!!row}
          updatedBy={row?.updatedBy ?? null}
          updatedAt={row?.updatedAt.toISOString() ?? null}
          canEdit={can(staff.role, "manage", "churchDetails")}
        />
      );
    }
    case TabParamsEnum.ATTENDANCE:
      return <AttendanceReport data={await loadAttendance(staff, date)} />;
    case TabParamsEnum.TEAM: {
      const [members, workerDepts] = await Promise.all([
        prisma.teamMember.findMany({ orderBy: [{ role: "asc" }, { email: "asc" }] }),
        prisma.worker.findMany({ where: approvedWorker, distinct: ["dept"], select: { dept: true } }),
      ]);
      return (
        <TeamManager
          members={members}
          envMembers={envRoles()}
          currentEmail={staff.email}
          departments={departmentOptions([...workerDepts, ...members].map((x) => x.dept))}
        />
      );
    }
    case TabParamsEnum.INTEGRATIONS:
      return <IntegrationsPanel instagram={await instagramStatus()} />;
    case TabParamsEnum.BACKUP:
      return <BackupPanel last={await lastBackup()} now={Date.now()} />;
    case TabParamsEnum.NOTIFICATIONS:
      return <NotificationSettingsForm settings={publicSettings(await getNotificationSettings())} providers={await providerStatus()} />;
    case TabParamsEnum.LIVE: {
      const [video, recent, counts, settings] = await Promise.all([
        getFeaturedVideo(),
        recentAnnouncements(),
        countByTopic(),
        getNotificationSettings(),
      ]);
      return (
        <LivePanel
          video={video}
          link={liveUrl}
          recent={recent.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }))}
          liveDevices={counts.live}
          pushReady={pushConfigured()}
          autoAlert={settings.liveAutoAlert}
          canChangeAuto={can(staff.role, "manage", "notifications")}
          now={Date.now()}
        />
      );
    }
    default: {
      const topics: PushTopic[] = [
        ...(can(staff.role, "view", "prayerRequests") ? (["prayer"] as const) : []),
        ...(can(staff.role, "view", "followUps") ? (["convert"] as const) : []),
        "live",
      ];
      return (
        <div className="space-y-6">
          <PhoneAlertsCard vapidPublicKey={vapidPublicKey()} allowed={topics} />
          <Overview data={await getOverview()} role={staff.role} />
        </div>
      );
    }
  }
}

/** The tab's content. Streams in after the menu and title, which don't wait for the database. */
async function TabContent({ tab, staff, group, date }: { tab: TabParamsEnum; staff: StaffMember; group?: string; date?: string }) {
  try {
    return await renderTab(tab, staff, group, date);
  } catch (e) {
    console.error(`[admin] failed to load "${tab}":`, e);
    return (
      <AdminPanel>
        <p role="alert" className="text-red-900">
          Couldn&apos;t load this data from the database. Please refresh, and check the database connection if it keeps
          happening.
        </p>
      </AdminPanel>
    );
  }
}

function Gate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ivory p-6 text-center">
      <h1 className="font-display text-3xl text-ink">{title}</h1>
      <p className="max-w-md text-stone">{children}</p>
      <div className="flex items-center gap-3">
        <Link href="/" className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white">
          Back to home
        </Link>
        <UserButton />
      </div>
    </main>
  );
}

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ menu?: string; group?: string; date?: string }>;
}) {
  const staff = await getStaff();
  if (staff.status !== "ok") {
    return (
      <Gate title="Dashboard access required">
        Your account hasn&apos;t been given access to the dashboard yet. Ask a super admin to add your email on the Team
        &amp; Roles page, then sign in with that email.
      </Gate>
    );
  }

  const { menu: requested, group, date } = await searchParams;
  const visibleTabs = AdminTabs.filter((t) => can(staff.role, "view", t.resource));
  const requestedTab = AdminTabs.find((t) => t.param === requested);
  const allowed = requestedTab && can(staff.role, "view", requestedTab.resource);
  const tab = allowed ? requestedTab : visibleTabs[0];

  // Sidebar badges are a nicety: if they fail, the tab content's own error handling still shows.
  const badgesPromise: Promise<TabBadges> = getOpenCounts()
    .then((c) => {
      const b: TabBadges = {};
      if (can(staff.role, "view", "prayerRequests")) b[TabParamsEnum.PRAYER_REQUESTS] = c.prayers;
      if (can(staff.role, "view", "followUps")) b[TabParamsEnum.FOLLOW_UP] = c.followUps;
      if (can(staff.role, "view", "enquiries")) b[TabParamsEnum.ENQUIRIES] = c.enquiries;
      return b;
    })
    .then(async (b) => {
      if (can(staff.role, "handle", "workers")) {
        b[TabParamsEnum.WORKERS] = await prisma.worker.count({ where: { status: "pending", ...workerScope(staff) } });
      }
      return b;
    })
    .catch(() => ({}));

  const denied = !!requestedTab && !allowed;
  const shown = denied ? requestedTab : tab;

  return (
    <StaffProvider role={staff.role}>
      <div className="min-h-dvh bg-ivory">
        <TabLinks menu={shown.param} role={staff.role} badges={badgesPromise} />
        <div className="pl-20 lg:pl-72">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-ivory/85 px-5 backdrop-blur-xl sm:px-8">
            <p className="text-xs font-semibold tracking-[0.2em] text-gold-deep uppercase">Admin dashboard</p>
            <UserButton />
          </header>
          <main className="p-5 sm:p-8">
            <AdminSection title={shown.name} description={allowed || !requestedTab ? descriptions[shown.param] : undefined}>
              {denied ? (
                <AdminPanel>
                  <p className="text-stone">You don&apos;t have access to this section. Ask a super admin if you need it.</p>
                </AdminPanel>
              ) : (
                // A new key per view shows the placeholder on every switch; a refresh after saving keeps the content up.
                <Suspense key={[tab.param, group, date].join("|")} fallback={<TabSkeleton cards={tab.param === TabParamsEnum.OVERVIEW} />}>
                  <TabContent tab={tab.param} staff={staff} group={group} date={date} />
                </Suspense>
              )}
            </AdminSection>
          </main>
        </div>
      </div>
    </StaffProvider>
  );
}
