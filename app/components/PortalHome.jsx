import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  FileText,
  HeartPulse,
  Mail,
  MapPin,
  Megaphone,
  Network,
  Phone,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { coreAreas, organization } from '../data/site-data';
import PortalHomeHero from './PortalHomeHero';
import HomePortalBoard from './HomePortalBoard';
import FoundationDetailsCard from './FoundationDetailsCard';

const spotlightCards = [
  {
    label: 'Swasthya Suraksha Health Card',
    href: '/healthcard/',
    description: 'Apply, download or renew your family Health Card with instant QR verification.',
    Icon: HeartPulse,
  },
  {
    label: 'Healthcare Partner Network',
    href: '/healthcare-partners/',
    description: 'Browse empanelled partner hospitals, clinics, diagnostic labs, pharmacies and doctors.',
    Icon: Network,
  },
  {
    label: 'Our Partners & Franchise',
    href: '/partners/',
    description: 'Collaborate across 10 partner categories including NGOs, schools, hospitals, CSR and DSA.',
    Icon: UsersRound,
  },
  {
    label: 'Audit Reports & Filings',
    href: '/audit-report/',
    description: 'Review annual statutory filings, financial disclosures, approvals and official letters.',
    Icon: FileText,
  },
  {
    label: 'Podcast & Community Radio',
    href: '/podcast/',
    description: 'Listen to awareness episodes, field voices and educational programmes from the foundation.',
    Icon: Megaphone,
  },
];

const gallery = [
  { image: '/media/community-learning.jpg', alt: 'Learners gathered in a classroom setting', label: 'Learning together' },
  { image: '/media/community-health.jpg', alt: 'A community health awareness visit', label: 'Health and well-being' },
  { image: '/media/skills-activity.jpg', alt: 'Community participants engaged in a skills development activity', label: 'Skills and opportunity' },
  { image: '/media/women-workshop.jpg', alt: 'Women attending a community livelihood workshop', label: 'Women and livelihoods' },
  { image: '/images/computer-lab.jpg', alt: 'Students learning computer skills in an educational lab', label: 'Digital inclusion' },
  { image: '/media/community-gathering.jpg', alt: 'Community members gathered together for a local meeting', label: 'Stronger communities' },
];

