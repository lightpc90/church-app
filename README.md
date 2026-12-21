# RCCG Beautiful Gate Parish — website

Next.js 16 (App Router) · React 19 · Clerk auth · Prisma 6 + MongoDB · Tailwind CSS 4.

Design tokens (colours, fonts, radii) live in `src/app/globals.css`; church details, service times and navigation live in `src/lib/site.ts`; shared UI primitives are in `src/components/site/`.

## Getting started

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run lint` | ESLint (flat config, `eslint.config.mjs`) |
| `npm run typecheck` | TypeScript, no emit |

## Environment variables

Copy `.env.example` to `.env` (gitignored) and fill it in:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | MongoDB connection string (Prisma) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | yes | Clerk |
| `CLERK_SECRET_KEY` | yes | Clerk |
| `SUPER_ADMIN_EMAILS` | yes | Comma-separated emails that are always super admins (manage the team and notifications) |
| `ADMIN_EMAILS` | optional | Comma-separated emails that are always admins |
| `RESEND_API_KEY` | for email alerts | [Resend](https://resend.com) **sending-only** API key, restricted to your domain |
| `NOTIFY_EMAIL_FROM` | for email alerts | Sender, e.g. `RCCG Beautiful Gate <alerts@mail.your-domain>`. Before the domain is verified: `… <onboarding@resend.dev>` (only delivers to the Resend account's own email) |
| `NOTIFY_PRAYER_EMAILS`, `NOTIFY_CONVERT_EMAILS` | optional | Default recipients (comma separated); a list saved on the Notifications tab replaces them |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | for phone alerts | Web Push keys: `npx web-push generate-vapid-keys`. Generate once; changing them drops every existing subscription |
| `VAPID_SUBJECT` | optional | Contact for push services, `mailto:…` or `https://…` (defaults to the site URL) |
| `CRON_SECRET` | for Instagram | Random string; Vercel Cron sends it to `/api/cron/instagram-refresh` |
| `NEXT_PUBLIC_API_KEY` | yes | Google Maps (browser). Also used for YouTube if `YOUTUBE_API_KEY` is unset |
| `YOUTUBE_API_KEY` | recommended | Server-only YouTube Data API key (keeps it out of the browser bundle) |
| `INSTAGRAM_ACCESS_TOKEN` | optional | Instagram feed on the home page |

## Dashboard access and roles

Signing in is not enough to reach `/admin`, since anyone can create an account from the navbar.
Each person gets one of the roles (defined in `src/lib/roles.ts`):

| Role | Can |
| --- | --- |
| Super admin | Everything, plus the **Team & Roles** and **Notifications** tabs |
| Admin | Everything else, including deleting records and managing house fellowships |
| Pastor | See prayer requests, testimonies, follow-ups, messages, registrations, workers, house fellowships; mark items handled. No deleting |
| HOD | See registrations, and workers in their own department (if one is set) |
| Workers' desk / Children's desk | Only their desk |
| Media | Only the **Go live** tab |

A role comes from any of these (highest wins), matched on the user's **verified** Clerk emails:

