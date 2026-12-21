'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, CalendarClock, History, QrCode, IdCard, FlaskConical } from 'lucide-react';
import GatewayCheckoutModal from './GatewayCheckoutModal';

// Secondary quick-links strip below the single primary DonationChooser widget.
// The chooser already carries the amounts, the UPI/bank CTA and the accepted
// gateway badges (UPI · Cards · NetBanking · Razorpay · PhonePe · PayU), so
// this strip must not repeat the amounts or compete as a second checkout.
export default function DonateGatewaySection() {
  const [open, setOpen] = useState(false);
  const sandboxEnabled =
    process.env.NEXT_PUBLIC_ENABLE_SANDBOX_PAYMENTS === 'true' ||
    process.env.NODE_ENV !== 'production';

  return (
    <div
      style={{
        marginTop: 16,
        padding: '14px 16px',
        background: '#fff',
        border: '1px solid #dbe4f0',
        borderRadius: 12,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 10px' }}>
        <strong style={{ fontSize: 13, color: '#334155', marginRight: 2 }}>More ways to give</strong>
        <a href="#donate-choice-title" className="button button-outline" style={{ minHeight: 38 }}>
          <QrCode size={15} aria-hidden="true" /> Direct UPI / Bank Transfer
        </a>
        <Link href="/autopay-donate" className="button button-outline" style={{ minHeight: 38 }}>
          <CalendarClock size={15} aria-hidden="true" /> Auto Pay Monthly
        </Link>
        <Link href="/donation-history" className="button button-outline" style={{ minHeight: 38 }}>
          <History size={15} aria-hidden="true" /> Donation History &amp; Receipts
        </Link>
        <Link href="/donor-card" className="button button-outline" style={{ minHeight: 38 }}>
          <IdCard size={15} aria-hidden="true" /> Donor Privilege Card
        </Link>
        {sandboxEnabled && (
          <button type="button" className="button button-outline" style={{ minHeight: 38 }} onClick={() => setOpen(true)}>
            <FlaskConical size={15} aria-hidden="true" /> Secure Checkout (Sandbox)
          </button>
        )}
        {sandboxEnabled && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: 12, fontWeight: 700, color: '#9a3412' }}>
            <CreditCard size={13} aria-hidden="true" /> Sandbox mode active
          </span>
        )}
      </div>
      {sandboxEnabled && <GatewayCheckoutModal isOpen={open} onClose={() => setOpen(false)} />}
    </div>
  );
}