export default function PortalHome({ initialNews = [], initialEvents = [] }) {
  return (
    <div className="gp-home">
      {/* 1. Edge-to-Edge Community Hero Banner */}
      <PortalHomeHero />

      {/* 2. Deep Forest Green Official Helpline & CIN Strip */}
      <section className="gp-helpline-bar" aria-label="Official helpline and statutory identification">
        <div className="gp-container gp-helpline-inner">
          <a className="gp-helpline-item" href={`tel:${organization.phoneHref}`}>
            <Phone size={14} aria-hidden="true" />
            <span>Helpline: {organization.phone}</span>
          </a>
          <a className="gp-helpline-item" href={`mailto:${organization.email}`}>
            <Mail size={14} aria-hidden="true" />
            <span>{organization.email}</span>
          </a>
          <span className="gp-helpline-item">
            <Clock size={14} aria-hidden="true" />
            <span>Mon–Sat, 10 AM–6 PM</span>
          </span>
          <Link className="gp-helpline-item" href="/transparency/" prefetch={false}>
            <ShieldCheck size={14} aria-hidden="true" />
            <span>CIN: {organization.cin}</span>
          </Link>
        </div>
      </section>

      {/* 3. Primary Institutional Portal Hub: Notice Board + Quick Links + GSDD Calendar */}
      <HomePortalBoard initialNews={initialNews} initialEvents={initialEvents} />

      {/* 4. Core Focus Areas & Programmes */}
      <section className="gp-section gp-section-alt" aria-label="Foundation focus areas">
        <div className="gp-container">
          <div className="gp-section-head">
            <div>
              <p className="gp-eyebrow">What matters to us</p>
              <h2>Our Focus Areas &amp; Programmes</h2>
              <p className="gp-section-desc">
                Practical initiatives spanning preventive healthcare, education, digital empowerment, women&rsquo;s livelihoods and grassroots community welfare.
              </p>
            </div>
            <Link className="gp-card-view-all" href="/core-areas/" prefetch={false}>
              Explore all focus areas <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="gp-programs-grid">
            {coreAreas.map((area) => (
              <article className="gp-program-card" key={area.slug}>
                <Link className="gp-program-media" href={`/core-areas/#${area.slug}`} prefetch={false}>
                  <Image
                    src={area.image}
                    alt={area.alt}
                    fill
                    sizes="(max-width: 680px) 100vw, (max-width: 1120px) 33vw, 260px"
                    loading="lazy"
                  />
                  <span className="gp-program-num" aria-hidden="true">{area.number}</span>
                  <span className="sr-only">Explore {area.title}</span>
                </Link>
                <div className="gp-program-body">
                  <h3>{area.title}</h3>
                  <p>{area.description}</p>
                  <Link className="gp-program-link" href={`/core-areas/#${area.slug}`} prefetch={false}>
                    Explore area <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Healthcare & Partner Ecosystem */}
      <section className="gp-section" aria-label="Healthcare and partner ecosystem">
        <div className="gp-container">
          <div className="gp-section-head">
            <div>
              <p className="gp-eyebrow">Public Services &amp; Network</p>
              <h2>Healthcare, Partners &amp; Transparency Hub</h2>
              <p className="gp-section-desc">
                Direct digital access to Swasthya Suraksha Health Cards, empanelled care providers, statutory reports and community broadcasts.
              </p>
            </div>
            <Link className="gp-card-view-all" href="/healthcare-partners/" prefetch={false}>
              Explore partner network <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="gp-services-grid">
            {spotlightCards.map(({ label, href, description, Icon }) => (
              <Link key={href} href={href} prefetch={false} className="gp-service-card">
                <span className="gp-service-icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={2} />
                </span>
                <strong>{label}</strong>
                <span className="gp-service-desc">{description}</span>
                <span className="gp-service-more">
                  Open portal <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. About GSDD Foundation & Founding Leadership */}
      <section className="gp-section gp-section-alt" aria-label="About GSDD Foundation and leadership">
        <div className="gp-container gp-about-grid">
          <div className="gp-about-photo">
            <Image
              src="/media/community-gathering.jpg"
              alt="Community members gathered for a local discussion in Raniganj, Bihar"
              fill
              sizes="(max-width: 980px) 100vw, 420px"
              loading="lazy"
            />
            <span className="gp-about-photo-badge" aria-hidden="true">
              <strong>GSDD Foundation</strong>
              <small>Raniganj, Araria, Bihar</small>
            </span>
          </div>

          <div className="gp-about-copy">
            <p className="gp-eyebrow" style={{ alignSelf: 'start' }}>About the Foundation</p>
            <h2>Building access, confidence and community opportunity.</h2>
            <p>
              {organization.legalName} is a Section 8 nonprofit organisation headquartered in Raniganj, Araria, Bihar. We work across education, vocational skills, digital literacy, preventive health awareness, women&rsquo;s empowerment and inclusive community welfare.
            </p>
            <div className="gp-pillar-chips">
              <span>Learning</span>
              <span>Digital Inclusion</span>
              <span>Healthcare Access</span>
              <span>Community Welfare</span>
            </div>
            <div style={{ marginTop: '6px' }}>
              <Link className="button button-blue" href="/about/" prefetch={false}>
                Read about our foundation <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <aside className="gp-leadership-card" aria-labelledby="gp-leadership-title">
            <p className="gp-eyebrow" style={{ alignSelf: 'start', margin: 0 }}>Leadership</p>
            <h3 id="gp-leadership-title">Management Team</h3>
            <div className="gp-leader-row">
              <span className="gp-leader-avatar" aria-hidden="true">MB</span>
              <div>
                <strong>Manoj Kumar Bishwas</strong>
                <small>Founder / CEO</small>
              </div>
            </div>
            <div className="gp-leader-row">
              <span className="gp-leader-avatar" aria-hidden="true">AK</span>
              <div>
                <strong>Arvind Kumar</strong>
                <small>Founder / MD</small>
              </div>
            </div>
            <Link className="gp-card-view-all" href="/team/" prefetch={false} style={{ marginTop: 'auto' }}>
              Meet the full team <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </section>

      {/* 7. Statutory Disclosures & Verification Directory */}
      <FoundationDetailsCard />

      {/* 8. Photo Gallery Preview */}
      <section className="gp-section gp-section-alt" aria-label="Community photo gallery preview">
        <div className="gp-container">
          <div className="gp-section-head">
            <div>
              <p className="gp-eyebrow">Field Moments</p>
              <h2>Community Photo Gallery</h2>
              <p className="gp-section-desc">
                Snapshots from classrooms, awareness visits, livelihood trainings and grassroots community meetings.
              </p>
            </div>
            <Link className="gp-card-view-all" href="/gallery/" prefetch={false}>
              View full gallery <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="gp-gallery-grid">
            {gallery.map((item) => (
              <figure className="gp-gallery-card home-gallery-card" key={item.image}>
                <Link href="/gallery/" prefetch={false} aria-label={`View photo in gallery: ${item.label}`}>
                  <div className="gp-gallery-media home-gallery-image-frame">
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      sizes="(max-width: 680px) 100vw, (max-width: 1120px) 50vw, 420px"
                      loading="lazy"
                    />
                  </div>
                  <figcaption>
                    <span>{item.label}</span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </figcaption>
                </Link>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Registered Office & Regional Coverage */}
      <section className="gp-section" aria-label="Foundation registered office location">
        <div className="gp-container">
          <div className="gp-section-head">
            <div>
              <p className="gp-eyebrow">Find Us</p>
              <h2>Registered Office &amp; Regional Desk</h2>
              <p className="gp-section-desc">
                Visit our registered office in Raniganj, Araria, Bihar or connect with our helpline during office hours.
              </p>
            </div>
          </div>
          <div className="gp-location-grid">
            <div className="gp-card" style={{ display: 'grid', gap: '18px', alignContent: 'start' }}>
              <div>
                <p className="gp-eyebrow">Registered Office</p>
                <h3 style={{ margin: '6px 0 8px', fontSize: '20px', color: 'var(--gp-ink)' }}>
                  Visit us in Raniganj
                </h3>
                <address style={{ fontStyle: 'normal', fontSize: '14px', lineHeight: 1.7, color: 'var(--gp-muted)' }}>
                  <MapPin size={16} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: '6px', color: 'var(--gp-green)' }} />
                  {organization.address}
                </address>
              </div>
              <div>
                <p style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 4px', fontSize: '13.5px', fontWeight: 700, color: 'var(--gp-ink)' }}>
                  <Clock size={16} aria-hidden="true" style={{ color: 'var(--gp-green)' }} /> Visiting Hours
                </p>
                <p style={{ margin: 0, fontSize: '14px', color: 'var(--gp-muted)' }}>
                  Monday – Saturday, 10:00 AM – 6:00 PM
                </p>
                <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: 'var(--gp-subtle)' }}>
                  Closed on Sundays and government holidays.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <a href={`tel:${organization.phoneHref}`} className="button button-blue" style={{ textDecoration: 'none' }}>
                  <Phone size={15} aria-hidden="true" /> {organization.phone}
                </a>
                <a href={`mailto:${organization.email}`} className="button button-outline-blue" style={{ textDecoration: 'none' }}>
                  <Mail size={15} aria-hidden="true" /> {organization.email}
                </a>
              </div>
              <Link className="gp-card-view-all" href="/contact/" prefetch={false}>
                Contact &amp; enquiry form <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <aside className="gp-location-dark" aria-label="Registered office location and regional coverage">
              <p className="eyebrow eyebrow-light" style={{ justifySelf: 'start', margin: 0 }}>Where We Work</p>
              <h3>Raniganj, Araria — serving Bihar &amp; beyond</h3>
              <p>
                Community programmes are rooted in Araria district, Bihar, with partner centres, healthcare providers and digital verification services reaching households across India.
              </p>
              <div className="gp-location-pills">
                <span>Bihar &middot; Araria HQ</span>
                <span>Pan-India Partner Network</span>
                <span>Section 8 Nonprofit</span>
              </div>
              <a
                className="button button-outline-light"
                href={`https://maps.google.com/?q=${encodeURIComponent(organization.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ justifySelf: 'start', textDecoration: 'none', background: '#FFFFFF', color: 'var(--gp-green)', borderColor: '#FFFFFF' }}
              >
                Open in Google Maps <ArrowUpRight size={15} aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
