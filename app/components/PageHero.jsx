import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';

// Round 4A: no more recycled "Editorial Highlights" glass card. Each page
// gets a short horizontal proof strip directly under the description,
// matched from BOTH the eyebrow and the title so no two pages repeat the
// same proof. An explicit `highlights` prop still overrides the mapping.
// Round 6A: when no `image` is passed, the hero splits on desktop and the
// right column renders a bespoke 3-metric stat stack (large tabular value
// + short uppercase label) derived by the same eyebrow/title matching, so
// no page is left with an empty gradient band. An explicit `stats` prop
// (array of { value, label }) overrides the derived stack.
function deriveProof(eyebrow, title, highlights) {
  if (Array.isArray(highlights) && highlights.length) {
    return highlights.filter(Boolean).slice(0, 3).map(String);
  }
  const haystack = `${eyebrow || ''} ${title || ''}`.toLowerCase();
  // Healthcare network first: its eyebrow shares "Swasthya Suraksha" with the
  // Health Card page, and "Partner care" with the generic partners page.
  if (
    haystack.includes('healthcare partner') ||
    haystack.includes('swasthya suraksha network') ||
    (haystack.includes('partner') && haystack.includes('care'))
  ) {
    return ['Verified Partner Network', '6 Care Categories', 'Direct Appointment Booking'];
  }
  if (
    haystack.includes('health card') ||
    haystack.includes('healthcard') ||
    haystack.includes('swasthya suraksha') ||
    haystack.includes('protected everywhere')
  ) {
    return ['Single ₹201 · Family ₹499', '6-Month Validity', 'Instant QR Verification'];
  }
  if (haystack.includes('partner')) {
    return ['10 Partner Categories', 'Franchise, DSA & Affiliate', 'Dedicated Partner Portal'];
  }
  // Career Guidance must win over the generic Jobs match below.
  if (haystack.includes('career guidance') || haystack.includes('career-guidance')) {
    return ['Training & Skill Tracks', 'Certified Courses', 'Youth & Women Livelihoods'];
  }
  if (
    haystack.includes('job') ||
    haystack.includes('recruit') ||
    haystack.includes('coordinator') ||
    haystack.includes('career')
  ) {
    return ['5 Coordinator Tiers', 'State to Panchayat', 'Live Regional Openings'];
  }
  if (haystack.includes('project')) {
    return ['4 Active Programmes', 'Bihar & Pan-India', 'Verified Community Outcomes'];
  }
  if (haystack.includes('audit')) {
    return ['12A & 80G Compliant', 'FY 2023–25 Reports', 'Public Financial Ledger'];
  }
  if (haystack.includes('certificate')) {
    return ['Section 8 Registered', 'NITI Aayog Darpan', 'QR-Verified Credentials'];
  }
  // ID / Donor cards before the generic Donate match: the donor-card eyebrow
  // is "Donate › Donor card" and must not fall through to donation proof.
  if (
    haystack.includes('id card') ||
    haystack.includes('id-card') ||
    haystack.includes('donor card') ||
    haystack.includes('donor-card') ||
    haystack.includes('member id')
  ) {
    return ['Instant Online Lookup', 'QR-Authenticated', 'Print-Ready Format'];
  }
  if (
    haystack.includes('member registration') ||
    haystack.includes('becoming a member') ||
    haystack.includes('join the foundation')
  ) {
    return ['Instant Digital ID Card', 'Official Appointment Letter', 'Pan-India Membership'];
  }
  if (
    haystack.includes('donat') ||
    haystack.includes('support our mission') ||
    haystack.includes('contribution can help')
  ) {
    return ['80G Tax Exemption', 'UPI, Cards & NetBanking', 'Instant Official Receipt'];
  }
  if (haystack.includes('feedback')) {
    return ['Community Verified', 'Direct Foundation Reply', 'Public Accountability'];
  }
  if (haystack.includes('video')) {
    return ['Field Impact Stories', 'Community Documentaries', 'HD Showcase'];
  }
  return ['Section 8 Registered NGO', '12A & 80G Certified', 'Pan-India Community Impact'];
}

function normalizeStats(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter(Boolean)
    .slice(0, 3)
    .map((item) => {
      if (item && typeof item === 'object') {
        return {
          value: String(item.value || item.title || '').trim(),
          label: String(item.label || item.detail || '').trim(),
        };
      }
      const text = String(item).trim();
      const separator = text.indexOf('·');
      if (separator > -1) {
        return { value: text.slice(0, separator).trim(), label: text.slice(separator + 1).trim() };
      }
      return { value: text, label: '' };
    })
    .filter((stat) => stat.value);
}