- `SUPER_ADMIN_EMAILS` / `ADMIN_EMAILS` env vars (can't be changed from the dashboard, so nobody gets locked out),
- the **Team & Roles** tab (super admins add people by email; they don't need an account yet),
- Clerk `publicMetadata.role` set to `superadmin`, `admin`, `pastor` or `hod`.

## Backups

Super admins download everything from the **Backup** tab as one JSON file (`src/lib/backup.ts`). New models
are included automatically. Left out on purpose: `IntegrationToken` (a live access token) and `BackupLog`.
Sign-in accounts live in Clerk, not in the database.

To restore, create the indexes, look at what would happen, then run it for real:

```bash
DATABASE_URL="…" npx prisma db push --skip-generate
DATABASE_URL="…" node scripts/restore-backup.mjs backup.json
DATABASE_URL="…" node scripts/restore-backup.mjs backup.json --yes
```

It only adds records that are missing. It never changes or deletes one that's already there.

## Notifications

Super admins set these on the **Notifications** tab: phone alerts on/off, email alerts on/off, and the
email addresses for new prayer requests, and for new converts (house fellowship join requests go to the
convert contacts). Alerts are sent after the form response (Next `after()`), so a slow provider never
slows down the form.

- **Phone alerts (free)**: Web Push (`src/lib/push.ts`, `web-push`), shown by `public/sw.js`. Each team
  member turns them on per device on the Overview tab ("Alerts on this phone"). On iPhone this needs the
  site added to the Home Screen (iOS 16.4+). The alert only says what came in and links to the dashboard.
  At send time only devices whose staff email still has a role that can see that list (env lists or Team
  tab) get it. Devices the push service reports gone (404/410) are deleted.
- **Email**: Resend's official SDK (`src/lib/email.ts`, `sendNotification`). Each event is sent with an
  idempotency key (`prayer-request/<id>`, `new-convert/<id>`), so a repeat within 24 hours is delivered
  once. Network errors, 429s (honouring `retry-after`) and 5xx are retried up to 4 times with backoff;
  other 4xx errors and quota errors aren't. Sent email IDs are logged as `[email] sent <id>`.
- Failures show as a banner on the Notifications tab; "Send test email" checks email, and "Send a test"
  on the Overview card checks the phone.

## Going live

- The live player is at `/online-church#live`; that page has its own WhatsApp/Facebook preview card
  (`src/app/online-church/opengraph-image.jpg`).
- **Go live** tab (super admins, admins, pastors, and the **Media** role, which sees only this tab):
  "Share on WhatsApp" opens WhatsApp with a ready message and the link, to pick the groups (and post on
  the church's WhatsApp Channel). WhatsApp has no free official way for a website to post into groups,
  and unofficial bots get the number banned, so this step is one tap by a person.
- "Alert me when we go live" (Online Church and home page) subscribes a device to the `live` topic.
  The Go live tab's "Send “We're live” alert" pushes to all of them. Automatic: when the live player
  renders and YouTube reports a live stream, `autoAnnounce` sends the alert once (`LiveAnnouncement`,
  3-hour window, unique per video). It depends on someone loading a page with the player; the button is
  quicker. Super admins can switch the automatic alert off on the Go live tab.

## Spam protection, sign-in loading, SEO and headers

- **Public forms** (prayer request, testimony, contact, new convert, group sign-ups) go through
  `spamCheck` in `src/lib/api.ts`: a hidden `website` field (`<BotTrap />`) and `_t` (ms the form was
  open, under 2 s = bot) make bots get a fake "success" with nothing saved; a visitor may send 5 of one
  form and 15 in all per 10 minutes (in-memory per server instance).
- **Clerk** loads only in `/workers` and `/admin` (their `layout.tsx` wraps pages in `ClerkShell`).
  Public pages' navbar uses `NavAccount`, which reads Clerk's `__client_uat` cookie to show "Sign in" or
  "My account"; `/account` sends staff to `/admin` and everyone else to `/workers`.
- `src/app/sitemap.ts` (update when adding a public page), `src/app/robots.ts`, canonical URLs per page.
- Security headers are set in `next.config.mjs` (no script CSP yet: Clerk, YouTube and Maps need care).
- Gold text on light backgrounds uses `text-gold-deep` (plain gold fails contrast); `.eyebrow` defaults
  to it, add `text-gold` on dark backgrounds.

## Workers and Sunday attendance

- `/workers` routes people: signed out → sign in / create account (Clerk: **email or Google**; phone
  sign-in is deliberately off, since Clerk charges for SMS in production; workers give their phone number
  on the registration form instead); signed in but not registered → `/workers/register`; registered →
  `/workers/dashboard`.
- Registration (`PUT /api/workers/me`): name, phone, department, gender, optional birthday/area/serving
  since. Email comes from the Clerk account. New workers are **pending** until an admin, or the HOD of
  that department, approves them (Workers tab). Changing department needs re-approval. An earlier
  admin-created worker record with the same verified email is linked automatically.
- Attendance (`/workers/attendance`, `POST /api/workers/attendance`): approved workers only, **Sundays
  6:30–8:00 AM Lagos time**, within **100 m** of `site.coordinates`, GPS accuracy ≤ 100 m. Opening the
  page during the window checks in automatically. One record per worker per Sunday; only the distance
  and accuracy are stored, not coordinates. Rules live in `src/lib/attendance-rules.ts`.
- Departments: `src/lib/departments.ts`. To merge departments, add the old names to `DEPARTMENT_ALIASES`;
  stored records keep their name and are mapped everywhere (HOD scope, approvals, reports), so no data
  migration is needed. Media and Technical / Sound are merged into **Media/Technical**.
- Dashboard **Attendance** tab: per Sunday, present / no check-in, by department, last 12 Sundays, CSV.
  HODs see their department only. Departments are listed in `src/lib/departments.ts`.
- Limitation: a determined person can fake their phone's location; HODs should sanity-check.

## Desks (workers and children)

- Roles **Workers' desk** and **Children's desk** (Team & Roles) see only their desk tab. Admins, super
  admins and pastors can use both desks.
- **Workers' desk**: search, one-tap check-in for approved workers (same Sunday 6:30–8:00 window as self
  check-in, no location check, recorded as `method: "desk"` with `markedBy`), same-day undo of desk
  check-ins, and "Register new worker" by phone. Workers can also be added by phone on the Workers tab
  (admins; HODs for their own department). Phone numbers are de-duplicated in any format; a worker who
  later signs up with the same phone is linked to the record and goes back to pending.
- **Children's desk**: search, check-in (any day, one per child per Lagos date), same-day undo, register a
  child (guardian must be present and agree), and earlier days with CSV export.
- **Offline**: if the connection drops, check-ins are queued on the device (`localStorage`
  `bg_desk_queue_v1`, ids and times only) and sent automatically when it returns, with the original time
  (accepted if within the last 24 hours and no more than 10 minutes ahead of the server clock).

## Events

Admins create, edit and delete events on the dashboard's **Events** tab (name, description, venue, date and
time in Lagos time, optional registration and image links). The public `/events` page lists them.

## Installable app (PWA) and offline

- `src/app/manifest.ts` (installable, standalone, church colours and icons) and `public/sw.js`, registered
  in production by `src/components/pwa/ServiceWorker.tsx`. "Install app" appears in the footer when the
  browser supports it.
- Public pages are network-first and cached as visited; build files cache-first; images
  stale-while-revalidate (80 max). `/admin`, `/workers`, `/api` and sign-in are never cached. Offline,
  unvisited or private pages redirect to `/offline?from=…` (service times, contact, and a "Try again" that
  returns to the page wanted). The offline page's own files are precached at install. Bump `VERSION` in
  `sw.js` to clear old caches.

## Instagram feed

Uses the Instagram API with Instagram Login (`graph.instagram.com`). `INSTAGRAM_ACCESS_TOKEN` is the
starting long-lived token; a weekly Vercel Cron job (`vercel.json` → `/api/cron/instagram-refresh`,
protected by `CRON_SECRET`) renews it and stores it in the `IntegrationToken` collection, so it no
longer expires after 60 days. Changing the env token replaces the stored one.
Super admins can paste a new token on the dashboard's **Integrations** tab (checked with Instagram, stored,
never shown again) and renew it on demand.

