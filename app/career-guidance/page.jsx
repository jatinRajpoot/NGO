import { Suspense } from 'react';
import CareerGuidanceClient from './CareerGuidanceClient';
import { listGuidancePrograms } from '../lib/partners-store';

export const metadata = {
  title: 'Career Guidance — Training Programs & Skills Courses | GSDD Foundation',
  description:
    'Explore GSDD Foundation Training Programs and Skills Courses (Online, Offline and Hybrid), check duration, fees and eligibility, and enrol online.',
};

export const dynamic = 'force-dynamic';

export default async function CareerGuidancePage({ searchParams }) {
  const resolved = searchParams ? await searchParams : {};
  const rawType = typeof resolved.type === 'string' ? resolved.type.trim().toLowerCase() : '';
  const initialTypeKey = rawType === 'skills' || rawType === 'skills course' || rawType === 'skills courses' ? 'skills' : 'training';
  const initialType = initialTypeKey === 'skills' ? 'Skills Course' : 'Training Program';

  let initialPrograms = null;
  let initialTypeCounts = null;
  try {
    const [filtered, all] = await Promise.all([
      listGuidancePrograms({ type: initialType, activeOnly: true }),
      listGuidancePrograms({ type: 'all', activeOnly: true }),
    ]);
    initialPrograms = filtered;
    initialTypeCounts = {
      training: all.filter((p) => String(p.type || '') === 'Training Program').length,
      skills: all.filter((p) => String(p.type || '') === 'Skills Course').length,
    };
  } catch {
    initialPrograms = null;
    initialTypeCounts = null;
  }

  return (
    <Suspense fallback={
      <section className="section-pad">
        <div className="container" aria-live="polite">Loading career guidance programs…</div>
      </section>
    }>
      <CareerGuidanceClient initialItems={initialPrograms} initialTypeKey={initialTypeKey} initialTypeCounts={initialTypeCounts} />
    </Suspense>
  );
}
