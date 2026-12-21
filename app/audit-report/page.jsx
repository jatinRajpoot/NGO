import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PageHero from '../components/PageHero';
import AuditReportClient from './AuditReportClient';
import { organization } from '../data/site-data';
import { listVaultDocuments } from '../lib/documents-store';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Audit Reports | GSDD Foundation',
  description:
    'Annual reports, financial reports, approvals notices, and government letters published by Global Skills & Digital Development Foundation, with QR-verifiable official summaries.',
  alternates: { canonical: '/audit-report/' },
};

export default async function AuditReportPage({ searchParams }) {
  const resolved = searchParams ? await searchParams : {};
  const initialCategory =
    typeof resolved.category === 'string' ? resolved.category : 'All';

  let initialItems = null;
  try {
    initialItems = await listVaultDocuments({ group: 'audit', publishedOnly: true });
  } catch {
    initialItems = null;
  }

  return (
    <>
      <PageHero
        eyebrow="Audit reports & transparency"
        title="Our records, open for scrutiny."
        description="Published annual and financial reports, approvals notices, and government correspondence of Global Skills & Digital Development Foundation. Every summary can be printed and verified by QR code."
        actionLabel="View certificates vault"
        actionHref="/our-certificates/"
      />
      <section className="section-pad" style={{ background: '#fff' }}>
        <div className="container">
          <div className="section-heading section-heading-row">
            <div>
              <p className="eyebrow"><span /> Document vault</p>
              <h2>Audit reports &amp; official notices.</h2>
            </div>
            <p>
              Filter by category or fiscal year, then open the official summary sheet —
              issued on foundation letterhead with a QR verification code for the
              reference number shown on each card.
            </p>
          </div>

          <AuditReportClient initialCategory={initialCategory} initialItems={initialItems} />

          <div className="team-contact-note">
            <p>
              Need a certified copy of a report or filing not listed here? Contact the
              foundation office — {organization.email} · {organization.phone}.
            </p>
            <Link className="text-link" href="/transparency/">
              Transparency &amp; governance <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
