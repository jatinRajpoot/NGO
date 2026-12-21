import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  Mail,
  Phone,
  CreditCard,
  FileText,
  Heart,
  HeartPulse,
  MapPin,
  Network,
  ShieldCheck,
  UserPlus,
  Megaphone,
  UsersRound,
} from 'lucide-react';
import { coreAreas, organization } from '../data/site-data';
import PortalHomeHero from './PortalHomeHero';
import FoundationDetailsCard from './FoundationDetailsCard';

const quickActionCards = [
  {
    label: 'Generate / Download ID Card',
    href: '/id-card/',
    description: 'Download, renew or apply for your Member ID Card.',
    Icon: CreditCard,
  },
  {
    label: 'Apply Health Card',
    href: '/healthcard/',
    description: 'Apply for a GSDD Health Card for your family.',
    Icon: HeartPulse,
  },
  {
    label: 'Healthcare Network',
    href: '/healthcare-partners/',
    description: 'Find partner hospitals, clinics, labs and pharmacies.',
    Icon: Network,
  },
  {
    label: 'Donate Us',
    href: '/donate/',
    description: 'Support our work with a secure online donation.',
    Icon: Heart,
  },
];

const quickLinks = [
  ['Member application', '/membership/', UserPlus],
  ['Generate / Download ID Card', '/id-card/', CreditCard],
  ['Apply Health Card', '/healthcard/', HeartPulse],
  ['Healthcare Network', '/healthcare-partners/', Network],
  ['Support our work', '/donate/', Heart],
  ['Verify a document', '/verify/', ShieldCheck],
  ['Explore campaigns', '/campaigns/', Megaphone],
];

const spotlightCards = [
  {
    label: 'Health Card',
    href: '/healthcard/',
    description: 'Apply, download or renew your GSDD Health Card.',
    Icon: HeartPulse,
  },
  {
    label: 'Healthcare Partner Network',
    href: '/healthcare-partners/',
    description: 'Partner hospitals, clinics, labs, medical stores and doctors.',
    Icon: Network,
  },
  {
    label: 'Our Partners',
    href: '/partners/',
    description: 'NGO, school, college, hospital, farmer, CSR, Franchise, DSA and Affiliate partners.',
    Icon: UsersRound,
  },
  {
    label: 'Audit Report',
    href: '/audit-report/',
    description: 'Annual and financial reports, approvals and government letters.',
    Icon: FileText,
  },
  {
    label: 'Podcast & Radio',
    href: '/podcast/',
    description: 'Video and radio community programmes from the foundation.',
    Icon: Megaphone,
  },
];

function plainText(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function formatNewsDate(iso) {
  if (!iso) return 'Foundation update';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Foundation update';
  }
}

function newsHref(item) {
  const slug = item?.slug || item?.id;
  return slug ? `/news/${slug}/` : '/news/';
}

const gallery = [
  { image: '/media/community-learning.jpg', alt: 'Learners gathered in a classroom setting', label: 'Learning together' },
  { image: '/media/community-health.jpg', alt: 'A community health awareness visit', label: 'Health and well-being' },
  { image: '/media/skills-activity.jpg', alt: 'Community participants engaged in a skills development activity', label: 'Skills and opportunity' },
  { image: '/media/women-workshop.jpg', alt: 'Women attending a community livelihood workshop', label: 'Women and livelihoods' },
  { image: '/images/computer-lab.jpg', alt: 'Students learning computer skills in an educational lab', label: 'Digital inclusion' },
  { image: '/media/community-gathering.jpg', alt: 'Community members gathered together for a local meeting', label: 'Stronger communities' },
];

