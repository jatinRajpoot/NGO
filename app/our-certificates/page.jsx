import Link from 'next/link';
import { ArrowRight, Award, ShieldCheck } from 'lucide-react';
import PageHero from '../components/PageHero';
import CertificatesVaultClient from './CertificatesVaultClient';
import { credentials, organization } from '../data/site-data';
import { listVaultDocuments } from '../lib/documents-store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Our Certificates | GSDD Foundation',
  description:
    'Official certificates vault of Global Skills & Digital Development Foundation — legal certificates, tax status, 12A / 80G, and achievement certificates with QR verification.',
  alternates: { canonical: '/our-certificates/' },
};

export default async function CertificatesVaultPage({ searchParams }) {
  const resolved = searchParams ? await searchParams : {};
  const initialCategory =
    typeof resolved.category === 'string' ? resolved.category : 'All';

  let initialItems = null;
  try {
    initialItems = await listVaultDocuments({ group: 'certificate', publishedOnly: true });
  } catch {
    initialItems = null;
  }

  return (
    <>
      <PageHero
        eyebrow="Certificates vault"
        title="Credentials you can verify."
        description="The foundation's incorporation, tax registrations, and achievement certificates in one place. Every entry opens a printable summary sheet with a QR code linked to the verification portal."
        image="/images/rural-community.jpg"
        imageAlt="Women and children gathered in a rural community"
        actionLabel="Verify a certificate"
        actionHref="/verify"
      />
      <section className="section-pad" style={{ background: '#fff' }}>
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Official credentials</p>
              <h2>GSDD Foundation certificates.</h2>
            </div>
            <p>
              Statutory identifiers as supplied for this website — CIN {organization.cin},
              Darpan ID {organization.darpan}, Section 12A {organization.tax12a},
              Section 80G {organization.tax80g}. Confirm current validity with the
              foundation office before relying on any credential.
            </p>
          </div>

          <CertificatesVaultClient initialCategory={initialCategory} initialItems={initialItems} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 18, marginTop: 36 }}>
            <article style={{ border: '1px solid #E8E4DB', padding: 22, background: '#FAF9F6' }}>
              <Award size={22} aria-hidden="true" style={{ color: '#84641D' }} />
              <h3 style={{ margin: '10px 0 6px', fontSize: 18, color: 'var(--gsdd-navy-dark)' }}>Visitor certificates</h3>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-muted)' }}>
                Attended a GSDD Foundation event or workshop? Request your QR-verifiable
                visitor appreciation certificate from the visitor certificate portal.
              </p>
              <p style={{ margin: '12px 0 0' }}>
                <Link className="text-link" href="/visitor-certificate">
                  Visitor certificate portal <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </p>
            </article>
            <article style={{ border: '1px solid #E8E4DB', padding: 22, background: '#FAF9F6' }}>
              <ShieldCheck size={22} aria-hidden="true" style={{ color: '#15803D' }} />
              <h3 style={{ margin: '10px 0 6px', fontSize: 18, color: 'var(--gsdd-navy-dark)' }}>Verify before you trust</h3>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-muted)' }}>
                Scan the QR code on any printed summary, or enter the reference number on
                the verification portal to check it against the foundation registry.
              </p>
              <p style={{ margin: '12px 0 0' }}>
                <Link className="text-link" href="/verify">
                  Verification portal <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </p>
            </article>
          </div>

          <div className="foundation-details-card" style={{ marginTop: 28 }}>
            <div className="foundation-details-header">
              <h3>Statutory identifiers on record</h3>
            </div>
            <div className="foundation-details-grid">
              {credentials.map(([label, value]) => (
                <div className="detail-item" key={label}>
                  <span className="label">{label}</span>
                  <span className="value">{value}</span>
                </div>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--gsdd-text-muted)' }}>
              Questions about a certificate or registration? Contact {organization.email} · {organization.phone}.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
