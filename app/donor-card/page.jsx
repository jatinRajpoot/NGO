import PageHero from '../components/PageHero';
import DonorCardClient from './DonorCardClient';

export const metadata = {
  title: 'Donor Card — Donor Privilege Card | GSDD Foundation',
  description: 'View and print your GSDD Foundation Donor Privilege Card with your donor tier, cumulative verified contributions, and latest receipt reference. Verification is required.',
  alternates: { canonical: '/donor-card/' },
};

export default function DonorCardPage() {
  return (
    <>
      <PageHero
        eyebrow="Donate › Donor card"
        title="Your generosity, on one card."
        description="Look up your branded GSDD Donor Privilege Card by registered email or mobile — with your support tier, cumulative contributions, and QR verification for receipts."
        actionLabel="Donate now"
        actionHref="/donate/"
      />
      <section className="section-pad">
        <div className="container">
          <DonorCardClient />
        </div>
      </section>
    </>
  );
}
