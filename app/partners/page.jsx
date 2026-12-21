import { Suspense } from 'react';
import PartnersDirectoryClient from './PartnersDirectoryClient';
import { PARTNER_CATEGORIES, listPartners } from '../lib/partners-store';

export const metadata = {
  title: 'Our Partner Directory | GSDD Foundation',
  description:
    'Browse GSDD Foundation partner organisations across NGO-to-NGO, school, coaching, college, hospital, farmer and CSR categories, plus Franchise, DSA and Affiliate opportunities.',
};

export const dynamic = 'force-dynamic';

export default async function PartnersPage({ searchParams }) {
  const resolved = searchParams ? await searchParams : {};
  const rawCategory = typeof resolved.category === 'string' ? resolved.category.trim() : '';
  const initialCategory = PARTNER_CATEGORIES.includes(rawCategory) ? rawCategory : 'all';

  let initialPartners = null;
  let initialAllPartners = null;
  try {
    const [filtered, all] = await Promise.all([
      listPartners({ category: initialCategory, activeOnly: true }),
      listPartners({ category: 'all', activeOnly: true }),
    ]);
    initialPartners = filtered;
    initialAllPartners = all;
  } catch {
    initialPartners = null;
    initialAllPartners = null;
  }

  return (
    <Suspense fallback={
      <section className="section-pad">
        <div className="container" aria-live="polite">Loading partner directory…</div>
      </section>
    }>
      <PartnersDirectoryClient initialPartners={initialPartners} initialAllPartners={initialAllPartners} initialCategory={initialCategory} />
    </Suspense>
  );
}
