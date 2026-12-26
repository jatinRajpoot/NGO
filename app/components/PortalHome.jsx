import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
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
import EditorialPillarIndex from './EditorialPillarIndex';
import EditorialGiveBand from './EditorialGiveBand';
import HomePortalBoard from './HomePortalBoard';
import FoundationDetailsCard from './FoundationDetailsCard';

const storyCards = [
  {
    num: '1',
    title: 'Preventive Health Access',
    description:
      'Enrol families in the Swasthya Suraksha Health Card and access empanelled hospitals, labs, and diagnostic clinics.',
    image: '/images/health-check.jpg',
    alt: 'A doctor checking an older patient’s blood pressure during a health check',
    badgeTitle: 'Swasthya Card active',
    badgeMeta: '₹201 single · ₹499 family · QR verified',
    lightOverlay: false,
    href: '/healthcard/',
  },
  {
    num: '2',
    title: 'Digital Literacy & Youth',
    description:
      'Hands-on computer labs, e-governance guidance, and career skill training bridging the rural digital divide.',
    image: '/images/computer-lab.jpg',
    alt: 'Students learning digital skills at computers in a village classroom lab',
    badgeTitle: 'Raniganj Digital Lab',
    badgeMeta: 'Youth computer literacy & cyber safety',
    lightOverlay: true,
    href: '/core-areas/#digital-empowerment',
  },
  {
    num: '3',
    title: 'Women’s Livelihoods',
    description:
      'Vocational workshops, financial literacy, and community self-help networks enabling long-term dignity and independence.',
    image: '/media/women-workshop.jpg',
    alt: 'Women participating in a community livelihood workshop',
    badgeTitle: 'Livelihood Batch Q2',
    badgeMeta: 'Self-help mentoring · Araria district',
    lightOverlay: false,
    href: '/core-areas/#women-empowerment',
  },
  {
    num: '4',
    title: 'Transparent Governance',
    description:
      'Every donation receipt, member ID, and statutory filing is publicly verifiable online in seconds.',
    image: '/images/rural-community.jpg',
    alt: 'Community members gathered in a rural village in Bihar',
    badgeTitle: '100% Open Audits',
    badgeMeta: '12A · 80G · Instant QR certificate check',
    lightOverlay: true,
    href: '/transparency/',
  },
];

const spotlightCards = [
  {
    num: '01',
    label: 'Swasthya Suraksha Health Card',
    href: '/healthcard/',
    description: 'Apply, download or renew your family Health Card with instant QR verification.',
    Icon: HeartPulse,
  },
  {
    num: '02',
    label: 'Healthcare Partner Network',
    href: '/healthcare-partners/',
    description: 'Browse empanelled partner hospitals, clinics, diagnostic labs, pharmacies and doctors.',
    Icon: Network,
  },
  {
    num: '03',
    label: 'Our Partners & Franchise',
    href: '/partners/',
    description: 'Collaborate across 10 partner categories including NGOs, schools, hospitals, CSR and DSA.',
    Icon: UsersRound,
  },
  {
    num: '04',
    label: 'Audit Reports & Filings',
    href: '/audit-report/',
    description: 'Review annual statutory filings, financial disclosures, approvals and official letters.',
    Icon: FileText,
  },
  {
    num: '05',
    label: 'Podcast & Community Radio',
    href: '/podcast/',
    description: 'Listen to awareness episodes, field voices and educational programmes from the foundation.',
    Icon: Megaphone,
  },
];

const gallery = [
  { fig: '01', image: '/media/community-learning.jpg', alt: 'Learners gathered in a classroom setting', label: 'Learning together' },
  { fig: '02', image: '/media/community-health.jpg', alt: 'A community health awareness visit', label: 'Health and well-being' },
  { fig: '03', image: '/media/skills-activity.jpg', alt: 'Community participants engaged in a skills development activity', label: 'Skills and opportunity' },
  { fig: '04', image: '/media/women-workshop.jpg', alt: 'Women attending a community livelihood workshop', label: 'Women and livelihoods' },
  { fig: '05', image: '/images/computer-lab.jpg', alt: 'Students learning computer skills in an educational lab', label: 'Digital inclusion' },
  { fig: '06', image: '/media/community-gathering.jpg', alt: 'Community members gathered together for a local meeting', label: 'Stronger communities' },
];

