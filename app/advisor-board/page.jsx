import Link from 'next/link';
import { ArrowRight, BadgeCheck, Mail, Scale, ShieldCheck, Stethoscope } from 'lucide-react';
import PageHero from '../components/PageHero';
import { listManagementBody } from '../lib/membership-suite-store';
import { credentials, organization } from '../data/site-data';

export const revalidate = 60;

export const metadata = {
  title: 'Advisor Board & Trustees | GSDD Foundation',
  description:
    'Board of Trustees, senior advisors, and legal, financial, and medical advisors of Global Skills & Digital Development Foundation.',
  alternates: { canonical: '/advisor-board/' },
};

// Specialist advisors and founding leadership reproduced from the public
// records in app/team/TeamList.jsx. Management-body (Board) entries are
// loaded live from membership-suite-store.js and take precedence on name
// matches, so desk edits in Admin Panel > Membership Suite are reflected.
const SPECIALIST_PEOPLE = [
  {
    name: 'Manoj Kumar Bishwas',
    designation: 'Founder / Chief Executive Officer',
    group: 'trustees',
    badge: 'Founder / CEO',
    about: 'Founding leadership listed in public records supplied by Global Skills & Digital Development Foundation. Presides over strategic planning, MCA compliance liaison, and trustee council meetings.',
  },
  {
    name: 'Arvind Kumar',
    designation: 'Founder / Managing Director',
    group: 'trustees',
    badge: 'Founder / MD',
    about: 'Founding leadership listed in public records supplied by Global Skills & Digital Development Foundation. Directs day-to-day operations, programme budgets, and CSR partnerships.',
  },
  {
    name: 'Jatin Rajpoot',
    designation: 'President (Committee Directory)',
    group: 'senior',
    badge: 'President',
    about: 'Presides over executive coordination, youth digital empowerment outreach, and district-level initiatives.',
  },
  {
    name: 'Amit Kumar Singh',
    designation: 'General Secretary (Committee Directory)',
    group: 'senior',
    badge: 'General Secretary',
    about: 'Supports foundation administration, compliance documentation, membership coordination, and official reporting.',
  },
  {
    name: 'Pooja Kumari',
    designation: 'Executive Member & Education In-charge',
    group: 'senior',
    badge: 'Education In-charge',
    about: 'Coordinates tuition centres, student mentorship programmes, and rural digital literacy workshops.',
  },
  {
    name: 'Advocate R. K. Verma',
    designation: 'Legal & Governance Counsel',
    group: 'legal',
    badge: 'Legal Advisory',
    about: 'Advises on Section 8 compliance, statutory transparency, CSR partnerships, and legal governance.',
  },
  {
    name: 'Dr. Ramesh Kumar Sharma',
    designation: 'Medical Advisor',
    group: 'medical',
    badge: 'Advisory Board',
    about: 'Advises on community health camps, preventive sanitation workshops, and rural medical outreach programmes.',
  },
];

const GROUPS = [
  {
    id: 'trustees',
    title: 'Board of Trustees',
    eyebrow: 'Governance',
    description: 'The trustees accountable for the foundation\u2019s direction, compliance, and published records.',
  },
  {
    id: 'senior',
    title: 'Senior Advisors',
    eyebrow: 'Executive committee',
    description: 'Committee-directory office bearers who coordinate districts, documentation, and education programmes.',
  },
  {
    id: 'legal',
    title: 'Legal & Financial Advisors',
    eyebrow: 'Compliance counsel',
    description: 'Independent counsel for Section 8 governance, statutory transparency, and partnership due diligence.',
  },
  {
    id: 'medical',
    title: 'Medical Advisors',
    eyebrow: 'Health desk',
    description: 'Clinical advisors for preventive health camps, nutrition drives, and partner-clinic coordination.',
  },
];

const HONORIFICS = new Set(['dr', 'prof', 'mr', 'mrs', 'ms', 'shri', 'smt', 'adv', 'advocate']);

