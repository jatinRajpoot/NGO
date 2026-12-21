import Link from 'next/link';
import { ArrowRight, CalendarDays, FileText, ListOrdered } from 'lucide-react';
import PageHero from '../components/PageHero';
import EmptyState from '../components/EmptyState';
import HrPolicyPrintButton from './HrPolicyPrintButton';
import { getHrPolicy } from '../lib/documents-store';
import { organization } from '../data/site-data';

export const revalidate = 60;

export const metadata = {
  title: 'HR Policy | GSDD Foundation',
  description:
    'Organisation & HR Policy of Global Skills & Digital Development Foundation — code of conduct, coordinator hierarchy, leave, safeguarding & POSH, grievance redressal, and volunteer guidelines.',
  alternates: { canonical: '/hr-policy/' },
};

function formatDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return raw;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export default async function HrPolicyPage() {
  let policy = null;
  let unavailable = false;
  try {
    policy = await getHrPolicy();
  } catch (error) {
    console.error('Failed to load HR policy:', error);
    unavailable = true;
  }

  const sections = policy && Array.isArray(policy.sections) ? policy.sections : [];

  return (
    <>
      <PageHero
        eyebrow="People & workplace"
        title="Organisation & HR Policy."
        description="How GSDD Foundation staff, coordinators, volunteers, and interns work together — conduct, hierarchy, leave, safeguarding, and grievance redressal."
        image="/images/rural-community.jpg"
        imageAlt="Women and children gathered in a rural community"
        actionLabel="Audit reports"
        actionHref="/audit-report"
      />
      <section className="section-pad" style={{ background: '#fff' }}>
        <div className="container">
          {unavailable || !policy || sections.length === 0 ? (
            <EmptyState
              eyebrow="HR policy"
              title="Policy temporarily unavailable"
              description="The Organisation & HR Policy could not be loaded right now. Please check back shortly, or contact the foundation office for a copy."
              actionLabel="Contact the foundation"
              actionHref="/contact"
            />
          ) : (
            <>
              <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14, marginBottom: 22 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 13, color: 'var(--gsdd-text-muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CalendarDays size={15} aria-hidden="true" /> Effective {formatDate(policy.effectiveDate)}
                  </span>
                  <span>Version {policy.version || '1.0'}</span>
                  <span>Last updated {formatDate(policy.updatedAt)}</span>
                </div>
                <HrPolicyPrintButton />
              </div>

              <div className="printable-frame" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, .72fr) minmax(0, 1.28fr)', gap: 'clamp(28px, 5vw, 56px)', alignItems: 'start' }}>
                <aside className="no-print" aria-label="Table of contents" style={{ position: 'sticky', top: 110, background: '#FAF9F6', border: '1px solid #E8E4DB', padding: 22 }}>
                  <p className="eyebrow"><span /> Contents</p>
                  <h2 style={{ margin: '0 0 12px', fontSize: 19, color: 'var(--gsdd-navy-dark)' }}>
                    <ListOrdered size={18} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 6 }} />
                    Policy sections
                  </h2>
                  <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, lineHeight: 2 }}>
                    {sections.map((section) => (
                      <li key={section.id}>
                        <a href={`#${section.id}`} style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 600, textDecoration: 'none' }}>
                          {section.heading}
                        </a>
                      </li>
                    ))}
                  </ol>
                  <p style={{ margin: '16px 0 0', fontSize: 12, lineHeight: 1.7, color: 'var(--gsdd-text-muted)' }}>
                    This policy applies to staff, coordinators, volunteers, and interns of{' '}
                    {organization.legalName} ({organization.shortName}).
                  </p>
                </aside>

                <article>
                  <header style={{ borderBottom: '2px solid var(--gsdd-gold-accent)', paddingBottom: 16, marginBottom: 8 }}>
                    <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: '#84641D' }}>{organization.shortName}</p>
                    <h2 style={{ margin: '0 0 6px', fontSize: 'clamp(24px, 3.4vw, 34px)', color: 'var(--gsdd-navy-dark)' }}>
                      {policy.title || 'Human Resources Policy'}
                    </h2>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--gsdd-text-muted)' }}>
                      {policy.organization || organization.legalName} · Effective {formatDate(policy.effectiveDate)} · Version {policy.version || '1.0'}
                    </p>
                  </header>

                  {sections.map((section, index) => (
                    <section key={section.id} id={section.id} style={{ padding: '20px 0', borderBottom: '1px solid #E8E4DB', scrollMarginTop: 130 }}>
                      <h3 style={{ margin: '0 0 10px', fontSize: 20, color: 'var(--gsdd-navy-dark)' }}>
                        <span style={{ color: '#84641D', marginRight: 8 }}>{String(index + 1).padStart(2, '0')}.</span>
                        {section.heading}
                      </h3>
                      {(section.paragraphs || []).map((paragraph) => (
                        <p key={paragraph.slice(0, 60) + paragraph.length} style={{ fontSize: 13.5, lineHeight: 1.8, color: 'var(--gsdd-text-body)' }}>
                          {paragraph}
                        </p>
                      ))}
                      {Array.isArray(section.points) && section.points.length > 0 && (
                        <ul style={{ margin: '10px 0 0', paddingLeft: 20, fontSize: 13, lineHeight: 1.75 }}>
                          {section.points.map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}

                  <p style={{ marginTop: 22, fontSize: 12, lineHeight: 1.7, color: 'var(--gsdd-text-muted)' }}>
                    Questions about this policy? Contact the foundation office at{' '}
                    <a href={`mailto:${organization.email}`} style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700 }}>{organization.email}</a>
                    {' '}· {organization.phone}. For grievances, see also the{' '}
                    <Link href="/complaints" style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700 }}>complaints page</Link>.
                  </p>
                </article>
              </div>

              <div className="team-contact-note">
                <p style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <FileText size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    Joining the foundation as a volunteer or intern? Read the volunteer &amp; internship
                    guidelines above, then explore open roles.
                  </span>
                </p>
                <Link className="text-link" href="/careers">
                  Careers &amp; internships <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
