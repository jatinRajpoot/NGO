import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { organization, socialLinks } from '../data/site-data';

const footerLinkGroups = [
  {
    heading: 'Important Links',
    links: [
      ['Upcoming Events', '/events/'],
      ['Events Calendar', '/events/calendar/'],
      ['Our Solution', '/our-solution/'],
      ['Audit Report', '/audit-report/'],
      ['Our Certificates', '/our-certificates/'],
      ['HR Policy', '/hr-policy/'],
      ['Feedback', '/feedback/'],
      ['All Social Media', '/contact/'],
    ],
  },
  {
    heading: 'Healthcare & Programs',
    links: [
      ['Health Card', '/healthcard/'],
      ['Healthcare Partner Network', '/healthcare-partners/'],
      ['Projects', '/projects/'],
      ['Podcast & Radio', '/podcast/'],
      ['Video Gallery', '/video-gallery/'],
      ['Career Guidance', '/career-guidance/'],
    ],
  },
];

const footerSideGroups = [
  {
    heading: 'Partners & Careers',
    links: [
      ['Our Partners', '/partners/'],
      ['Jobs & Coordinators', '/jobs/'],
      ['Join Us / Internships', '/internships/'],
      ['Member Apply', '/member/register/'],
      ['ID Card Hub', '/id-card/'],
    ],
  },
  {
    heading: 'Legal & Logins',
    links: [
      ['Privacy Policy', '/privacy-policy/'],
      ['Terms & Conditions', '/terms/'],
      ['Refund Policy', '/refund-policy/'],
      ['Coordinator Login', '/coordinator/login/'],
      ['Manager Login', '/manager/login/'],
      ['Partner Login', '/partner/login/'],
      ['Admin Login', '/admin/login/'],
    ],
  },
];

function FooterLinkGroup({ heading, links }) {
  return (
    <div className="redesign-footer-links">
      <h2>{heading}</h2>
      <div>
        {links.map(([label, href]) => (
          <Link href={href} prefetch={false} key={`${label}-${href}`}>
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function SiteFooter() {
  return <footer className="site-footer redesigned-site-footer">
    <div className="redesign-footer-contact">
      <div className="home-container redesign-footer-contact-grid">
        <div><MapPin size={20} aria-hidden="true" /><span><strong>Office address</strong><small>{organization.address}</small></span></div>
        <div><Phone size={20} aria-hidden="true" /><span><strong>Contact with us</strong><a href={`tel:${organization.phoneHref}`}>{organization.phone}</a></span></div>
        <div><Mail size={20} aria-hidden="true" /><span><strong>Email</strong><a href={`mailto:${organization.email}`}>{organization.email}</a></span></div>
      </div>
    </div>

    <div className="home-container redesign-footer-main" style={{ paddingTop: '32px', paddingBottom: '28px' }}>
      <div className="redesign-footer-about">
        <Link href="/" prefetch={false} className="footer-brand">
          <Image src="/logo.png" alt="" width={52} height={52} />
          <span><strong>GSDD FOUNDATION</strong><small>{organization.legalName}</small></span>
        </Link>
        <p>{organization.tagline}</p>
        <p className="redesign-footer-location">A Section 8 organisation based in Raniganj, Araria, Bihar.</p>
        <div className="redesign-footer-follow" style={{ marginTop: '20px' }}>
          <h2>Follow us</h2>
          <p>Connect with GSDD Foundation through our social channels.</p>
          <nav className="footer-socials" aria-label="Social channels">
            {socialLinks.map((social) => <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer">{social.label}<ArrowUpRight size={12} aria-hidden="true" /></a>)}
          </nav>
          <Link className="redesign-footer-join" href="/get-involved/" prefetch={false}>Get involved <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
      </div>
      <div style={{ display: 'grid', gap: '20px', alignContent: 'start' }}>
        {footerLinkGroups.map((group) => (
          <FooterLinkGroup key={group.heading} heading={group.heading} links={group.links} />
        ))}
      </div>
      <div style={{ display: 'grid', gap: '20px', alignContent: 'start' }}>
        {footerSideGroups.map((group) => (
          <FooterLinkGroup key={group.heading} heading={group.heading} links={group.links} />
        ))}
      </div>
    </div>

    <div className="redesign-footer-bottom">
      <div className="home-container redesign-footer-bottom-inner">
        <span>© {new Date().getFullYear()} {organization.legalName}</span>
        <span>CIN {organization.cin} · NGO Darpan ID {organization.darpan}</span>
        <nav aria-label="Legal policies">
          <Link href="/terms/" prefetch={false}>Terms</Link>
          <Link href="/privacy-policy/" prefetch={false}>Privacy</Link>
          <Link href="/refund-policy/" prefetch={false}>Refund policy</Link>
        </nav>
      </div>
    </div>
  </footer>;
}
