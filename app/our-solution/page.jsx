import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, BadgeCheck, Globe, GraduationCap, HeartPulse, Network, ShieldCheck } from 'lucide-react';
import PageHero from '../components/PageHero';
import { aims, coreAreas, credentials, organization, workSectors } from '../data/site-data';

export const metadata = {
  title: 'Our Solution | GSDD Foundation',
  description: 'How GSDD Foundation integrates a digital NGO ecosystem, affordable healthcare and health cards, a grassroots coordinator network, education guidance, and transparent 80G/12A governance.',
  alternates: { canonical: '/our-solution/' },
};

const PILLARS = [
  {
    number: '01',
    icon: Globe,
    title: 'Digital NGO Ecosystem',
    subtitle: 'One portal from first enquiry to verified credential',
    description: 'Members, donors, coordinators, and beneficiaries meet in a single digital ecosystem instead of scattered paper registers. Public pages publish events, projects, and verified donation history, while member and donor accounts issue QR-verifiable ID cards, appointment letters, certificates, and 80G-linked receipts that anyone can check on the verification registry.',
    points: ['QR-verifiable Member ID cards, appointment letters, and donor cards', 'Online registration for members, health cards, events, and volunteering', 'Public transparency ledger for verified donations and audit reports'],
    links: [
      { label: 'Download or renew an ID card', href: '/id-card/' },
      { label: 'Verify any document', href: '/verify/' },
      { label: 'Browse donation history', href: '/donation-history/' },
    ],
    image: '/images/computer-lab.jpg',
    imageAlt: 'Students working at computers in a community computer lab',
  },
  {
    number: '02',
    icon: HeartPulse,
    title: 'Affordable Healthcare & Health Card Network',
    subtitle: 'Preventive care that reaches the panchayat',
    description: 'Village health camps, maternal hygiene drives, and clean-water awareness are paired with a household Health Card so families in Araria and neighbouring blocks can be screened early, referred in time, and followed up by local coordinators — bringing essential preventive care closer and more affordable.',
    points: ['Preventive screening, hygiene, and nutrition awareness camps', 'Health Card enrolment for households and beneficiaries', 'Referral guidance toward public facilities and partner clinics'],
    links: [
      { label: 'Apply for a Health Card', href: '/healthcard/' },
      { label: 'See health events', href: '/events/calendar/' },
      { label: 'Explore health projects', href: '/projects/' },
    ],
    image: '/images/health-check.jpg',
    imageAlt: 'A doctor checking a patient during a community health camp',
  },
  {
    number: '03',
    icon: Network,
    title: 'Grassroots Coordinator Network — State to Panchayat',
    subtitle: 'Local people, accountable structure',
    description: 'A layered coordinator network runs from state and district leadership down to block and panchayat volunteers. Coordinators mobilise camps, verify beneficiaries at the doorstep, collect field donations with official receipts, and report back through the same portal — so every activity has a named local owner.',
    points: ['District and block coordinators with verified designations', 'Panchayat-level volunteers for outreach and follow-up', 'Appointment letters and ID cards that make every role verifiable'],
    links: [
      { label: 'Join as a member or volunteer', href: '/member/register/' },
      { label: 'Meet the management body', href: '/management-body/' },
      { label: 'Verify a member', href: '/member-verification/' },
    ],
    image: '/images/rural-community.jpg',
    imageAlt: 'Women and children gathered at a rural community event',
  },
  {
    number: '04',
    icon: GraduationCap,
    title: 'Education & Skill Guidance',
    subtitle: 'From first computer lesson to first livelihood',
    description: 'Digital literacy classes, career guidance, women’s tailoring and self-help training, and government-scheme awareness turn information into income. Learners progress from computer basics and cyber safety to vocational skills, scholarship and scheme applications, and self-employment mentoring.',
    points: ['Digital literacy and cyber-awareness workshops for youth', 'Tailoring, self-help, and livelihood cohorts for women', 'Scholarship, scheme, and career guidance for first-generation learners'],
    links: [
      { label: 'See upcoming workshops', href: '/events/calendar/' },
      { label: 'Explore education projects', href: '/projects/' },
      { label: 'Apply for an internship', href: '/internships/' },
    ],
    image: '/hero-bg.jpg',
    imageAlt: 'Children reading and learning together in a village',
  },
  {
    number: '05',
    icon: ShieldCheck,
    title: 'Transparent 80G / 12A Governance',
    subtitle: 'Registered, audited, and open to inspection',
    description: 'The foundation operates as a Section 8 non-profit with CIN, NITI Aayog Darpan, Section 12A, and Section 80G registrations. Donations enter a public verified ledger, receipts are QR-checkable, and credentials, audit reports, and project spending are published for donors and partners to inspect at any time.',
    points: ['Section 12A & 80G identifiers with a public donation ledger', 'QR-verifiable receipts, certificates, and appointment letters', 'Published credentials, audit reports, and project trackers'],
    links: [
      { label: 'Read audit reports', href: '/audit-report/' },
      { label: 'View statutory registrations', href: '/transparency/' },
      { label: 'Get your Donor Card', href: '/donor-card/' },
    ],
    image: '/media/community-learning.jpg',
    imageAlt: 'Children and educators gathered in a community classroom',
  },
];

