import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PageHero from '../components/PageHero';
import HealthCardPortalClient from './HealthCardPortalClient';

export const metadata = {
  title: 'Health Card — Apply, Download, Renew & Verify | GSDD Foundation',
  description: 'Apply for your GSDD Swasthya Suraksha Health Card online (₹201 single / ₹499 family, 6-month validity), re-download your old card, renew, or verify any card by QR / Health ID.',
  alternates: { canonical: '/healthcard/' },
};

export default function HealthCardPage() {
  return (
    <>
      <PageHero
        eyebrow="Swasthya Suraksha Yojana · स्वास्थ्य सुरक्षा योजना"
        title="Your health, protected everywhere."
        description="Apply online in minutes, print your digital card instantly, and claim verified discounts at partner hospitals, clinics, labs and pharmacies. Health ID format: GSDD-HC-XXXXXX."
        actionLabel="View Healthcare Partners"
        actionHref="/healthcare-partners/"
      />
      <section className="section-pad" style={{ background: '#FAF9F6' }}>
        <div className="container">
          <HealthCardPortalClient />
          <p className="no-print" style={{ marginTop: 26, fontSize: 12.5, color: '#64748B' }}>
            Prefer to book a visit first?{' '}
            <Link href="/healthcare-partners/" style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700, textDecoration: 'none' }}>
              Browse the Healthcare Partner Network <ArrowRight size={13} aria-hidden="true" style={{ verticalAlign: '-2px' }} />
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
