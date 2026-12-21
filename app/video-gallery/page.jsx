import Link from 'next/link';
import { ArrowRight, Images } from 'lucide-react';
import PageHero from '../components/PageHero';
import VideoGalleryClient from './VideoGalleryClient';
import { listVideos } from '../lib/operations-store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Video Gallery | GSDD Foundation',
  description:
    'Watch published programme videos from Global Skills & Digital Development Foundation — digital literacy, health awareness, and community events, with a quick link to the photo gallery.',
  alternates: { canonical: '/video-gallery/' },
};

export default async function VideoGalleryPage() {
  let initialVideos = null;
  try {
    initialVideos = await listVideos({ status: 'Active' });
  } catch {
    initialVideos = null;
  }
  return (
    <>
      <PageHero
        eyebrow="Video gallery"
        title="Programmes in motion."
        description="Published videos from foundation programmes and events. Videos are streamed from safe YouTube and Vimeo embeds published through Admin Video Management."
        image="/images/computer-lab.jpg"
        imageAlt="Students learning practical digital skills in a foundation computer lab"
        actionLabel="Browse photo gallery"
        actionHref="/gallery/"
      />
      <section className="section-pad" style={{ background: '#fff' }}>
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Watch</p>
              <h2>Foundation videos.</h2>
            </div>
            <p>
              Filter by category or search titles and descriptions. Prefer stills?
              The photo gallery collects the same programmes as dated photographs.
            </p>
          </div>

          <VideoGalleryClient initialVideos={initialVideos} />

          <div className="team-contact-note">
            <p style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Images size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Looking for photos instead of video? Open the foundation photo gallery.</span>
            </p>
            <Link className="text-link" href="/gallery/">
              Photo Gallery <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
