import { Suspense } from 'react';
import JobsPortalClient from './JobsPortalClient';
import { listJobs } from '../lib/operations-store';

export const metadata = {
  title: 'Jobs Portal — Coordinator Careers | GSDD Foundation',
  description:
    'Apply for State, District, Block and Panchayat Coordinator roles at GSDD Foundation. Browse live openings matched by tier with clear responsibilities and eligibility.',
};

export const dynamic = 'force-dynamic';

const TIER_KEYS = ['all', 'state', 'district', 'block', 'panchayat'];

export default async function JobsPage({ searchParams }) {
  const resolved = searchParams ? await searchParams : {};
  const rawTier = typeof resolved.tier === 'string' ? resolved.tier.trim().toLowerCase() : 'all';
  const initialTierKey = TIER_KEYS.includes(rawTier) ? rawTier : 'all';

  let initialJobs = null;
  try {
    initialJobs = await listJobs({ publicOnly: true });
  } catch {
    initialJobs = null;
  }

  return (
    <Suspense fallback={
      <section className="section-pad">
        <div className="container" aria-live="polite">Loading job portal…</div>
      </section>
    }>
      <JobsPortalClient initialJobs={initialJobs} initialTierKey={initialTierKey} />
    </Suspense>
  );
}
