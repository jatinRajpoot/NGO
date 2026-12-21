import PageHero from '../components/PageHero';
import HealthcareNetworkClient from './HealthcareNetworkClient';
import { HEALTHCARE_CATEGORIES, listHealthcarePartners } from '../lib/healthcare-store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Healthcare Partner Network — Hospitals, Clinics, Labs & Pharmacies | GSDD Foundation',
  description: 'Find GSDD partner hospitals, clinics, diagnostic labs, medical stores, doctors and eye & dental centres near you. Filter by category, state and district — and book an appointment online.',
  alternates: { canonical: '/healthcare-partners/' },
};

export default async function HealthcarePartnersPage() {
  let initialPartners = null;
  try {
    initialPartners = await listHealthcarePartners({ activeOnly: true });
  } catch {
    initialPartners = null;
  }
  return (
    <>
      <PageHero
        eyebrow="Swasthya Suraksha Network · स्वास्थ्य सुरक्षा नेटवर्क"
        title="Partner care, near you."
        description="Verified hospitals, clinics, labs, pharmacies, doctors and eye & dental centres offering Health Card discounts across India. Filter your area and book instantly."
        actionLabel="Get a Health Card"
        actionHref="/healthcard/"
      />
      <section className="section-pad" style={{ background: '#FAF9F6' }}>
        <div className="container">
          <HealthcareNetworkClient initialPartners={initialPartners} initialCategories={HEALTHCARE_CATEGORIES} />
        </div>
      </section>
    </>
  );
}