export default function OurSolutionPage() {
  return (
    <>
      <PageHero
        eyebrow="Important links › Our Solution"
        title="One integrated architecture for lasting local change."
        description="How GSDD Foundation connects digital systems, healthcare, grassroots coordinators, education, and transparent governance into a single solution for underserved communities."
        image="/images/rural-community.jpg"
        imageAlt="Women and children gathered in a rural community"
        actionLabel="Get involved"
        actionHref="/get-involved/"
      />

      <section className="section-pad">
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> The problem we solve</p>
              <h2>Access fails in fragments. We connect the pieces.</h2>
            </div>
            <p>
              In rural Bihar, a family may live within reach of a health camp, a computer class, and a government scheme — yet never receive any of them, because information, trust, and follow-up do not travel. {organization.shortName} (&quot;{organization.tagline}&quot;) was built to close that last mile: one accountable local network, one digital record for every participant, and governance that donors and citizens can verify.
            </p>
          </div>

          <div style={{ display: 'grid', gap: 28 }}>
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article key={pillar.number} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 0, background: '#FFFFFF', border: '1px solid #E8E4DB', borderRadius: 12, overflow: 'hidden' }}>
                  <div style={{ position: 'relative', minHeight: 240, background: '#D9D4C8' }}>
                    <Image src={pillar.image} alt={pillar.imageAlt} fill sizes="(max-width: 800px) 100vw, 45vw" style={{ objectFit: 'cover' }} />
                    <span style={{ position: 'absolute', top: 16, left: 16, padding: '6px 12px', borderRadius: 999, background: '#135139', color: '#FFFFFF', fontSize: 11, fontWeight: 800, letterSpacing: '0.08em' }}>PILLAR {pillar.number}</span>
                  </div>
                  <div style={{ padding: 'clamp(22px, 4vw, 36px)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 10, background: '#EBF5EF', color: '#135139', marginBottom: 14 }}>
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <h2 style={{ margin: '0 0 4px', fontSize: 'clamp(22px, 2.6vw, 30px)', color: 'var(--gsdd-navy-dark)' }}>{pillar.title}</h2>
                    <p style={{ margin: '0 0 12px', fontSize: 12, fontWeight: 700, color: '#92600A', letterSpacing: '0.03em' }}>{pillar.subtitle}</p>
                    <p style={{ margin: '0 0 16px', fontSize: 13, lineHeight: 1.8, color: '#475569' }}>{pillar.description}</p>
                    <ul style={{ margin: '0 0 18px', padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
                      {pillar.points.map((point) => (
                        <li key={point} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: '#1E293B' }}>
                          <BadgeCheck size={16} aria-hidden="true" style={{ color: '#15803D', flex: '0 0 auto', marginTop: 2 }} />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {pillar.links.map((link) => (
                        <Link key={link.href} href={link.href} className="text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          {link.label} <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-pad" style={{ background: '#FFFFFF', borderTop: '1px solid #ECE7DE', borderBottom: '1px solid #ECE7DE' }}>
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> How the pieces fit</p>
              <h2>Five focus areas, twelve working sectors.</h2>
            </div>
            <p>The architecture above is delivered through the foundation&apos;s {coreAreas.length} core areas and <Link href="/work-sectors" className="text-link">twelve work sectors</Link>, guided by its <Link href="/about" className="text-link">{aims.length} stated aims</Link>.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 18 }}>
            {coreAreas.map((area) => (
              <article key={area.slug} style={{ border: '1px solid #EAE6DE', background: '#FCFBF9', padding: 20 }}>
                <span style={{ fontSize: 11, fontWeight: 900, color: '#92600A', letterSpacing: '0.08em' }}>{area.number}</span>
                <h3 style={{ margin: '8px 0 6px', fontSize: 16, color: 'var(--gsdd-navy-dark)' }}>{area.title}</h3>
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.7, color: '#475569' }}>{area.subtitle}</p>
              </article>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 22 }}>
            {workSectors.map((sector) => (
              <span key={sector.number} style={{ padding: '6px 12px', borderRadius: 999, border: '1px solid #E2E8F0', background: '#FFFFFF', fontSize: 11, fontWeight: 700, color: '#1E293B' }}>
                {sector.number} · {sector.title}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="section-pad">
        <div className="container" style={{ display: 'grid', gap: 24 }}>
          <div className="section-heading section-heading-centered" style={{ marginBottom: 0 }}>
            <p className="eyebrow"><span /> Start here</p>
            <h2>Whichever door you came through, begin in one step.</h2>
            <p>Every pillar above ends in a working public service on this portal — apply, verify, donate, or join.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 18 }}>
            {[
              { title: 'I want to join', text: 'Register as a member or volunteer and receive a verifiable ID card.', href: '/member/register/', cta: 'Apply for membership' },
              { title: 'I need healthcare access', text: 'Apply for a Health Card and find screening camps near you.', href: '/healthcard/', cta: 'Apply for Health Card' },
              { title: 'I want to support', text: 'Donate securely, then download your Donor Privilege Card and 80G-linked receipts.', href: '/donate/', cta: 'Donate now' },
              { title: 'I want to verify trust', text: 'Check registrations, audit reports, and any QR-coded document in seconds.', href: '/transparency/', cta: 'View transparency' },
            ].map((action) => (
              <article key={action.title} style={{ background: '#FFFFFF', border: '1px solid #E8E4DB', borderRadius: 10, padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 17, color: 'var(--gsdd-navy-dark)' }}>{action.title}</h3>
                <p style={{ margin: 0, fontSize: 12, lineHeight: 1.75, color: '#475569', flex: 1 }}>{action.text}</p>
                <Link href={action.href} className="button button-blue" style={{ justifyContent: 'center' }}>{action.cta} <ArrowRight size={15} aria-hidden="true" /></Link>
              </article>
            ))}
          </div>
          <p style={{ margin: 0, textAlign: 'center', fontSize: 12, color: '#475569' }}>
            Registered identity: {organization.legalName} · CIN {organization.cin} · 12A {organization.tax12a} · 80G {organization.tax80g}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {credentials.slice(0, 4).map(([label, value]) => (
              <span key={label} style={{ padding: '6px 12px', borderRadius: 999, background: '#FFFBEB', border: '1px solid #FDE68A', fontSize: 11, fontWeight: 700, color: '#92400E' }}>{label}: {value}</span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
