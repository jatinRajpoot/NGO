import PageHero from '../../components/PageHero';
import EventsCalendarClient from './EventsCalendarClient';
import { listEvents } from '../../lib/operations-store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Events Calendar | GSDD Foundation',
  description: 'Browse GSDD Foundation workshops, camps, and seminars in a month calendar. Select any date to see venue, time, and registration details.',
  alternates: { canonical: '/events/calendar/' },
};

export default async function EventsCalendarPage() {
  let initialEvents = null;
  try {
    initialEvents = await listEvents({ tab: 'all', publicOnly: true });
  } catch {
    initialEvents = null;
  }
  return (
    <>
      <PageHero
        eyebrow="Important links › Events calendar"
        title="Plan your month with GSDD events."
        description="A live month-by-month calendar of foundation workshops, health camps, and community seminars. Select a date to see what is scheduled, where, and how to register."
        actionLabel="Open events board"
        actionHref="/events/"
      />
      <section className="section-pad">
        <div className="container">
          <EventsCalendarClient initialEvents={initialEvents} />
        </div>
      </section>
    </>
  );
}
