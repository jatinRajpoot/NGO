import PageHero from '../components/PageHero';
import IdCardHubClient from './IdCardHubClient';

export const metadata = {
  title: 'ID Card Hub — Download, Renew & Apply | GSDD Foundation',
  description: 'Download or renew your GSDD Member ID Card and Appointment Letter, or apply for a Member, Health, or Donor card. Verification is required before any card is shown.',
  alternates: { canonical: '/id-card/' },
};

export default async function IdCardPage({ searchParams }) {
  const resolved = (searchParams ? await searchParams : {}) || {};
  const tabParam = Array.isArray(resolved.tab) ? resolved.tab[0] : resolved.tab;
  const initialTab = tabParam === 'renew' || tabParam === 'apply' ? tabParam : 'download';

  return (
    <>
      <PageHero
        eyebrow="ID Card module"
        title="Your member ID, ready to print."
        description="Download your professional ID card or appointment letter, renew your credential, or apply for a new Member, Health, or Donor card — all in one secure hub."
        actionLabel="Apply for membership"
        actionHref="/member/register/"
      />
      <section className="section-pad">
        <div className="container">
          <IdCardHubClient initialTab={initialTab} />
        </div>
      </section>
    </>
  );
}