## Privacy and cookies

- `/privacy` and `/cookies` (linked in the footer, with a **Cookie settings** button).
- First-visit consent banner (`src/components/consent/`): **Essential** (Clerk sign-in, the `bg_consent`
  cookie, 6 months) is always on; **Videos and maps** (YouTube, Google Maps) is opt-in. Until then,
  embeds show a placeholder with "play once" / "always allow". There are no analytics or ad cookies:
  if you add any, add a consent category, update `/cookies` and bump `VERSION` in `ConsentProvider`.
- Forms that collect faith or children's data have a required consent checkbox, also enforced by the
  API (`requireConsent` in `src/lib/api.ts`); the contact form shows a short privacy note instead.

## API access rules

All model routes share one implementation (`src/lib/api.ts`) with Zod validation (`src/lib/validation.ts`).
Each route names its resource; what each role may do is in `src/lib/roles.ts`.

| Routes | Read (GET) | Create (POST) | Update / delete |
| --- | --- | --- | --- |
| prayer-request, testimony, enquiry, followUps, naturalGroups/*, ministries/* | by role | public | admin+ |
| events, houseFellowshipCenters | public | admin+ | admin+ |
| workers, users | by role | admin+ | admin+ |
| `PATCH` prayer-request, followUps, enquiry (mark handled) | | | pastor+ |
| admin/team, admin/notifications | super admin | super admin | super admin |

## Admin dashboard

`/admin` reads straight from the database; each role sees only its tabs:

- **Overview**: totals, new this week, submissions per week, latest activity
- **Prayer Requests, Testimonies, Follow Up, Messages**: everything submitted through the website forms
- **Registrations**: natural groups and ministries (children shown with their guardian)
- **House Fellowships**: add and remove centers shown on the public page
- **Workers**
- **Team & Roles**, **Notifications** (super admins)

Every table supports search, sorting, CSV export (opens in Excel), reading the full message, and
call / WhatsApp / email / delete actions per row. Deletes go through the admin-only API.