export default function PortalHome({ initialNews = [], initialEvents = [] }) {
  return (
    <div className="gp-home em-home fr-home">
      {/* 1. Cinematic Full-Bleed Frontify Hero */}
      <PortalHomeHero />

      {/* 2. Superpower-Style 4-Card Household Impact Row */}
      <section className="fr-section fr-story-section" aria-label="How GSDD serves every household">
        <div className="gp-container">
          <div className="fr-center-head">
            <h2>How GSDD serves every household</h2>
            <p>
              Direct grassroots programmes across health, digital inclusion, women&rsquo;s livelihoods, and open civic trust.
            </p>
          </div>

          <div className="fr-story-grid">
            {storyCards.map((card) => (
              <Link key={card.num} href={card.href} prefetch={false} className="fr-story-card">
                <div className="fr-story-media">
                  <Image
                    src={card.image}
                    alt={card.alt}
                    fill
                    sizes="(max-width: 680px) 100vw, (max-width: 1080px) 50vw, 25vw"
                    loading="lazy"
                  />
                  <span className="fr-story-num" aria-hidden="true">{card.num}</span>
                  <div className={`fr-glass-badge${card.lightOverlay ? ' fr-glass-badge--light' : ''}`}>
                    <div className="fr-glass-copy">
                      <strong>{card.badgeTitle}</strong>
                      <span>{card.badgeMeta}</span>
                    </div>
                    <span className="fr-glass-check" aria-hidden="true">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  </div>
                </div>
                <h3>{card.title}</h3>
                <p>{card.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Institutional Portal Hub: Official Notice Board + Direct Citizen Services + GSDD Calendar */}
      <HomePortalBoard initialNews={initialNews} initialEvents={initialEvents} />

      {/* 4. Interactive Focus Pillars Preview */}
      <EditorialPillarIndex areas={coreAreas} />

      {/* 5. Healthcare, Partners & Transparency Hub */}
      <section className="fr-section fr-section-soft" aria-label="Healthcare and partner ecosystem">
        <div className="gp-container">
          <div className="em-section-head">
            <div>
              <p className="em-mono-kicker">PUBLIC SERVICES &amp; NETWORK</p>
              <h2>Healthcare, Partners &amp; Transparency Hub</h2>
              <p className="em-section-desc">
                Direct digital access to Swasthya Suraksha Health Cards, empanelled care providers, statutory reports and community broadcasts.
              </p>
            </div>
            <Link className="em-link-arrow" href="/healthcare-partners/" prefetch={false}>
              Explore partner network <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="gp-services-grid em-services-grid">
            {spotlightCards.map(({ num, label, href, description, Icon }) => (
              <Link key={href} href={href} prefetch={false} className="gp-service-card em-service-cell">
                <div className="em-service-top">
                  <span className="em-mono em-service-num">{num}</span>
                  <span className="gp-service-icon" aria-hidden="true">
                    <Icon size={17} strokeWidth={1.8} />
                  </span>
                </div>
                <strong>{label}</strong>
                <span className="gp-service-desc">{description}</span>
                <span className="gp-service-more">
                  Open portal <ArrowUpRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. About GSDD Foundation & Founding Leadership */}
      <section className="fr-section" aria-label="About GSDD Foundation and leadership">
        <div className="gp-container gp-about-grid em-about-grid">
          <div className="gp-about-photo em-about-photo">
            <Image
              src="/media/community-gathering.jpg"
              alt="Community members gathered for a local discussion in Raniganj, Bihar"
              fill
              sizes="(max-width: 980px) 100vw, 440px"
              loading="lazy"
            />
            <span className="em-photo-cap em-mono">
              RANIGANJ HQ &middot; ARARIA, BIHAR
            </span>
          </div>

          <div className="gp-about-copy em-about-copy">
            <p className="em-mono-kicker">ABOUT THE FOUNDATION</p>
            <h2>Building access, confidence and community opportunity.</h2>
            <p>
              {organization.legalName} is a Section 8 nonprofit organisation headquartered in Raniganj, Araria, Bihar. We work across education, vocational skills, digital literacy, preventive health awareness, women&rsquo;s empowerment and inclusive community welfare.
            </p>
            <div className="gp-pillar-chips em-pillar-chips">
              <span>Learning</span>
              <span>Digital Inclusion</span>
              <span>Healthcare Access</span>
              <span>Community Welfare</span>
            </div>
            <div className="em-about-cta-wrap">
              <Link className="em-btn-forest" href="/about/" prefetch={false}>
                Read about our foundation <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <aside className="gp-leadership-card em-leadership-card" aria-labelledby="gp-leadership-title">
            <p className="em-mono-kicker">GOVERNANCE &amp; LEADERSHIP</p>
            <h3 id="gp-leadership-title">Management Team</h3>
            <div className="em-leader-list">
              <div className="gp-leader-row">
                <span className="gp-leader-avatar" aria-hidden="true">MB</span>
                <div>
                  <strong>Manoj Kumar Bishwas</strong>
                  <small className="em-mono">FOUNDER / CEO</small>
                </div>
              </div>
              <div className="gp-leader-row">
                <span className="gp-leader-avatar" aria-hidden="true">AK</span>
                <div>
                  <strong>Arvind Kumar</strong>
                  <small className="em-mono">FOUNDER / MD</small>
                </div>
              </div>
            </div>
            <Link className="em-link-arrow" href="/team/" prefetch={false} style={{ marginTop: 'auto' }}>
              Meet the full team <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </section>

      {/* 7. Statutory Disclosures & Verification Directory */}
      <FoundationDetailsCard />

      {/* 8. Photo Gallery Preview */}
      <section className="fr-section fr-section-soft" aria-label="Community photo gallery preview">
        <div className="gp-container">
          <div className="em-section-head">
            <div>
              <p className="em-mono-kicker">FIELD ARCHIVE &middot; DOCUMENTARY MOMENTS</p>
              <h2>Community Photo Gallery</h2>
              <p className="em-section-desc">
                Snapshots from classrooms, awareness visits, livelihood trainings and grassroots community meetings.
              </p>
            </div>
            <Link className="em-link-arrow" href="/gallery/" prefetch={false}>
              View full gallery <ArrowUpRight size={15} aria-hidden="true" />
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
                    <span className="em-gallery-cap-text">
                      <small className="em-mono">FIG {item.fig}</small>
                      <strong>{item.label}</strong>
                    </span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </figcaption>
                </Link>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Obsidian Donation & Statutory Strip */}
      <EditorialGiveBand />

      {/* 10. Registered Office & Regional Coverage */}
      <section className="fr-section" aria-label="Foundation registered office location">
        <div className="gp-container">
          <div className="em-section-head">
            <div>
              <p className="em-mono-kicker">FIND US &middot; ARARIA HEADQUARTERS</p>
              <h2>Registered Office &amp; Regional Desk</h2>
              <p className="em-section-desc">
                Visit our registered office in Raniganj, Araria, Bihar or connect with our helpline during office hours.
              </p>
            </div>
          </div>
          <div className="gp-location-grid">
            <div className="gp-card em-office-card">
              <div>
                <p className="em-mono-kicker">REGISTERED OFFICE</p>
                <h3 className="em-office-title">Visit us in Raniganj</h3>
                <address className="em-office-address">
                  <MapPin size={15} aria-hidden="true" />
                  <span>{organization.address}</span>
                </address>
              </div>
              <div className="em-office-hours">
                <p className="em-office-hours-label">
                  <Clock size={15} aria-hidden="true" /> Visiting Hours
                </p>
                <p className="em-office-hours-time">Monday – Saturday, 10:00 AM – 6:00 PM</p>
                <p className="em-office-hours-note">Closed on Sundays and government holidays.</p>
              </div>
              <div className="em-office-actions">
                <a href={`tel:${organization.phoneHref}`} className="em-btn-forest">
                  <Phone size={14} aria-hidden="true" /> {organization.phone}
                </a>
                <a href={`mailto:${organization.email}`} className="em-btn-line">
                  <Mail size={14} aria-hidden="true" /> {organization.email}
                </a>
              </div>
              <Link className="em-link-arrow" href="/contact/" prefetch={false}>
                Contact &amp; enquiry form <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <aside className="gp-location-dark em-location-obsidian" aria-label="Registered office location and regional coverage">
              <p className="em-obsidian-kicker em-mono">WHERE WE WORK</p>
              <h3>Raniganj, Araria — serving Bihar &amp; beyond</h3>
              <p>
                Community programmes are rooted in Araria district, Bihar, with partner centres, healthcare providers and digital verification services reaching households across India.
              </p>
              <div className="gp-location-pills">
                <span>Bihar &middot; Araria HQ</span>
                <span>Pan-India Partner Network</span>
                <span>Section 8 Nonprofit</span>
              </div>
              <div className="fr-helpline-inline">
                <a href={`tel:${organization.phoneHref}`}>
                  <Phone size={13} aria-hidden="true" /> {organization.phone}
                </a>
                <Link href="/transparency/" prefetch={false}>
                  <ShieldCheck size={13} aria-hidden="true" /> CIN {organization.cin}
                </Link>
              </div>
              <a
                className="em-obsidian-map-btn"
                href={`https://maps.google.com/?q=${encodeURIComponent(organization.address)}`}
                target="_blank"
                rel="noopener noreferrer"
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
