import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PageHero from '../../components/PageHero';
import HealthCardPortalClient from '../../healthcard/HealthCardPortalClient';

export const metadata = {
  title: 'Health Card Registration | GSDD Foundation',
  description: 'Apply for your GSDD Swasthya Suraksha Health Card online (₹201 single / ₹499 family, 6-month validity), download an old card, renew, or verify.',
  alternates: { canonical: '/healthcard/' },
};

export default function MedicalHealthCardPage() {
  return (
    <>
      <PageHero
        eyebrow="Medical Facility · चिकित्सा सुविधा"
        title="Health Card registration."
        description="The same GSDD Swasthya Suraksha Health Card portal — apply, download, renew or verify your card below."
        actionLabel="View Healthcare Partners"
        actionHref="/healthcare-partners/"
      />
      <section className="section-pad" style={{ background: '#FAF9F6' }}>
        <div className="container">
          <HealthCardPortalClient />
          <p className="no-print" style={{ marginTop: 26, fontSize: 12.5, color: '#64748B' }}>
            Looking for a partner facility?{' '}
            <Link href="/healthcare-partners/" style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700, textDecoration: 'none' }}>
              Healthcare Partner Network <ArrowRight size={13} aria-hidden="true" style={{ verticalAlign: '-2px' }} />
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