export function getInitials(name) {
  let text = String(name || '').trim();
  // Split an honorific glued to the name ("Dr.Rajesh" -> "Dr. Rajesh") before
  // tokenizing, then drop honorific tokens and leading punctuation per token
  // so ". Ramesh" or "Dr. Rajesh Kumar" can never yield a ".R"-style avatar.
  text = text.replace(/^(dr|prof|mr|mrs|ms|shri|smt|adv|advocate)\.(?=[A-Za-z])/i, '$1. ');
  const words = text
    .split(/\s+/)
    .map((token) => token.replace(/^[^A-Za-z]+/, '').replace(/[^A-Za-z]+$/, ''))
    .filter((word) => word.length > 0 && !HONORIFICS.has(word.toLowerCase()));
  if (!words.length) return 'GS';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

const initialsFor = getInitials;

function groupForManagementEntry(entry) {
  const hay = `${entry.designation || ''} ${entry.about || ''}`.toLowerCase();
  if (/medical|health|clinic|physician|hospital/.test(hay)) return 'medical';
  if (/legal|counsel|advocate|compliance/.test(hay)) return 'legal';
  return 'trustees';
}

function AdvisorCard({ person }) {
  const initials = initialsFor(person.name);
  return (
    <article className="team-card-expanded">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
        {person.photoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded member photo
          <img
            src={person.photoSrc}
            alt=""
            width={72}
            height={72}
            loading="lazy"
            style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', flex: '0 0 72px' }}
          />
        ) : (
          <div className="team-profile-initials" aria-hidden="true">{initials}</div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <span className="team-badge team-badge-advisory">{person.badge || person.designation}</span>
          <h3 style={{ margin: '6px 0 2px', fontSize: 18, color: 'var(--gsdd-navy-dark)' }}>{person.name}</h3>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#7B684B' }}>{person.designation}</span>
        </div>
      </div>
      {person.about && <p className="team-bio">{person.about}</p>}
    </article>
  );
}

export default async function AdvisorBoardPage() {
  let managementBody = [];
  try {
    managementBody = await listManagementBody({ publicOnly: true });
  } catch (error) {
    console.error('Failed to load management body:', error);
    managementBody = [];
  }

  // Management-body entries (admin-managed) first, then static specialists
  // that are not already represented under the same name.
  const seen = new Set();
  const people = [];
  for (const entry of managementBody) {
    const key = String(entry.name || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    people.push({
      name: entry.name,
      designation: entry.designation,
      about: entry.about,
      photoSrc: entry.photoSrc || entry.photo || '',
      group: groupForManagementEntry(entry),
      badge: entry.designation,
    });
  }
  for (const person of SPECIALIST_PEOPLE) {
    const key = person.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    people.push(person);
  }

  return (
    <>
      <PageHero
        eyebrow="Governance & advice"
        title="Advisor Board & Trustees."
        description="The trustees and advisors guiding Global Skills & Digital Development Foundation — governance, legal and financial counsel, and medical leadership for community programmes."
        image="/images/rural-community.jpg"
        imageAlt="Women and children gathered in a rural community"
        actionLabel="Management body directory"
        actionHref="/management-body"
      />
      <section className="section-pad team-page-section">
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Who governs the foundation</p>
              <h2>Trustees, advisors &amp; counsel.</h2>
            </div>
            <p>
              Board entries are maintained by the foundation office; founding leadership
              and committee-directory advisors are reproduced from public records
              supplied by the foundation. Contact is routed through the foundation office.
            </p>
          </div>

          {GROUPS.map((group) => {
            const members = people.filter((p) => p.group === group.id);
            if (!members.length) return null;
            return (
              <div key={group.id} style={{ marginBottom: 40 }}>
                <div className="section-heading section-heading-row" style={{ marginBottom: 16 }}>
                  <div>
                    <p className="eyebrow"><span /> {group.eyebrow}</p>
                    <h2 style={{ fontSize: 'clamp(20px, 2.6vw, 28px)' }}>{group.title}</h2>
                  </div>
                  <p>{group.description}</p>
                </div>
                <div className="team-profile-list" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))' }}>
                  {members.map((person) => (
                    <AdvisorCard key={`${group.id}-${person.name}`} person={person} />
                  ))}
                </div>
              </div>
            );
          })}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 18, marginTop: 8 }}>
            <article style={{ border: '1px solid #E8E4DB', padding: 22, background: '#FAF9F6' }}>
              <Scale size={22} aria-hidden="true" style={{ color: '#84641D' }} />
              <h3 style={{ margin: '10px 0 6px', fontSize: 18, color: 'var(--gsdd-navy-dark)' }}>Governance commitment</h3>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-muted)' }}>
                As a Section 8 company (CIN {organization.cin}), the foundation publishes its
                statutory identifiers, audit summaries, and certificates for public scrutiny,
                and routes grievances through a recorded reference-number system.
              </p>
              <p style={{ margin: '12px 0 0' }}>
                <Link className="text-link" href="/audit-report">
                  Audit reports &amp; notices <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </p>
            </article>
            <article style={{ border: '1px solid #E8E4DB', padding: 22, background: '#FAF9F6' }}>
              <Stethoscope size={22} aria-hidden="true" style={{ color: '#15803D' }} />
              <h3 style={{ margin: '10px 0 6px', fontSize: 18, color: 'var(--gsdd-navy-dark)' }}>Health &amp; safeguarding</h3>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-muted)' }}>
                Medical advisors guide preventive-health programmes only; the foundation is
                not a hospital. Safeguarding, POSH, and grievance escalations follow the
                published HR policy.
              </p>
              <p style={{ margin: '12px 0 0' }}>
                <Link className="text-link" href="/hr-policy">
                  Organisation &amp; HR Policy <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </p>
            </article>
            <article style={{ border: '1px solid #E8E4DB', padding: 22, background: '#FAF9F6' }}>
              <ShieldCheck size={22} aria-hidden="true" style={{ color: 'var(--gsdd-blue-primary)' }} />
              <h3 style={{ margin: '10px 0 6px', fontSize: 18, color: 'var(--gsdd-navy-dark)' }}>Verify credentials</h3>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-muted)' }}>
                Darpan ID {organization.darpan} · Section 12A {organization.tax12a} · Section 80G{' '}
                {organization.tax80g}. Confirm current eligibility directly with the foundation.
              </p>
              <p style={{ margin: '12px 0 0' }}>
                <Link className="text-link" href="/our-certificates">
                  Certificates vault <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </p>
            </article>
          </div>

          <div className="foundation-details-card" style={{ marginTop: 28 }}>
            <div className="foundation-details-header">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <BadgeCheck size={20} aria-hidden="true" style={{ color: 'var(--gsdd-blue-primary)' }} />
                <h3 style={{ margin: 0 }}>Statutory identifiers</h3>
              </span>
            </div>
            <div className="foundation-details-grid">
              {credentials.map(([label, value]) => (
                <div className="detail-item" key={label}>
                  <span className="label">{label}</span>
                  <span className="value">{value}</span>
                </div>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--gsdd-text-muted)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <Mail size={14} aria-hidden="true" />
              <span>
                Board &amp; advisor correspondence via the foundation office:{' '}
                <a href={`mailto:${organization.email}`} style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700 }}>{organization.email}</a>
                {' '}· {organization.phone}
              </span>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
