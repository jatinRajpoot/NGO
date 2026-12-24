import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, FileText, FolderOpen } from 'lucide-react';
import PageHero from '../components/PageHero';
import { aims, coreAreas, organization, workSectors } from '../data/site-data';
import { listEvents, listProjects } from '../lib/operations-store';
import { listNews, listPosts } from '../lib/posts-store';
import { getPublicGeneralMembers } from '../lib/membership-suite-store';

export const revalidate = 60;

export const metadata = {
  title: 'Impact | GSDD Foundation',
  description: 'Live impact dashboard for GSDD Foundation: projects, events, members, and published stories by sector, with links to audit reports and the project tracker.',
  alternates: { canonical: '/impact/' },
};

async function safeLoad(label, loader, fallback) {
  try {
    return { data: await loader(), loaded: true };
  } catch (err) {
    console.warn(`[impact] ${label} read failed, showing fallback: ${err?.message || err}`);
    return { data: fallback, loaded: false };
  }
}

const SECTOR_KEYWORDS = [
  ['health'],
  ['education', 'literacy'],
  ['skill', 'vocational', 'tailoring'],
  ['digital', 'computer'],
  ['women'],
  ['livelihood', 'self-help', 'employment'],
  ['rural', 'community'],
  ['environment', 'water', 'hygiene'],
  ['scheme', 'public service'],
  ['survey', 'research'],
  ['youth'],
  ['welfare', 'inclusion'],
];

function sectorCountsForProjects(projects) {
  const counts = workSectors.map(() => 0);
  for (const project of projects || []) {
    const haystack = `${project.category || ''} ${project.title || ''} ${project.description || ''}`.toLowerCase();
    const index = SECTOR_KEYWORDS.findIndex((keywords) => keywords.some((word) => haystack.includes(word)));
    if (index >= 0) counts[index] += 1;
  }
  return counts;
}

