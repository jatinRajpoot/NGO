import PortalHome from './components/PortalHome';
import { listNews } from './lib/posts-store';
import { listEvents } from './lib/operations-store';

export const revalidate = 60;

export const metadata = {
  title: 'GSDD Foundation | Official Website',
  description: 'Official website of Global Skills & Digital Development Foundation, a Section 8 nonprofit organisation based in Raniganj, Araria, Bihar.',
  alternates: { canonical: '/' },
};

export default async function Home() {
  let initialNews = [];
  let initialEvents = [];

  try {
    const published = await listNews({ type: 'active' });
    initialNews = (Array.isArray(published) ? published : [])
      .filter((item) => item && item.title)
      .slice(0, 12)
      .map((item) => ({
        id: item.id || item.slug || null,
        slug: item.slug || null,
        title: String(item.title),
        description: item.description ? String(item.description) : '',
        createdAt: item.createdAt || item.updatedAt || null,
      }));
  } catch {
    // Homepage still renders with its foundation notices when news cannot load.
    initialNews = [];
  }

  try {
    const events = await listEvents({ tab: 'all', publicOnly: true });
    initialEvents = (Array.isArray(events) ? events : [])
      .filter((item) => item && item.title)
      .slice(0, 12)
      .map((item) => ({
        id: item.id || item.slug || null,
        slug: item.slug || null,
        title: String(item.title),
        date: item.date || item.eventDate || null,
        location: item.location || item.venue || '',
        status: item.status || 'Upcoming',
      }));
  } catch {
    // Homepage still renders with scheduled foundation milestones when events cannot load.
    initialEvents = [];
  }

  return <PortalHome initialNews={initialNews} initialEvents={initialEvents} />;
}
