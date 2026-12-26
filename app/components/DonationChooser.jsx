'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { ArrowRight, Heart, ShieldCheck, QrCode } from 'lucide-react';
import { organization } from '../data/site-data';
import OnlineDonationModal from './OnlineDonationModal';

const amounts = [251, 501, 1100, 2100, 5100];
const PAYMENT_MODES = ['UPI / QR', 'Card / NetBanking', 'Bank Transfer'];
const MIN_CUSTOM_AMOUNT = 50;
const MAX_CUSTOM_AMOUNT = 10000000; // ₹1,00,00,000 (1 crore)
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;

export default function DonationChooser({ compact = false }) {
  const customAmountId = compact ? 'custom-amount-home' : 'custom-amount-donate';
  const errorId = useId();
  const [amount, setAmount] = useState(1100);
  const [custom, setCustom] = useState('');
  const [frequency, setFrequency] = useState('One-time');
  const [purpose, setPurpose] = useState('General support');
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [requestStatus, setRequestStatus] = useState('');
  const [requestError, setRequestError] = useState('');
  const [showOnlineModal, setShowOnlineModal] = useState(false);
  const [paymentMode, setPaymentMode] = useState(PAYMENT_MODES[0]);
  const [customSelected, setCustomSelected] = useState(false);

  // Hydrate pre-selected amount from URL query (e.g. /donate/?amount=1500
  // from EditorialGiveBand) without tripping SSR hydration mismatches.
  useEffect(() => {
    try {
      const rawAmount = new URLSearchParams(window.location.search).get('amount');
      if (!rawAmount) return;
      const parsed = Number(rawAmount);
      if (!Number.isInteger(parsed) || parsed < MIN_CUSTOM_AMOUNT || parsed > MAX_CUSTOM_AMOUNT) {
        return;
      }
      if (amounts.includes(parsed)) {
        setAmount(parsed);
        setCustom('');
        setCustomSelected(false);
      } else {
        setCustom(String(parsed));
        setCustomSelected(true);
      }
    } catch {
      // Ignore malformed query strings and keep default amount.
    }
  }, []);

  const isCustom = custom !== '';
  const isCustomSelected = isCustom || customSelected;
  const customValue = isCustom ? Number(custom) : Number.NaN;
  const customIsValid =
    isCustom &&
    Number.isInteger(customValue) &&
    customValue >= MIN_CUSTOM_AMOUNT &&
    customValue <= MAX_CUSTOM_AMOUNT;
  const chosenAmount = isCustom ? customValue : amount;
  const invalidAmount = (isCustom && !customIsValid) || (customSelected && !isCustom);
  const amountIsValid = !invalidAmount && (isCustom ? customIsValid : Number.isInteger(amount) && amount >= MIN_CUSTOM_AMOUNT);

  const trimmedEmail = donorEmail.trim();
  const invalidEmail =
    trimmedEmail !== '' &&
    (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > MAX_EMAIL_LENGTH);

  const formattedAmount = amountIsValid ? chosenAmount.toLocaleString('en-IN') : '';
  const frequencyWord = frequency === 'Monthly' ? 'monthly' : 'one-time';

  function clearMessages() {
    setRequestError('');
    setRequestStatus('');
  }

  function validateDonation() {
    if (invalidAmount) {
      const val = Number(custom);
      const errorMsg =
        Number.isFinite(val) && val > MAX_CUSTOM_AMOUNT
          ? 'Enter a custom amount of at most ₹1,00,00,000, or choose a suggested amount.'
          : 'Enter a custom amount of at least ₹50, or choose a suggested amount.';
      return { valid: false, error: errorMsg, focusId: customAmountId };
    }
    if (invalidEmail) {
      return {
        valid: false,
        error: 'Enter a valid email address, or leave the email field blank.',
        focusId: 'donor-email',
      };
    }
    if (donorName.trim().length > MAX_NAME_LENGTH) {
      return {
        valid: false,
        error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.`,
        focusId: 'donor-name',
      };
    }
    return { valid: true };
  }

  function handleWhatsAppClick(event) {
    const check = validateDonation();
    if (!check.valid) {
      event.preventDefault();
      setRequestError(check.error);
      if (check.focusId) {
        const input = document.getElementById(check.focusId);
        if (input) input.focus();
      }
      return;
    }
    setRequestError('');
    setRequestStatus(
      'A WhatsApp message draft with your details has been prepared. If WhatsApp did not open, use the email option below. Nothing has been sent or paid through this website.',
    );
  }

  function handleEmailClick(event) {
    const check = validateDonation();
    if (!check.valid) {
      event.preventDefault();
      setRequestError(check.error);
      if (check.focusId) {
        const input = document.getElementById(check.focusId);
        if (input) input.focus();
      }
      return;
    }
    setRequestError('');
    setRequestStatus(
      'An email draft with your details has been prepared in your email app. Nothing has been sent or paid through this website.',
    );
  }

  const enquiryDetails = useMemo(
    () =>
      [
        amountIsValid
          ? `Hello GSDD Foundation, I would like information about a ₹${formattedAmount} ${frequencyWord} contribution.`
          : `Hello GSDD Foundation, I would like information about making a contribution (amount to be discussed).`,
        `Purpose preference: ${purpose}. Please share the current official donation process and receipt details.`,
        donorName.trim() ? `Name: ${donorName.trim().slice(0, MAX_NAME_LENGTH)}` : '',
        trimmedEmail ? `Email: ${trimmedEmail.slice(0, MAX_EMAIL_LENGTH)}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    [amountIsValid, formattedAmount, frequencyWord, purpose, donorName, trimmedEmail],
  );

  const whatsappHref = useMemo(
    () => `https://wa.me/${organization.phoneHref.replace(/\+/g, '')}?text=${encodeURIComponent(enquiryDetails)}`,
    [enquiryDetails],
  );
  const mailtoHref = useMemo(
    () =>
      `mailto:${organization.email}?subject=${encodeURIComponent(`Donation enquiry (${frequencyWord})`)}&body=${encodeURIComponent(enquiryDetails)}`,
    [enquiryDetails, frequencyWord],
  );

  return (
    <section
      className={`donation-card${compact ? ' donation-card-compact' : ''}`}
      aria-labelledby={compact ? 'quick-donate-title' : 'donate-choice-title'}
    >
      <style>{`
.donation-card .donation-amounts-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.donation-card .donation-amounts-grid>button{min-height:50px;border-radius:4px;border-color:#D8D0C2}
.donation-card .donation-custom-tile{display:flex;align-items:center;gap:6px;min-height:50px;padding:7px 11px;background:#fff;border:1px solid #D8D0C2;border-radius:4px;color:#141413;box-sizing:border-box;cursor:text}
.donation-card .donation-custom-tile:focus-within{border:2px solid #135139;background:#E8F0EB;color:#135139}
.donation-card .donation-custom-tile.is-active{border:2px solid #135139;background:#E8F0EB;color:#135139}
.donation-card .donation-custom-tile.is-invalid{border:2px solid #B84A27;background:#F9EDE8}
.donation-card .donation-custom-tile .donation-custom-prefix{font-size:14px;font-weight:700;flex-shrink:0}
.donation-card .donation-custom-tile input{width:100%;min-width:0;height:36px;padding:0;color:#141413;background:transparent;border:0;outline:0;font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}
.donation-card .donation-custom-tile input::placeholder{color:#6B665C;font-weight:400}
.donation-card-compact .donation-custom-tile{min-height:36px;padding:4px 8px}
.donation-card-compact .donation-custom-tile input{height:28px;font-size:12px}
@media(max-width:560px){.donation-card .donation-amounts-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.donation-payment-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0 8px}
.donation-payment-modes button{min-height:42px;padding:8px 6px;border-radius:999px;border:1px solid #C5BBA8;background:#FAF8F4;color:#141413;font-size:12px;font-weight:600;cursor:pointer}
.donation-payment-modes button.is-selected{border:1.5px solid #141413;background:#141413;color:#F3EFE7}
@media(max-width:560px){.donation-payment-modes button{font-size:11px}}
`}</style>
      <div className="donation-card-top">
        <span className="donation-mark">
          <Heart size={19} fill="currentColor" aria-hidden="true" />
        </span>
        <span className="donation-lock">
          <ShieldCheck size={14} aria-hidden="true" /> 80G · {organization.tax80g}
        </span>
      </div>
      <h2 id={compact ? 'quick-donate-title' : 'donate-choice-title'}>
        {compact ? 'Empower a community today' : 'Choose your contribution'}
      </h2>
      <p className="donation-tax-note">
        Contributions are eligible for 80G tax deduction ({organization.tax80g}). Receive an instant verified digital receipt with QR code.
      </p>
      <div className="frequency-switch" role="group" aria-label="Contribution frequency preference">
        {['One-time', 'Monthly'].map((option) => (
          <button
            type="button"
            key={option}
            onClick={() => {
              setFrequency(option);
              clearMessages();
            }}
            aria-pressed={frequency === option}
          >
            {option}
          </button>
        ))}
      </div>
      {frequency === 'Monthly' && (
        <p className="donation-frequency-note">
          Prefer automated monthly giving? Set up recurring contributions on our <a href="/autopay-donate/" className="text-link">Auto Pay Donation</a> page.
        </p>
      )}
      <div className="donation-amounts donation-amounts-grid" role="group" aria-label="Choose an amount">
        {amounts.map((value) => (
          <button
            type="button"
            key={value}
            className={amount === value && !isCustomSelected ? 'is-selected' : ''}
            style={amount === value && !isCustomSelected ? { background: '#E8F0EB', border: '2px solid #135139', borderColor: '#135139', color: '#135139', fontWeight: 700 } : undefined}
            onClick={() => {
              setAmount(value);
              setCustom('');
              setCustomSelected(false);
              clearMessages();
            }}
            aria-pressed={amount === value && !isCustomSelected}
          >
            <strong>₹{value.toLocaleString('en-IN')}</strong>
          </button>
        ))}
        <label
          htmlFor={customAmountId}
          className={`donation-custom-tile${isCustomSelected ? ' is-active' : ''}${invalidAmount && requestError ? ' is-invalid' : ''}`}
        >
          <span className="donation-custom-prefix" aria-hidden="true">₹</span>
          <input
            id={customAmountId}
            type="number"
            min="50"
            max={MAX_CUSTOM_AMOUNT}
            step="1"
            inputMode="numeric"
            placeholder="Custom"
            aria-label="Custom donation amount"
            value={custom}
            aria-invalid={invalidAmount && Boolean(requestError)}
            aria-describedby={invalidAmount && requestError ? errorId : undefined}
            onFocus={() => setCustomSelected(true)}
            onBlur={(event) => { if (event.target.value === '') setCustomSelected(false); }}
            onChange={(event) => {
              setCustom(event.target.value);
              setCustomSelected(event.target.value !== '');
              clearMessages();
            }}
          />
        </label>
      </div>
      <div className="donation-payment-modes" role="radiogroup" aria-label="Payment mode">
        {PAYMENT_MODES.map((mode) => (
          <button
            type="button"
            key={mode}
            role="radio"
            aria-checked={paymentMode === mode}
            className={paymentMode === mode ? 'is-selected' : ''}
            onClick={() => {
              setPaymentMode(mode);
              clearMessages();
            }}
          >
            {mode}
          </button>
        ))}
      </div>
      {!compact && (
        <div className="donation-details">
          <label htmlFor="donation-purpose">
            Purpose preference{' '}
            <select
              id="donation-purpose"
              value={purpose}
              onChange={(event) => {
                setPurpose(event.target.value);
                clearMessages();
              }}
            >
              <option>General support</option>
              <option>Education and skills</option>
              <option>Digital inclusion</option>
              <option>Health awareness</option>
              <option>Women’s empowerment</option>
              <option>Community development</option>
            </select>
          </label>
          <p>Purpose is a preference to discuss with the foundation, not a promise of restricted allocation.</p>
          <div className="donation-details-row">
            <label htmlFor="donor-name">
              Name <span>(optional)</span>
              <input
                id="donor-name"
                autoComplete="name"
                placeholder="Your full name"
                maxLength={MAX_NAME_LENGTH}
                value={donorName}
                onChange={(event) => {
                  setDonorName(event.target.value);
                  clearMessages();
                }}
              />
            </label>
            <label htmlFor="donor-email">
              Email <span>(optional)</span>
              <input
                id="donor-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                maxLength={MAX_EMAIL_LENGTH}
                value={donorEmail}
                aria-invalid={invalidEmail}
                aria-describedby={invalidEmail && requestError ? errorId : undefined}
                onChange={(event) => {
                  setDonorEmail(event.target.value);
                  clearMessages();
                }}
              />
            </label>
          </div>
        </div>
      )}
      <p className="impact-note">
        100% transparent accounting — submit your UPI QR or bank transfer UTR for instant verification and 80G digital receipt download.
      </p>

      <button
        type="button"
        className="button button-donate donation-submit"
        style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', background: '#135139', borderColor: '#135139', color: '#ffffff' }}
        onClick={() => {
          const check = validateDonation();
          if (!check.valid) {
            setRequestError(check.error);
            return;
          }
          setRequestError('');
          setShowOnlineModal(true);
        }}
      >
        <QrCode size={18} aria-hidden="true" /> Donate ₹{formattedAmount || 'Now'} via UPI QR / Bank
      </button>

      <p style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', justifyContent: 'center', margin: '0 0 12px', fontSize: 13, fontWeight: 600, color: '#334155' }}>
        <ShieldCheck size={15} aria-hidden="true" /> Secured via Razorpay · PhonePe · PayU
      </p>

      <a
        className="button button-outline-blue donation-submit"
        style={{ width: '100%', marginBottom: '10px' }}
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleWhatsAppClick}
      >
        Need assistance? Chat on WhatsApp <ArrowRight size={16} aria-hidden="true" />
      </a>
      {showOnlineModal && (
        <OnlineDonationModal
          amount={chosenAmount}
          frequency={frequency}
          purpose={purpose}
          donorName={donorName}
          donorEmail={donorEmail}
          initialPaymentMethod={paymentMode === 'Bank Transfer' ? 'bank' : 'upi'}
          onClose={() => setShowOnlineModal(false)}
        />
      )}
      {requestError && (
        <p id={errorId} className="donation-request-error" role="alert">
          {requestError}
        </p>
      )}
      {requestStatus && (
        <p className="donation-request-status" role="status">
          {requestStatus}
        </p>
      )}
      <p className="donation-smallprint">
        Prefer email?{' '}
        <a className="text-link" href={mailtoHref} onClick={handleEmailClick}>
          Request bank &amp; CSR donation details by email
        </a>{' '}
        · View receipts anytime in <a className="text-link" href="/donation-history/">Donation History</a>.
      </p>
    </section>
  );
}