export default async function ImpactPage() {
  const [projectsResult, eventsResult, postsResult, newsResult, membersResult] = await Promise.all([
    safeLoad('projects', () => listProjects({ tab: 'all' }), []),
    safeLoad('events', () => listEvents({ tab: 'all', publicOnly: true }), []),
    safeLoad('posts', () => listPosts({ filter: 'all' }), []),
    safeLoad('news', () => listNews({ type: 'active' }), []),
    safeLoad('members', () => getPublicGeneralMembers({ q: '' }), []),
  ]);

  const opsProjects = Array.isArray(projectsResult.data) ? projectsResult.data : [];
  const events = Array.isArray(eventsResult.data) ? eventsResult.data : [];
  const posts = Array.isArray(postsResult.data) ? postsResult.data : [];
  const news = Array.isArray(newsResult.data) ? newsResult.data : [];
  const members = Array.isArray(membersResult.data) ? membersResult.data : [];

  const todayKey = new Date().toISOString().slice(0, 10);
  const upcomingEvents = events.filter((evt) => String(evt.date || '').slice(0, 10) >= todayKey).length;
  const activeProjects = opsProjects.filter((project) => project.status === 'Active').length;
  const completedProjects = opsProjects.filter((project) => project.status === 'Completed').length;
  const recordedSpend = opsProjects.reduce((sum, project) => sum + Number(project.spentAmount || 0), 0);
  const goalTotal = opsProjects.reduce((sum, project) => sum + Number(project.goalAmount || 0), 0);
  const sectorCounts = sectorCountsForProjects(opsProjects);

  const metrics = [
    { label: 'Work sectors covered', value: String(workSectors.length), note: `${coreAreas.length} core areas · ${aims.length} stated aims` },
    { label: 'Live projects on portal', value: projectsResult.loaded ? String(opsProjects.length) : '—', note: `${activeProjects} active · ${completedProjects} completed` },
    { label: 'Published events', value: eventsResult.loaded ? String(events.length) : '—', note: `${upcomingEvents} upcoming` },
    { label: 'Active verified members', value: membersResult.loaded ? String(members.length) : '—', note: 'Public member registry' },
    { label: 'Stories & news published', value: postsResult.loaded || newsResult.loaded ? String(posts.length + news.length) : '—', note: `${posts.length} activity / press · ${news.length} news` },
    { label: 'Recorded project spend', value: projectsResult.loaded ? `₹${recordedSpend.toLocaleString('en-IN')}` : '—', note: goalTotal ? `Against ₹${goalTotal.toLocaleString('en-IN')} project goals` : 'From the public project tracker' },
  ];

  return (
    <>
      <PageHero
        eyebrow="About us › Impact"
        title="Impact you can count — and check."
        description="A live dashboard of what the foundation has published across projects, events, members, and stories, broken down sector by sector. Every figure below refreshes from the portal itself."
        image="/images/rural-community.jpg"
        imageAlt="Women and children gathered in a rural community"
        actionLabel="See audit reports"
        actionHref="/audit-report/"
      />

      <section className="section-pad">
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Live metrics dashboard</p>
              <h2>The portal record at a glance.</h2>
            </div>
            <p>Counts are read live from the foundation&apos;s project tracker, events board, member registry, and newsroom at page load (refreshing every minute). Sectors and aims come from the foundation&apos;s published mandate — no beneficiary totals are estimated on this page.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: 18, marginBottom: 16 }}>
            {metrics.map((metric) => (
              <article key={metric.label} style={{ background: '#FFFFFF', border: '1px solid #E2E6E1', borderTop: '3px solid #135139', borderRadius: 12, padding: 22 }}>
                <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#5A6960' }}>{metric.label}</p>
                <p style={{ margin: '0 0 6px', fontSize: 30, fontWeight: 900, lineHeight: 1.1, color: '#135139' }}>{metric.value}</p>
                <p style={{ margin: 0, fontSize: 12, color: '#5A6960' }}>{metric.note}</p>
              </article>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Link href="/audit-report/" className="button button-blue"><FileText size={16} aria-hidden="true" /> Audit reports <ArrowRight size={15} aria-hidden="true" /></Link>
            <Link href="/projects/" className="button button-outline"><FolderOpen size={16} aria-hidden="true" /> Project tracker <ArrowRight size={15} aria-hidden="true" /></Link>
            <Link href="/transparency/" className="button button-outline">Statutory registrations</Link>
            <Link href="/success-stories/" className="button button-gold">Read success stories</Link>
          </div>
        </div>
      </section>

      <section className="section-pad" style={{ background: '#FFFFFF', borderTop: '1px solid #ECE7DE', borderBottom: '1px solid #ECE7DE' }}>
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Sector by sector</p>
              <h2>Where the work lands.</h2>
            </div>
            <p>Each published sector is shown with the live projects currently tagged to it on the portal tracker. A sector with zero tagged projects is still part of the mandate — it simply has no project record published yet.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20 }}>
            {workSectors.map((sector, index) => (
              <article key={sector.number} style={{ border: '1px solid #EAE6DE', background: '#FCFBF9', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative', height: 130, background: '#D9D4C8' }}>
                  <Image src={sector.image} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectFit: 'cover' }} />
                  <span style={{ position: 'absolute', top: 12, left: 12, padding: '4px 10px', borderRadius: 999, background: '#135139', color: '#FFFFFF', fontSize: 11, fontWeight: 800 }}>SECTOR {sector.number}</span>
                  <span style={{ position: 'absolute', top: 12, right: 12, padding: '4px 10px', borderRadius: 999, background: '#FFFFFF', color: '#16211B', fontSize: 11, fontWeight: 800 }}>
                    {projectsResult.loaded ? `${sectorCounts[index]} live project${sectorCounts[index] === 1 ? '' : 's'}` : 'Tracker unavailable'}
                  </span>
                </div>
                <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <h3 style={{ margin: 0, fontSize: 17, color: '#16211B' }}>{sector.title}</h3>
                  <p style={{ margin: 0, fontSize: 12, lineHeight: 1.75, color: '#475569', flex: 1 }}>{sector.description}</p>
                  <Link href="/projects/" className="text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>See related projects <ArrowRight size={14} aria-hidden="true" /></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="container" style={{ display: 'grid', gap: 22 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20, alignItems: 'stretch' }}>
            <article style={{ background: 'linear-gradient(155deg, #134E36 0%, #0E3A28 100%)', color: '#FFFFFF', padding: 'clamp(24px, 4vw, 36px)', borderRadius: 12 }}>
              <p className="eyebrow eyebrow-light"><span /> Accountability</p>
              <h2 style={{ margin: '0 0 10px', fontSize: 'clamp(22px, 2.6vw, 30px)', color: '#FFFFFF' }}>Impact claims should survive an audit.</h2>
              <p style={{ margin: '0 0 18px', fontSize: 13, lineHeight: 1.8, color: '#D7EAE0' }}>
                {organization.legalName} (CIN {organization.cin}) publishes its statutory identifiers, verified donation ledger, and project tracker so donors, partners, and citizens can reconcile every rupee and every activity. Form 10BE guidance and annual audit filings are available on request.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Link href="/audit-report/" className="button button-outline-light" style={{ background: '#FFFFFF', color: '#135139', borderColor: '#FFFFFF' }}>Audit reports <ArrowRight size={15} aria-hidden="true" /></Link>
                <Link href="/donation-history/" className="button button-outline-light">Verified donations</Link>
              </div>
            </article>
            <article style={{ background: '#FFFFFF', border: '1px solid #E2E6E1', padding: 'clamp(24px, 4vw, 36px)', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p className="eyebrow"><span /> Your part in the next number</p>
              <h2 style={{ margin: 0, fontSize: 'clamp(22px, 2.6vw, 30px)', color: '#16211B' }}>Fund it. Join it. Carry it to one more panchayat.</h2>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8, color: '#475569', flex: 1 }}>
                A monthly contribution keeps a health camp stocked; a volunteer application puts a coordinator in the next village. Both show up on this dashboard as published projects, events, and members.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Link href="/donate/" className="button button-donate">Donate now <ArrowRight size={15} aria-hidden="true" /></Link>
                <Link href="/get-involved/" className="button button-blue">Join us</Link>
                <Link href="/success-stories/" className="text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>Stories behind the numbers <ArrowRight size={14} aria-hidden="true" /></Link>
              </div>
            </article>
          </div>
          <p style={{ margin: 0, fontSize: 11, color: '#64748B', textAlign: 'center' }}>
            Live figures refresh every minute from portal records. Illustrative programme concepts describing the foundation&apos;s stated focus areas are labelled as concepts on the <Link href="/projects/" style={{ color: '#135139', fontWeight: 700 }}>projects page</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
