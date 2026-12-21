import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import PageHero from '../components/PageHero';
import DemoPaymentGateway from '../components/DemoPaymentGateway';

export const metadata = {
  title: 'Demo Payment Gateway | GSDD Foundation',
  description: 'Interactive demo payment gateway simulator supporting UPI, Cards, NetBanking, Wallets, 3DS OTP, async webhooks, and idempotency protection. Simulation only.',
  alternates: { canonical: '/demo-payment/' },
};

export default function DemoPaymentPage() {
  return (
    <>
      <PageHero
        eyebrow="Interactive Checkout Simulator"
        title="Demo Payment Gateway."
        description="Test UPI, Card (Luhn + 3DS OTP), NetBanking, and Wallet flows, simulate bank outcomes and async webhooks, and inspect idempotent replay protection — without moving real money."
      />
      <section className="section-pad">
        <div className="container" style={{ maxWidth: 1140 }}>
          <div style={{ marginBottom: 18 }}>
            <Link href="/donate/" prefetch={false} className="text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5 }}>
              <ArrowLeft size={15} aria-hidden="true" /> Back to Real Donation Checkout
            </Link>
          </div>
          <DemoPaymentGateway />
        </div>
      </section>
    </>
  );
}
