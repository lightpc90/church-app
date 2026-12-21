import { Suspense } from "react";
import PageHero from "@/components/site/PageHero";
import { Container, Section, SectionHeading } from "@/components/site/primitives";
import headerImage from "../../../public/fullChoir.jpg";
import EventLayout, { type EventView } from "@/components/UILayouts/EventLayout";
import EmptyEvent from "@/components/UILayouts/EmptyEvent";
import { LoadingRegion, Skeleton } from "@/components/site/Skeleton";
import prisma from "@/lib/prisma";
import { parseEventDate } from "@/lib/events";

export const metadata = {
  alternates: { canonical: "/events" },
  title: "Events",
  description: "Upcoming conferences, special services and gatherings at RCCG Beautiful Gate Parish.",
};
export const dynamic = "force-dynamic";

const PAST_EVENTS_SHOWN = 10;

async function getEvents() {
  try {
    const rows = await prisma.event.findMany();
    const events: EventView[] = rows.flatMap((e) => {
      const date = parseEventDate(e.datetime);
      return date ? [{ ...e, date }] : [];
    });
    const now = Date.now();
    return {
      upcoming: events
        .filter((e) => e.date.getTime() >= now)
        .sort((a, b) => a.date.getTime() - b.date.getTime()),
      past: events
        .filter((e) => e.date.getTime() < now)
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, PAST_EVENTS_SHOWN),
    };
  } catch (e) {
    console.error("[events] failed to load events:", e);
    return null;
  }
}

function EventList({
  title,
  eyebrow,
  events,
  past,
  emptyText,
}: {
  title: string;
  eyebrow: string;
  events: EventView[];
  past?: boolean;
  emptyText: string;
}) {
  return (
    <div>
      <SectionHeading eyebrow={eyebrow} title={title} />
      <div className="mt-10 grid gap-6">
        {events.length ? (
          events.map((event) => <EventLayout key={event.id} event={event} past={past} />)
        ) : (
          <EmptyEvent text={emptyText} />
        )}
      </div>
    </div>
  );
}

/** Same shape as EventLayout, so the list doesn't jump when it arrives. */
function EventsSkeleton() {
  return (
    <LoadingRegion label="Loading events…">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-5 h-10 w-72 max-w-full" />
      <div className="mt-10 grid gap-6">
        {[0, 1].map((i) => (
          <div key={i} className="grid overflow-hidden rounded-3xl border border-line bg-white sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <Skeleton className="min-h-48 rounded-none" />
            <div className="space-y-4 p-6 sm:p-8">
              <Skeleton className="h-7 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-16" />
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

async function Events() {
  const events = await getEvents();
  if (events === null) {
    return (
      <p role="alert" className="rounded-3xl bg-red-50 p-6 text-red-900">
        We couldn&apos;t load events right now. Please try again later.
      </p>
    );
  }
  return (
    <>
      <EventList eyebrow="Coming up" title="Upcoming events" events={events.upcoming} emptyText="No upcoming events yet. Check back soon!" />
      {events.past.length > 0 && (
        <EventList eyebrow="Look back" title="Past events" events={events.past} past emptyText="No past events" />
      )}
    </>
  );
}

// The heading and photo are sent straight away; only the list waits for the database.
export default function Page() {
  return (
    <>
      <PageHero
        image={headerImage}
        eyebrow="Events"
        title="What's happening at Beautiful Gate"
        description="Conferences, special services and gatherings for the whole church family. Come, and bring someone along."
      />
      <Section>
        <Container className="max-w-5xl space-y-24">
          <Suspense fallback={<EventsSkeleton />}>
            <Events />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