function SectionHeading({ eyebrow, title, description, href, linkLabel }) {
  return (
    <div className="home-section-heading">
      <div>
        <p className="home-eyebrow"><span aria-hidden="true" />{eyebrow}</p>
        <h2>{title}</h2>
        {description && <p className="home-section-description">{description}</p>}
      </div>
      {href && (
        <Link className="home-text-link" href={href}>
          {linkLabel || 'Explore'} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export default function PortalHome({ initialNews = [] }) {
  const newsItems = (Array.isArray(initialNews) ? initialNews : [])
    .filter((item) => item && item.title)
    .slice(0, 8);
  const scrollingNews = newsItems.length > 1 ? [...newsItems, ...newsItems] : newsItems;

  return (
    <div className="redesign-home">
      <style>{`
.redesign-home .redesign-hero-overlay{background:linear-gradient(100deg, rgba(16,18,16,0.88) 0%, rgba(16,18,16,0.66) 50%, rgba(16,18,16,0.22) 100%)}
.redesign-home .foundation-details-section .foundation-details-grid{gap:20px}
.redesign-home .foundation-details-section .detail-item{padding:20px 22px;gap:8px}
.redesign-home .foundation-details-section .detail-item .label{font-size:11.5px;color:#52525B}
.redesign-home .foundation-details-section .detail-item .value{font-size:13.5px;color:#16161A;font-weight:700}
`}</style>
      <PortalHomeHero />

      <section aria-label="Quick links" className="editorial-quick-section">
        <div className="home-container editorial-quick-wrap">
          <div className="editorial-quick-grid">
            {quickActionCards.map(({ label, href, description, Icon }) => (
              <Link
                key={href}
                href={href}
                prefetch={false}
                className="editorial-quick-card"
              >
                <span className="home-quick-badge"><Icon size={20} aria-hidden="true" /></span>
                <strong className="editorial-quick-title">{label}</strong>
                <span className="editorial-quick-desc">{description}</span>
                <span className="home-text-link editorial-quick-link">
                  Open <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-foundation-strip" aria-label="Foundation registration and identity">
        <div className="home-container home-foundation-strip-inner">
          <div>
            <ShieldCheck size={23} aria-hidden="true" />
            <span>
              <strong>Section 8 nonprofit</strong>
              <small>Registered in Bihar, India &bull; CIN: {organization.cin}</small>
            </span>
          </div>
          <div>
            <BookOpen size={23} aria-hidden="true" />
            <span>
              <strong>Knowledge. Skills. Opportunity.</strong>
              <small>People at the heart of community development</small>
            </span>
          </div>
          <Link href="/transparency/">
            Registration &amp; transparency<span className="sr-only"> disclosures</span> <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <FoundationDetailsCard />

      <section className="home-overview-section" aria-label="Foundation news, activities and membership">
        <div className="home-container home-overview-grid">
          <aside className="home-overview-sidebar" aria-label="Quick links">
            <section className="home-surface home-quick-panel" aria-labelledby="home-quick-title">
              <p className="home-eyebrow"><span aria-hidden="true" /> Quick links</p>
              <h2 id="home-quick-title">How can we help?</h2>
              <nav aria-label="Popular services and quick links">
                {quickLinks.map(([label, href, Icon]) => (
                  <Link key={href} href={href}>
                    <span className="home-quick-icon"><Icon size={19} aria-hidden="true" /></span>
                    <span>{label}</span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                ))}
              </nav>
            </section>
          </aside>

          <section className="home-surface home-activity-panel" aria-labelledby="home-activity-title">
            <div className="home-panel-heading">
              <div>
                <p className="home-eyebrow"><span aria-hidden="true" /> From the foundation</p>
                <h2 id="home-activity-title">Latest activity</h2>
              </div>
              <Link className="home-panel-arrow" href="/gallery/" aria-label="View the foundation photo gallery">
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </div>
            <p className="home-activity-intro">
              Discover the priorities shaping our work. For confirmed activities and announcements, visit our updates page.
            </p>
            <div className="home-activity-grid">
              {coreAreas.slice(1, 3).map((item) => (
                <article className="home-activity-card" key={item.slug}>
                  <Link className="home-activity-image" href={`/core-areas/#${item.slug}`} prefetch={false}>
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      sizes="(max-width: 680px) 100vw, (max-width: 900px) 50vw, (max-width: 1200px) 26vw, 340px"
                      loading="lazy"
                    />
                    <span aria-hidden="true">Our priorities</span>
                    <span className="sr-only">Read about {item.title}</span>
                  </Link>
                  <div className="home-activity-copy">
                    <p>{item.subtitle || 'Focus area'}</p>
                    <h3>{item.title}</h3>
                    <p className="home-activity-summary">{item.description}</p>
                    <Link href={`/core-areas/#${item.slug}`} prefetch={false}>
                      Explore this focus area<span className="sr-only">: {item.title}</span> <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <aside className="home-overview-sidebar home-overview-sidebar-right" aria-label="Membership and leadership">
            <section className="home-surface home-members-panel" aria-labelledby="home-members-title">
              <p className="home-eyebrow"><span aria-hidden="true" /> Get involved</p>
              <h2 id="home-members-title">Our members</h2>
              <div className="home-members-visual" aria-hidden="true">
                <UsersRound size={31} aria-hidden="true" />
                <span>Join our community</span>
              </div>
              <p>Ask the foundation about current membership options and how to get involved.</p>
              <Link className="home-pill-link" href="/membership/">
                Member application <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </section>
            <section className="home-surface home-management-panel" aria-labelledby="home-team-title">
              <p className="home-eyebrow"><span aria-hidden="true" /> Leadership</p>
              <h2 id="home-team-title">Management team</h2>
              <div className="home-leader">
                <span aria-hidden="true">MB</span>
                <p>
                  <strong>Manoj Kumar Bishwas</strong>
                  <small>Founder / CEO</small>
                </p>
              </div>
              <div className="home-leader">
                <span aria-hidden="true">AK</span>
                <p>
                  <strong>Arvind Kumar</strong>
                  <small>Founder / MD</small>
                </p>
              </div>
              <Link className="home-text-link" href="/team/">
                Meet the team<span className="sr-only"> — founding leadership</span> <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </section>
          </aside>
        </div>
      </section>

      <section className="home-about-section" aria-label="About GSDD Foundation">
        <style>{`
          @keyframes gsddNewsScroll {
            0% { transform: translateY(0); }
            100% { transform: translateY(-50%); }
          }
          .gsdd-news-scroll-track { animation: gsddNewsScroll 30s linear infinite; }
          .gsdd-news-scroll:hover .gsdd-news-scroll-track,
          .gsdd-news-scroll:focus-within .gsdd-news-scroll-track { animation-play-state: paused; }
          @media (prefers-reduced-motion: reduce) {
            .gsdd-news-scroll-track { animation: none; }
          }
        `}</style>
        <div
          className="home-container home-story-grid"
          style={{
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
            alignItems: 'stretch',
          }}
        >
          <div className="home-story-visual">
            <Image
              src="/media/community-gathering.jpg"
              alt="Community members gathered for a local discussion in Raniganj, Bihar"
              fill
              sizes="(max-width: 680px) 100vw, (max-width: 1120px) 50vw, 620px"
              loading="lazy"
            />
            <span className="home-story-badge" aria-hidden="true">
              <strong>GSDD</strong>
              <small>Raniganj, Bihar</small>
            </span>
          </div>
          <div className="home-story-copy">
            <p className="home-eyebrow"><span aria-hidden="true" /> About us</p>
            <h2>Building access, confidence and community opportunity.</h2>
            <p>
              {organization.legalName} is a Section 8 nonprofit organisation based in Raniganj, Araria, Bihar. Its stated areas of work include education, skills, digital inclusion, health awareness, women&rsquo;s empowerment and community welfare.
            </p>
            <p>
              We believe sustainable progress grows when people have access to knowledge, practical opportunities and a meaningful role in shaping their communities.
            </p>
            <div className="home-story-values">
              <span>Learning</span>
              <span>Inclusion</span>
              <span>Community</span>
            </div>
            <Link className="button button-blue" href="/about/">
              Read about our foundation <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <aside
            aria-labelledby="home-latest-news-title"
            className="gsdd-news-scroll"
            style={{
              display: 'flex',
              flexDirection: 'column',
              minHeight: '320px',
              maxHeight: '520px',
              padding: '22px',
              color: '#fff',
              background: 'linear-gradient(160deg, #0b1e3f 0%, #0f2f56 70%, #123a63 100%)',
              borderRadius: '14px',
              boxShadow: '0 14px 34px rgba(7, 29, 85, 0.22)',
              overflow: 'hidden',
            }}
          >
            <p className="home-eyebrow" style={{ color: '#a9df92' }}><span aria-hidden="true" /> Updates</p>
            <h2 id="home-latest-news-title" style={{ margin: '0 0 14px', fontSize: '21px', color: '#fff' }}>
              Latest News Updates
            </h2>
            {newsItems.length ? (
              <>
                <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                  <div className="gsdd-news-scroll-track" style={{ display: 'grid', gap: '12px' }}>
                    {scrollingNews.map((item, itemIndex) => {
                      const excerpt = plainText(item.description);
                      return (
                        <Link
                          key={`${item.id || item.title}-${itemIndex}`}
                          href={newsHref(item)}
                          prefetch={false}
                          aria-label={`Read news: ${item.title}`}
                          style={{
                            display: 'grid',
                            gap: '6px',
                            padding: '13px 14px',
                            color: '#fff',
                            background: 'rgba(255,255,255,0.08)',
                            border: '1px solid rgba(255,255,255,0.16)',
                            borderRadius: '10px',
                            textDecoration: 'none',
                          }}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              width: 'fit-content',
                              padding: '3px 9px',
                              color: '#0b1e3f',
                              background: '#a9df92',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 800,
                            }}
                          >
                            <CalendarDays size={12} aria-hidden="true" /> {formatNewsDate(item.createdAt)}
                          </span>
                          <strong style={{ fontSize: '14px', lineHeight: 1.45 }}>{item.title}</strong>
                          {excerpt && (
                            <span style={{ fontSize: '12px', lineHeight: 1.6, color: '#d6dfec' }}>
                              {excerpt.length > 150 ? `${excerpt.slice(0, 150)}…` : excerpt}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
                <p style={{ margin: '14px 0 0', fontSize: '11px', lineHeight: 1.6, color: '#b5c1d4' }}>
                  Hover over the news to pause scrolling | Click any item to read more
                </p>
              </>
            ) : (
              <div style={{ display: 'grid', gap: '10px', alignContent: 'start' }}>
                <span className="home-empty-icon"><BookOpen size={22} aria-hidden="true" /></span>
                <strong style={{ fontSize: '14px' }}>Health Card applications are open in Araria</strong>
                <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.65, color: '#d6dfec' }}>
                  Apply for your Swasthya Suraksha Health Card, explore coordinator openings, or browse upcoming community events.
                </p>
                <p style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', margin: '4px 0 0' }}>
                  <Link href="/healthcard/" prefetch={false} style={{ color: '#a9df92', fontSize: '12px', fontWeight: 700 }}>
                    Apply for a Health Card <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <Link href="/jobs/" prefetch={false} style={{ color: '#a9df92', fontSize: '12px', fontWeight: 700 }}>
                    Coordinator openings <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </p>
              </div>
            )}
            <Link
              href="/news/"
              prefetch={false}
              style={{
                display: 'inline-flex',
                minHeight: '38px',
                alignItems: 'center',
                gap: '6px',
                marginTop: '12px',
                color: '#fff',
                fontSize: '12px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              View all news <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </section>

      <section aria-label="Healthcare and Partner Network Spotlight" style={{ background: '#f6f9f6', padding: '54px 0' }}>
        <div className="home-container">
          <SectionHeading
            eyebrow="Healthcare & partners"
            title="Healthcare & Partner Network Spotlight"
            description="Health cards, partner hospitals and community partners — connected in one place."
            href="/healthcare-partners/"
            linkLabel="Explore the network"
          />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
              gap: '14px',
              alignItems: 'stretch',
            }}
          >
            {spotlightCards.map(({ label, href, description, Icon }) => (
              <Link
                key={href}
                href={href}
                prefetch={false}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  height: '100%',
                  padding: '18px',
                  color: 'inherit',
                  background: '#fff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  textDecoration: 'none',
                }}
              >
                <span className="home-quick-badge"><Icon size={20} aria-hidden="true" /></span>
                <strong style={{ fontSize: '14px', color: '#0b1e3f' }}>{label}</strong>
                <span style={{ display: 'block', fontSize: '12px', lineHeight: 1.6, color: '#526056', flex: 1 }}>{description}</span>
                <ArrowRight size={15} aria-hidden="true" style={{ color: '#2b542e', marginTop: 'auto' }} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-objectives-section" aria-label="Foundation focus areas">
        <div className="home-container">
          <SectionHeading
            eyebrow="What matters to us"
            title="Our focus areas"
            description="The foundation’s stated objectives span learning, health, digital access, livelihoods and community welfare."
            href="/core-areas/"
            linkLabel="All focus areas"
          />
          <div className="home-objectives-grid" style={{ alignItems: 'stretch' }}>
            {coreAreas.map((area) => (
              <article className="home-objective-card" key={area.slug}>
                <Link className="home-objective-image" href={`/core-areas#${area.slug}`}>
                  <Image
                    src={area.image}
                    alt={area.alt}
                    fill
                    sizes="(max-width: 390px) 100vw, (max-width: 680px) 48vw, (max-width: 1120px) 31vw, 250px"
                    loading="lazy"
                  />
                  <span aria-hidden="true">{area.number}</span>
                  <span className="sr-only">Explore {area.title}</span>
                </Link>
                <div className="home-objective-copy">
                  <h3>{area.title}</h3>
                  <p>{area.description}</p>
                  <Link href={`/core-areas#${area.slug}`} prefetch={false}>
                    Explore area<span className="sr-only">: {area.title}</span> <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-gallery-section" aria-label="Community photo gallery preview">
        <div className="home-container">
          <SectionHeading
            eyebrow="A closer look"
            title="Photo gallery"
            description="Community, learning and opportunity — the themes that guide our work."
            href="/gallery/"
            linkLabel="View all photos"
          />
          <div className="home-gallery-grid">
            {gallery.map((item) => (
              <figure className="home-gallery-card" key={item.image}>
                <Link
                  href="/gallery/"
                  prefetch={false}
                  aria-label={`View photo in gallery: ${item.label}`}
                  style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
                >
                  <div className="home-gallery-image-frame">
                    <Image
                      src={item.image}
                      alt={item.alt}
                      fill
                      sizes="(max-width: 680px) 100vw, (max-width: 1120px) 33vw, 440px"
                      loading="lazy"
                    />
                  </div>
                  <figcaption>
                    {item.label}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </figcaption>
                </Link>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="home-location-section" aria-label="Foundation registered office location">
        <div className="home-container">
          <SectionHeading
            eyebrow="Find us"
            title="Locate us"
            description="Our registered office is in Raniganj, Araria, Bihar."
          />
          <div className="home-location-grid">
            <div className="home-surface" style={{ padding: '28px', display: 'grid', gap: '20px', alignContent: 'start', height: '100%' }}>
              <div>
                <p className="home-eyebrow"><span aria-hidden="true" /> Registered office</p>
                <h3 style={{ margin: '6px 0 8px', fontSize: '20px', color: '#0b1e3f' }}>Visit us in Raniganj</h3>
                <address style={{ fontStyle: 'normal', fontSize: '14px', lineHeight: 1.7, color: '#334155' }}>
                  <MapPin size={16} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: '6px', color: '#15803d' }} />
                  {organization.address}
                </address>
              </div>
              <div>
                <p style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 6px', fontSize: '13px', fontWeight: 800, color: '#0b1e3f' }}>
                  <Clock size={16} aria-hidden="true" style={{ color: '#15803d' }} /> Visiting hours
                </p>
                <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.65, color: '#334155' }}>Monday – Saturday, 10:00 AM – 6:00 PM</p>
                <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#475569' }}>Closed on Sundays and government holidays.</p>
              </div>
              <div>
                <p style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 800, color: '#0b1e3f' }}>Helpline &amp; quick contact</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  <a href={`tel:${organization.phoneHref}`} className="button button-blue" style={{ textDecoration: 'none' }}>
                    <Phone size={15} aria-hidden="true" /> {organization.phone}
                  </a>
                  <a href={`mailto:${organization.email}`} className="button button-outline" style={{ textDecoration: 'none' }}>
                    <Mail size={15} aria-hidden="true" /> {organization.email}
                  </a>
                </div>
              </div>
              <Link className="home-text-link" href="/contact/">
                Contact us <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <aside
              className="home-location-card"
              aria-label="Registered office location and regional coverage"
              style={{ alignSelf: 'stretch', padding: '28px', display: 'grid', gap: '16px', alignContent: 'start', height: '100%', color: '#fff', background: 'linear-gradient(160deg, #0b1e3f 0%, #123a63 100%)', borderRadius: '14px' }}
            >
              <span className="home-location-icon" aria-hidden="true" style={{ marginBottom: 0 }}><MapPin size={22} aria-hidden="true" /></span>
              <div>
                <p className="home-eyebrow" style={{ color: '#a9df92' }}><span aria-hidden="true" /> Where we work</p>
                <h3 style={{ margin: '6px 0 8px', fontSize: '22px', color: '#fff' }}>Raniganj, Araria — serving Bihar &amp; beyond</h3>
                <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.7, color: '#d6dfec' }}>
                  Community programmes are rooted in Araria district, Bihar, with partner centres and digital services reaching households across India.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ display: 'inline-flex', padding: '5px 12px', borderRadius: 999, background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.35)', color: '#fff', fontSize: '12px', fontWeight: 800 }}>Bihar · Araria HQ</span>
                <span style={{ display: 'inline-flex', padding: '5px 12px', borderRadius: 999, background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.35)', color: '#fff', fontSize: '12px', fontWeight: 800 }}>Pan-India partner network</span>
              </div>
              <a
                className="home-map-link button button-donate"
                href={`https://maps.google.com/?q=${encodeURIComponent(organization.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ justifySelf: 'start', textDecoration: 'none', color: '#fff' }}
              >
                Open in Google Maps <ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
              </a>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