function deriveStats(eyebrow, title, stats, highlights) {
  const explicit = normalizeStats(stats);
  if (explicit.length) return explicit;
  const fromHighlights = normalizeStats(highlights);
  if (fromHighlights.length) return fromHighlights;

  const haystack = `${eyebrow || ''} ${title || ''}`.toLowerCase();
  // Same precedence as deriveProof: healthcare network before Health Card
  // before the generic partners page; Career Guidance before generic Jobs.
  if (
    haystack.includes('healthcare partner') ||
    haystack.includes('swasthya suraksha network') ||
    (haystack.includes('partner') && haystack.includes('care'))
  ) {
    return [
      { value: 'Pan-India', label: 'Care Network' },
      { value: '6', label: 'Care Specialties' },
      { value: '10–30%', label: 'Card Savings' },
    ];
  }
  if (
    haystack.includes('health card') ||
    haystack.includes('healthcard') ||
    haystack.includes('swasthya suraksha') ||
    haystack.includes('protected everywhere')
  ) {
    return [
      { value: '₹201', label: 'Single' },
      { value: '₹499', label: 'Family' },
      { value: '6 Mo', label: 'Card Validity' },
    ];
  }
  if (haystack.includes('partner')) {
    return [
      { value: '10', label: 'Partner Categories' },
      { value: '36', label: 'States & UTs' },
      { value: 'Franchise & DSA', label: 'Active Portal' },
    ];
  }
  if (haystack.includes('career guidance') || haystack.includes('career-guidance')) {
    return [
      { value: '6', label: 'Skill Tracks' },
      { value: 'Free & Paid', label: 'Courses' },
      { value: 'Verified', label: 'Certificates' },
    ];
  }
  if (
    haystack.includes('job') ||
    haystack.includes('recruit') ||
    haystack.includes('coordinator') ||
    haystack.includes('career')
  ) {
    return [
      { value: '5', label: 'Coordinator Tiers' },
      { value: 'State → Panchayat', label: 'Reach' },
      { value: 'Live', label: 'Openings' },
    ];
  }
  if (haystack.includes('project')) {
    return [
      { value: '4', label: 'Active Programmes' },
      { value: 'Bihar', label: 'Rooted in Araria' },
      { value: 'Live', label: 'Tracked Budgets' },
    ];
  }
  if (haystack.includes('audit')) {
    return [
      { value: '12A & 80G', label: 'Tax Exempt' },
      { value: '4', label: 'Public Filings' },
      { value: 'FY 2023–25', label: 'Audited' },
    ];
  }
  if (haystack.includes('certificate')) {
    return [
      { value: 'Section 8', label: 'Registered' },
      { value: 'NITI Aayog', label: 'Darpan' },
      { value: 'QR', label: 'Verified' },
    ];
  }
  if (
    haystack.includes('id card') ||
    haystack.includes('id-card') ||
    haystack.includes('donor card') ||
    haystack.includes('donor-card') ||
    haystack.includes('member id')
  ) {
    return [
      { value: 'Instant', label: 'Online Lookup' },
      { value: 'QR', label: 'Authenticated' },
      { value: 'Print', label: 'Ready' },
    ];
  }
  if (
    haystack.includes('member registration') ||
    haystack.includes('becoming a member') ||
    haystack.includes('join the foundation')
  ) {
    return [
      { value: 'Digital', label: 'ID Card' },
      { value: 'Official', label: 'Appointment' },
      { value: 'Pan-India', label: 'Network' },
    ];
  }
  if (
    haystack.includes('donat') ||
    haystack.includes('support our mission') ||
    haystack.includes('contribution can help')
  ) {
    return [
      { value: '80G', label: 'Tax Exemption' },
      { value: 'Instant', label: 'Official Receipt' },
      { value: 'Secure', label: 'UPI · Cards · NetBanking' },
    ];
  }
  if (haystack.includes('feedback')) {
    return [
      { value: 'Open', label: 'Community Reviews' },
      { value: 'Direct', label: 'Foundation Reply' },
      { value: 'Public', label: 'Accountability' },
    ];
  }
  if (haystack.includes('video')) {
    return [
      { value: 'HD', label: 'Showcase' },
      { value: 'Field', label: 'Impact Stories' },
      { value: 'Community', label: 'Documentaries' },
    ];
  }
  return [
    { value: 'Section 8', label: 'NGO' },
    { value: '12A & 80G', label: 'Certified' },
    { value: 'Pan-India', label: 'Reach' },
  ];
}

export default function PageHero({ eyebrow, title, description, image, imageAlt, actionLabel, actionHref = '/get-involved', tone = 'default', highlights, stats }) {
  const heroProof = deriveProof(eyebrow, title, highlights);
  const heroStats = deriveStats(eyebrow, title, stats, highlights);
  return (
    <section className={`page-hero page-hero-${tone}`}>
      <div className={`container page-hero-inner${image ? ' page-hero-inner--media' : ' page-hero-inner--wide'}`}>
        <div className="page-hero-copy">
          <p className="eyebrow page-hero-eyebrow"><span></span>{eyebrow}</p>
          <h1>{title}</h1>
          <p className="page-hero-description">{description}</p>
          <ul className="page-hero-proof" aria-label="Page highlights">
            {heroProof.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {actionLabel && <Link className="button button-blue" href={actionHref}>{actionLabel}<ArrowRight size={17} aria-hidden="true" /></Link>}
        </div>
        {image ? (
          <div className="page-hero-media"><Image src={image} alt={imageAlt || ''} fill priority sizes="(max-width: 800px) 100vw, 44vw" /></div>
        ) : heroStats.length ? (
          <aside className="page-hero-stats" aria-label="Key facts">
            <ul>
              {heroStats.map((stat) => (
                <li key={`${stat.value}-${stat.label}`}>
                  <strong>{stat.value}</strong>
                  {stat.label ? <span>{stat.label}</span> : null}
                </li>
              ))}
            </ul>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
