import PortalHome from './components/PortalHome';
import { listNews } from './lib/posts-store';

export const revalidate = 60;

export const metadata = {
  title: 'GSDD Foundation | Official Website',
  description: 'Official website of Global Skills & Digital Development Foundation, a Section 8 nonprofit organisation based in Raniganj, Araria, Bihar.',
  alternates: { canonical: '/' },
};

export default async function Home() {
  let initialNews = [];
  try {
    const published = await listNews({ type: 'active' });
    initialNews = (Array.isArray(published) ? published : [])
      .filter((item) => item && item.title)
      .slice(0, 8)
      .map((item) => ({
        id: item.id || item.slug || null,
        slug: item.slug || null,
        title: String(item.title),
        description: item.description ? String(item.description) : '',
        createdAt: item.createdAt || item.updatedAt || null,
      }));
  } catch {
    // Homepage still renders with its welcome content when news cannot load.
    initialNews = [];
  }
  return <PortalHome initialNews={initialNews} />;
}
