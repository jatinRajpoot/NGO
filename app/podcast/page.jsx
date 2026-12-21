import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PageHero from '../components/PageHero';
import PodcastClient from './PodcastClient';
import { listPodcasts } from '../lib/documents-store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Podcast & Community Radio | GSDD Foundation',
  description:
    'Video podcasts and Radio Community episodes from Global Skills & Digital Development Foundation — digital literacy stories, health advisories, and community radio forums.',
  alternates: { canonical: '/podcast/' },
};

export default async function PodcastPage({ searchParams }) {
  const resolved = searchParams ? await searchParams : {};
  const rawType = typeof resolved.type === 'string' ? resolved.type.toLowerCase() : '';
  const initialType = rawType === 'radio' ? 'radio' : rawType === 'video' ? 'video' : 'all';

  let initialPodcasts = null;
  try {
    initialPodcasts = await listPodcasts({ publishedOnly: true });
  } catch {
    initialPodcasts = null;
  }

  return (
    <>
      <PageHero
        eyebrow="Podcast & community radio"
        title="Voices from the community."
        description="Watch video podcast conversations and listen to Radio Community episodes — practical health, skills, and government-scheme guidance recorded with community members, hosts, and guests."
        image="/images/computer-lab.jpg"
        imageAlt="Students working at computers in a school computer lab"
        actionLabel="Watch the video gallery"
        actionHref="/video-gallery"
      />
      <section className="section-pad" style={{ background: '#fff' }}>
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Episodes</p>
              <h2>Podcast &amp; Radio Community.</h2>
            </div>
            <p>
              Video episodes play from safe YouTube/Vimeo embeds; Radio Community
              episodes include an audio player when broadcast audio is published.
              Episode notes list the host and guest for every recording.
            </p>
          </div>

          <PodcastClient initialType={initialType} initialPodcasts={initialPodcasts} />

          <div className="team-contact-note">
            <p>Have a story, question, or topic for a future episode? Tell the foundation team.</p>
            <Link className="text-link" href="/feedback">
              Share feedback &amp; episode ideas <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
