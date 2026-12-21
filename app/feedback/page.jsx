import PageHero from '../components/PageHero';
import FeedbackClient from './FeedbackClient';

export const metadata = {
  title: 'Community Feedback | GSDD Foundation',
  description:
    'Rate your experience and read published community reviews for Global Skills & Digital Development Foundation programmes, health card, donations, and membership.',
  alternates: { canonical: '/feedback/' },
};

export default function FeedbackPage() {
  return (
    <>
      <PageHero
        eyebrow="Community feedback"
        title="Tell us how we did."
        description="Share a star rating and your experience with GSDD Foundation programmes. Published community reviews and foundation responses are shown below — for grievances, please use the complaints desk."
        image="/media/community-gathering.jpg"
        imageAlt="Community members gathered together at a local GSDD Foundation session"
        actionLabel="File a complaint instead"
        actionHref="/complaints/"
      />
      <section className="section-pad" style={{ background: '#fff' }}>
        <div className="container">
          <FeedbackClient />
        </div>
      </section>
    </>
  );
}
