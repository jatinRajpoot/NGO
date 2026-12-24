import Link from 'next/link';
import { ArrowRight, BadgeCheck, Briefcase, ClipboardCheck, HeartHandshake, HeartPulse, MessageCircle, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import PageHero from '../components/PageHero';
import DonationChooser from '../components/DonationChooser';
import { organization } from '../data/site-data';

export const metadata = {
  title: 'Donate & Support | GSDD Foundation',
  description: 'Donate securely to GSDD Foundation via UPI, card or net banking, or direct bank transfer. Eligible donors receive 80G receipts, a Donor Card, full Donation History and monthly Auto Pay support.',
  alternates: { canonical: '/donate/' },
};

const steps = [
  ['01', 'Choose an amount & purpose', 'Pick a suggested contribution — ₹251, ₹501, ₹1,100, ₹2,100, ₹5,100 — or enter any custom amount, select a purpose, and add your PAN for 80G benefits.'],
  ['02', 'Pay online or by direct transfer', 'Pay securely in the donation widget above (UPI · Cards · NetBanking via Razorpay, PhonePe, PayU), or scan the official UPI QR / use bank transfer and submit your UTR reference for verification.'],
  ['03', 'Get your 80G receipt', 'Once your payment is verified against bank settlement, your official 80G receipt is issued — track it anytime in Donation History and download your Donor Card.'],
];

const allocationAreas = [
  { Icon: MonitorSmartphone, title: 'Digital Literacy & Cyber Skills', outcome: 'Practical computer, smartphone and online-safety training for youth and first-time digital users.' },
  { Icon: HeartPulse, title: 'Swasthya Suraksha Health Access', outcome: 'Discounted care at partner hospitals, clinics, labs and pharmacies with the GSDD Health Card.' },
  { Icon: Briefcase, title: "Women's Livelihoods & Training", outcome: 'Skills training and livelihood support that helps women earn independently and support their families.' },
];

const donorQuickLinks = [
  ['Demo Payment Gateway', '/demo-payment/', 'Interactive UPI, Card, NetBanking & Wallet checkout simulator'],
  ['Donor Privilege Card', '/donor-card/', 'Preview & download your donor identity card'],
  ['Donation History & Receipts', '/donation-history/', 'Every verified donation and 80G receipt in one place'],
  ['Auto Pay Monthly Donation', '/autopay-donate/', 'Set up a reliable monthly contribution'],
];

export default function DonatePage() {
  return <>
    <PageHero eyebrow="Support our mission" title="A contribution can help open a door to opportunity." description="Support community learning, digital inclusion, health awareness, and livelihood opportunities. Donate securely online or by UPI / bank transfer — eligible donors receive 80G receipts after verification." image="/hero-bg.jpg" imageAlt="Children learning together in a village" />
    <section className="donate-trust-band" aria-label="Registration and helpline summary"><div className="container"><span><ShieldCheck size={16} aria-hidden="true" /> 80G identifier supplied: {organization.tax80g}</span><span><BadgeCheck size={16} aria-hidden="true" /> PAN: {organization.pan}</span><span><MessageCircle size={16} aria-hidden="true" /> Official assistance: {organization.phone}</span></div></section>
    <section className="section-pad donate-checkout-section">
      <div className="container">
        <div className="donate-layout">
        <div className="donate-assurance">
          <p className="eyebrow"><span /> Give with clarity</p>
          <h2>Verified receipts, direct community impact.</h2>
          <p>Every contribution is verified against bank settlement before an official 80G receipt is issued — so your donation, receipt and Donor Card always match.</p>
          <div className="donate-assurance-list">
            <div><HeartHandshake size={20} aria-hidden="true" /><span><strong>Community-focused</strong><small>Support learning, livelihoods, health awareness, or local initiatives.</small></span></div>
            <div><ClipboardCheck size={20} aria-hidden="true" /><span><strong>80G tax documentation included</strong><small>Add your PAN at checkout and your official 80G receipt is issued once settlement is verified.</small></span></div>
            <div><ShieldCheck size={20} aria-hidden="true" /><span><strong>Secure, verified payments</strong><small>Pay via UPI, card or net banking, or transfer directly and submit your UTR reference.</small></span></div>
          </div>
          <div className="donate-contact-card"><span>Donor support</span><a href={`tel:${organization.phoneHref}`}>{organization.phone}</a><a href={`mailto:${organization.email}`}>{organization.email}</a></div>
          <div aria-label="Where your support goes" style={{ marginTop: '18px', background: '#fff', border: '1px solid #E2E6E1', borderRadius: '14px', padding: '20px', boxShadow: '0 6px 20px rgba(16,36,26,0.05)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '17px', lineHeight: 1.35, color: '#16211B' }}>Where Your Support Goes</h3>
            <p style={{ margin: '0 0 6px', fontSize: '13px', lineHeight: 1.5, color: '#5A6960' }}>Your verified contribution funds community programs with a direct, measurable outcome:</p>
            {allocationAreas.map(({ Icon, title, outcome }, index) => (
              <div key={title} style={{ display: 'flex', gap: '12px', padding: index === allocationAreas.length - 1 ? '10px 0 0' : '10px 0', borderBottom: index === allocationAreas.length - 1 ? '0' : '1px solid #ECEFEB' }}>
                <span aria-hidden="true" style={{ width: '40px', height: '40px', flexShrink: 0, borderRadius: '10px', display: 'grid', placeItems: 'center', background: '#EBF5EF', color: '#135139' }}><Icon size={19} /></span>
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: '13.5px', lineHeight: 1.35, color: '#0f172a' }}>{title}</strong>
                  <span style={{ display: 'block', marginTop: '3px', fontSize: '13px', lineHeight: 1.5, color: '#475569' }}>{outcome}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <DonationChooser />
        </div>
        </div>
        <div style={{ marginTop: '24px', background: '#fff', border: '1px solid #E2E6E1', borderRadius: '14px', padding: '20px', boxShadow: '0 6px 20px rgba(16,36,26,0.05)' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '18px', color: '#16211B' }}>More ways to give</h3>
          <nav aria-label="More ways to give" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px' }}>
            {donorQuickLinks.map(([label, href, hint]) => (
              <Link key={href} href={href} prefetch={false} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '14px 16px', border: '1px solid #E2E6E1', borderRadius: '10px', background: '#FAFBFA', textDecoration: 'none' }}>
                <span><strong style={{ display: 'block', fontSize: '14px', color: '#16211B' }}>{label}</strong><small style={{ fontSize: '12px', color: '#5A6960' }}>{hint}</small></span>
                <ArrowRight size={16} aria-hidden="true" style={{ flex: '0 0 auto', color: '#135139' }} />
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
    <section className="section-pad donation-steps-section">
      <div className="container"><div className="section-heading section-heading-centered"><p className="eyebrow"><span /> How to contribute</p><h2>Three clear steps.</h2><p>One honest flow — online checkout or direct UPI / bank transfer, verified before your 80G receipt is issued.</p></div><div className="donation-steps-grid">{steps.map(([number, title, text]) => <article key={number}><span>{number}</span><h3>{title}</h3><p>{text}</p></article>)}</div><p className="payment-status-note">Add your PAN when you submit a transfer reference so your 80G receipt can be prepared as soon as verification completes.</p><div className="section-action"><Link className="text-link" href="/transparency">Review the statutory directory <ArrowRight size={16} aria-hidden="true" /></Link></div></div>
    </section>
  </>;
}
