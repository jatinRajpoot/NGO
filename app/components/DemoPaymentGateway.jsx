'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FlaskConical,
  History,
  KeyRound,
  Loader2,
  Lock,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import QRCodeSvg from './QRCodeSvg';
import { organization } from '../data/site-data';

const STORAGE_KEY = 'gsdd_demo_payment_ledger_v1';
const AMOUNT_PRESETS = [251, 501, 1100, 2500, 5100];
const PURPOSES = [
  'Education & Digital Literacy',
  'Healthcare & Medical Aid',
  'Women Empowerment & Livelihoods',
  'Child Welfare & Nutrition',
  'General Community Fund',
];
const BANKS = [
  { code: 'SBI', name: 'State Bank of India', tag: 'Popular' },
  { code: 'HDFC', name: 'HDFC Bank', tag: 'Popular' },
  { code: 'ICICI', name: 'ICICI Bank', tag: 'Popular' },
  { code: 'AXIS', name: 'Axis Bank', tag: '' },
  { code: 'KOTAK', name: 'Kotak Mahindra Bank', tag: '' },
  { code: 'PNB', name: 'Punjab National Bank', tag: '' },
];
const WALLETS = [
  { id: 'phonepe', name: 'PhonePe Wallet', balance: 12500 },
  { id: 'paytm', name: 'Paytm Wallet', balance: 8400 },
  { id: 'amazonpay', name: 'Amazon Pay', balance: 15000 },
  { id: 'mobikwik', name: 'MobiKwik', balance: 4200 },
];
const SCENARIOS = [
  { id: 'success', label: 'Instant Success', tone: 'success', hint: 'Completes with instant demo confirmation' },
  { id: 'pending', label: 'Pending (Async Webhook)', tone: 'warning', hint: 'Stays pending until you trigger bank webhook' },
  { id: 'insufficient_funds', label: 'Insufficient Funds', tone: 'danger', hint: 'Simulates issuer 402 decline' },
  { id: 'bank_declined', label: 'Bank Declined', tone: 'danger', hint: 'Simulates risk / issuing bank rejection' },
  { id: 'otp_invalid', label: 'Invalid / Expired OTP', tone: 'danger', hint: 'Fails 3DS / PIN verification' },
  { id: 'timeout', label: 'Network Timeout', tone: 'danger', hint: 'Simulates upstream gateway timeout' },
];
const TEST_CARDS = [
  { label: 'Visa Test', number: '4111 1111 1111 1111', expiry: '12/29', cvv: '123' },
  { label: 'Mastercard Test', number: '5500 0000 0000 0004', expiry: '08/28', cvv: '456' },
  { label: 'RuPay Test', number: '6070 9300 0000 0019', expiry: '11/28', cvv: '789' },
];

function createId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function luhnCheck(rawDigits) {
  const digits = String(rawDigits || '').replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function detectCardBrand(rawDigits) {
  const d = String(rawDigits || '').replace(/\D/g, '');
  if (!d) return 'Card';
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(d)) return 'RuPay';
  if (/^3[47]/.test(d)) return 'Amex';
  return 'Card';
}

function formatCardNumber(val) {
  const digits = String(val || '').replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(val) {
  const digits = String(val || '').replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export default function DemoPaymentGateway() {
  // Donor / order details
  const [amount, setAmount] = useState(1100);
  const [customAmount, setCustomAmount] = useState('');
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [donorName, setDonorName] = useState('Aarav Sharma');
  const [donorEmail, setDonorEmail] = useState('aarav.demo@example.org');
  const [donorPhone, setDonorPhone] = useState('9876543210');

  // Gateway method & inputs
  const [method, setMethod] = useState('upi'); // upi | card | netbanking | wallet
  const [upiId, setUpiId] = useState('aarav@okaxis');
  const [upiApp, setUpiApp] = useState('PhonePe');
  const [cardNumber, setCardNumber] = useState('4111 1111 1111 1111');
  const [cardName, setCardName] = useState('AARAV SHARMA');
  const [cardExpiry, setCardExpiry] = useState('12/29');
  const [cardCvv, setCardCvv] = useState('123');
  const [bankCode, setBankCode] = useState('SBI');
  const [nbUser, setNbUser] = useState('test');
  const [nbPass, setNbPass] = useState('test');
  const [walletId, setWalletId] = useState('phonepe');

  // Test scenario & checkout state machine
  const [scenario, setScenario] = useState('success');
  const [step, setStep] = useState('checkout'); // checkout | authenticate | processing | result
  const [authCode, setAuthCode] = useState('123456');
  const [processingStage, setProcessingStage] = useState(0);
  const [validationError, setValidationError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => createId('DEMO-IDEM'));
  const [currentTxn, setCurrentTxn] = useState(null);
  const [idempotentReplay, setIdempotentReplay] = useState(false);

  // Ledger state
  const [ledger, setLedger] = useState([]);
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [receiptTxn, setReceiptTxn] = useState(null);

  // Concurrency / double-submit protection
  const inFlightRef = useRef(false);
  const timersRef = useRef([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setLedger(parsed.slice(0, 50));
      }
    } catch {
      // Ignore storage read issues in restricted browser contexts.
    }
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  function persistLedger(nextLedger) {
    setLedger(nextLedger);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextLedger.slice(0, 50)));
    } catch {
      // Ignore storage quota errors.
    }
  }

  const effectiveAmount = useMemo(() => {
    if (customAmount.trim() !== '') {
      const n = Math.round(Number(customAmount));
      return Number.isFinite(n) ? n : 0;
    }
    return amount;
  }, [amount, customAmount]);

  const cardBrand = useMemo(() => detectCardBrand(cardNumber), [cardNumber]);
  const cardDigits = useMemo(() => cardNumber.replace(/\D/g, ''), [cardNumber]);
  const cardValid = useMemo(() => luhnCheck(cardDigits), [cardDigits]);

  const upiQrPayload = useMemo(() => {
    const cleanAmt = Math.max(1, effectiveAmount || 1);
    return `upi://pay?pa=demo-gsdd@okaxis&pn=${encodeURIComponent('GSDD Foundation DEMO')}&am=${cleanAmt}&cu=INR&tn=${encodeURIComponent(`DEMO-${purpose}`)}`;
  }, [effectiveAmount, purpose]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return ledger.filter((item) => {
      if (ledgerFilter !== 'all' && item.status.toLowerCase() !== ledgerFilter) return false;
      if (q) {
        const hay = `${item.txnId} ${item.donorName} ${item.methodLabel} ${item.purpose} ${item.instrument}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ledger, ledgerFilter, ledgerSearch]);

  function scheduleTimer(fn, ms) {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }

  function describeInstrument() {
    if (method === 'upi') return `${upiApp} · ${upiId.trim() || 'demo@upi'}`;
    if (method === 'card') return `${cardBrand} •••• ${cardDigits.slice(-4) || '1111'}`;
    if (method === 'netbanking') {
      const bank = BANKS.find((b) => b.code === bankCode);
      return `${bank ? bank.name : bankCode} NetBanking`;
    }
    const wallet = WALLETS.find((w) => w.id === walletId);
    return wallet ? wallet.name : 'Demo Wallet';
  }

  function methodLabel() {
    if (method === 'upi') return 'UPI';
    if (method === 'card') return `Card (${cardBrand})`;
    if (method === 'netbanking') return 'NetBanking';
    return 'Wallet';
  }

  function validateCheckoutForm() {
    if (!Number.isFinite(effectiveAmount) || effectiveAmount < 10 || effectiveAmount > 500000) {
      return 'Enter a demo amount between ₹10 and ₹5,00,000.';
    }
    if (!donorName.trim()) return 'Donor name is required.';
    if (donorEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donorEmail.trim())) {
      return 'Enter a valid email address.';
    }
    if (method === 'upi') {
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(upiId.trim())) {
        return 'Enter a valid UPI ID (for example: name@okaxis).';
      }
    } else if (method === 'card') {
      if (!cardValid) return 'Card number failed Luhn checksum. Use one of the test cards above.';
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) return 'Enter expiry in MM/YY format.';
      if (!/^\d{3,4}$/.test(cardCvv.trim())) return 'Enter a 3 or 4 digit CVV.';
      if (!cardName.trim()) return 'Cardholder name is required.';
    } else if (method === 'netbanking') {
      if (!nbUser.trim() || !nbPass.trim()) return 'Enter demo NetBanking credentials (test / test).';
    }
    return '';
  }

  function handleProceedToAuth(e) {
    e.preventDefault();
    setValidationError('');
    const err = validateCheckoutForm();
    if (err) {
      setValidationError(err);
      return;
    }
    setAuthCode(method === 'upi' ? '1234' : '123456');
    setStep('authenticate');
  }

  function finalizeDemoTransaction() {
    const existing = ledger.find((item) => item.idempotencyKey === idempotencyKey);
    if (existing) {
      setIdempotentReplay(true);
      setCurrentTxn(existing);
      setStep('result');
      inFlightRef.current = false;
      return;
    }

    const baseTxn = {
      txnId: createId('DEMO-TXN'),
      orderId: createId('DEMO-ORD'),
      idempotencyKey,
      amount: effectiveAmount,
      purpose,
      donorName: donorName.trim(),
      donorEmail: donorEmail.trim(),
      donorPhone: donorPhone.trim(),
      method,
      methodLabel: methodLabel(),
      instrument: describeInstrument(),
      scenario,
      isDemo: true,
      receiptNo: null,
      createdAt: new Date().toISOString(),
    };

    let outcome;
    if (scenario === 'success') {
      outcome = {
        ...baseTxn,
        status: 'Success',
        gatewayCode: 'DEMO_00_CAPTURED',
        message: 'Simulated payment authorized and captured in Demo Mode.',
        demoReceiptRef: createId('DEMO-RCP'),
      };
    } else if (scenario === 'pending') {
      outcome = {
        ...baseTxn,
        status: 'Pending',
        gatewayCode: 'DEMO_202_PENDING_SETTLEMENT',
        message: 'Bank authorization is pending. Trigger a simulated webhook below to settle or decline.',
        demoReceiptRef: null,
      };
    } else if (scenario === 'insufficient_funds') {
      outcome = {
        ...baseTxn,
        status: 'Failed',
        gatewayCode: 'DEMO_402_INSUFFICIENT_FUNDS',
        message: 'Simulated issuer decline: insufficient balance in the demo account.',
        demoReceiptRef: null,
      };
    } else if (scenario === 'bank_declined') {
      outcome = {
        ...baseTxn,
        status: 'Failed',
        gatewayCode: 'DEMO_403_ISSUER_DECLINED',
        message: 'Simulated bank decline: transaction blocked by issuing bank risk check.',
        demoReceiptRef: null,
      };
    } else if (scenario === 'otp_invalid') {
      outcome = {
        ...baseTxn,
        status: 'Failed',
        gatewayCode: 'DEMO_401_AUTH_FAILED',
        message: 'Simulated 3DS / UPI PIN authentication failed or expired.',
        demoReceiptRef: null,
      };
    } else {
      outcome = {
        ...baseTxn,
        status: 'Failed',
        gatewayCode: 'DEMO_504_GATEWAY_TIMEOUT',
        message: 'Simulated network timeout while contacting the demo payment processor.',
        demoReceiptRef: null,
      };
    }

    persistLedger([outcome, ...ledger]);
    setIdempotentReplay(false);
    setCurrentTxn(outcome);
    setStep('result');
    inFlightRef.current = false;
  }

  function handleAuthorizePayment(e) {
    e.preventDefault();
    if (inFlightRef.current) return;
    setValidationError('');

    const requiredLen = method === 'upi' ? 4 : 6;
    if (authCode.replace(/\D/g, '').length < requiredLen) {
      setValidationError(`Enter a ${requiredLen}-digit demo ${method === 'upi' ? 'UPI PIN' : 'OTP'} (for example ${method === 'upi' ? '1234' : '123456'}).`);
      return;
    }

    // Idempotency protection: if this exact key already completed, replay immediately without double-charging.
    const existing = ledger.find((item) => item.idempotencyKey === idempotencyKey);
    if (existing) {
      setIdempotentReplay(true);
      setCurrentTxn(existing);
      setStep('result');
      return;
    }

    inFlightRef.current = true;
    setStep('processing');
    setProcessingStage(1);
    scheduleTimer(() => setProcessingStage(2), 450);
    scheduleTimer(() => setProcessingStage(3), 900);
    scheduleTimer(() => finalizeDemoTransaction(), 1350);
  }

  function handleSimulateWebhook(txnId, targetStatus) {
    const next = ledger.map((item) => {
      if (item.txnId !== txnId || item.status !== 'Pending') return item;
      if (targetStatus === 'Success') {
        return {
          ...item,
          status: 'Success',
          gatewayCode: 'DEMO_00_WEBHOOK_CAPTURED',
          message: 'Settled via simulated async bank webhook.',
          demoReceiptRef: item.demoReceiptRef || createId('DEMO-RCP'),
          settledAt: new Date().toISOString(),
        };
      }
      return {
        ...item,
        status: 'Failed',
        gatewayCode: 'DEMO_WEBHOOK_DECLINED',
        message: 'Declined via simulated async bank webhook.',
        settledAt: new Date().toISOString(),
      };
    });
    persistLedger(next);
    const updated = next.find((item) => item.txnId === txnId);
    if (updated && currentTxn?.txnId === txnId) setCurrentTxn(updated);
    if (updated && receiptTxn?.txnId === txnId) setReceiptTxn(updated);
  }

  function startNewCheckout(prefill = null) {
    if (prefill) {
      setAmount(prefill.amount);
      setCustomAmount(AMOUNT_PRESETS.includes(prefill.amount) ? '' : String(prefill.amount));
      setPurpose(prefill.purpose || PURPOSES[0]);
      setDonorName(prefill.donorName || donorName);
      setMethod(prefill.method || 'upi');
    }
    setIdempotencyKey(createId('DEMO-IDEM'));
    setIdempotentReplay(false);
    setCurrentTxn(null);
    setValidationError('');
    setStep('checkout');
  }

  function clearDemoHistory() {
    persistLedger([]);
    setReceiptTxn(null);
  }

  const activeReceipt = receiptTxn || (currentTxn?.status === 'Success' ? currentTxn : null);

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      {/* Prominent Demo Banner */}
      <div
        role="status"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '14px 18px',
          borderRadius: 12,
          background: '#fffbeb',
          border: '1px solid #f59e0b',
          color: '#78350f',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FlaskConical size={20} style={{ flexShrink: 0, color: '#b45309' }} aria-hidden="true" />
          <div style={{ fontSize: 13.5, lineHeight: 1.45 }}>
            <strong>DEMO PAYMENT GATEWAY (SIMULATION ONLY)</strong> — No real money is debited, no real bank is contacted, and no official 80G tax receipt is issued. Demo history stays in your browser.
          </div>
        </div>
        <span style={{ fontSize: 11.5, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: '#fef3c7', border: '1px solid #fcd34d', color: '#92400e', fontFamily: 'monospace' }}>
          IDEM: {idempotencyKey}
        </span>
      </div>

      {/* Interactive Scenario Switcher */}
      <div style={{ background: '#fff', border: '1px solid #dbe4f0', borderRadius: 14, padding: '16px 18px', boxShadow: '0 4px 16px rgba(15,23,42,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          <strong style={{ fontSize: 13.5, color: '#0b1e3f', display: 'flex', alignItems: 'center', gap: 7 }}>
            <ShieldAlert size={16} color="#1e3a8a" aria-hidden="true" /> Test Outcome Simulator
          </strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            {SCENARIOS.find((s) => s.id === scenario)?.hint}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="radiogroup" aria-label="Simulated payment outcome">
          {SCENARIOS.map((s) => {
            const active = scenario === s.id;
            const palette =
              s.tone === 'success'
                ? { bg: '#ecfdf5', border: '#059669', color: '#065f46' }
                : s.tone === 'warning'
                ? { bg: '#fffbeb', border: '#d97706', color: '#92400e' }
                : { bg: '#fef2f2', border: '#dc2626', color: '#991b1b' };
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setScenario(s.id)}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? `2px solid ${palette.border}` : '1px solid #cbd5e1',
                  background: active ? palette.bg : '#f8fafc',
                  color: active ? palette.color : '#334155',
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-column Gateway Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 22, alignItems: 'start' }}>
        {/* Left: Checkout / Auth / Processing / Result */}
        <div style={{ background: '#fff', border: '1px solid #dbe4f0', borderRadius: 16, overflow: 'hidden', boxShadow: '0 10px 30px rgba(15,23,42,0.06)' }}>
          <div style={{ background: '#0b1e3f', color: '#fff', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#93c5fd', fontWeight: 700 }}>
                GSDD Pay · Sandbox Checkout
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>
                {formatInr(effectiveAmount)}
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: 12, color: '#cbd5e1' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#86efac', fontWeight: 700 }}>
                <Lock size={13} aria-hidden="true" /> 256-bit Demo TLS
              </div>
              <div style={{ marginTop: 2 }}>{purpose}</div>
            </div>
          </div>

          <div style={{ padding: 20 }}>
            {validationError && (
              <div role="alert" style={{ marginBottom: 14, padding: '10px 12px', borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            )}

            {step === 'checkout' && (
              <form onSubmit={handleProceedToAuth} style={{ display: 'grid', gap: 16 }}>
                {/* Amount selector */}
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
                    1. Contribution Amount (INR)
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                    {AMOUNT_PRESETS.map((preset) => {
                      const active = customAmount === '' && amount === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => { setAmount(preset); setCustomAmount(''); setValidationError(''); }}
                          style={{
                            padding: '10px 8px',
                            borderRadius: 8,
                            fontWeight: 700,
                            fontSize: 13.5,
                            cursor: 'pointer',
                            border: active ? '2px solid #047857' : '1px solid #cbd5e1',
                            background: active ? '#ecfdf5' : '#fff',
                            color: active ? '#065f46' : '#0f172a',
                          }}
                        >
                          {formatInr(preset)}
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={10}
                      max={500000}
                      placeholder="Custom ₹"
                      aria-label="Custom demo amount"
                      value={customAmount}
                      onChange={(e) => { setCustomAmount(e.target.value); setValidationError(''); }}
                      style={{ padding: '9px 10px', borderRadius: 8, border: customAmount ? '2px solid #047857' : '1px solid #cbd5e1', fontSize: 13.5, fontWeight: 700 }}
                    />
                  </div>
                </div>

                {/* Donor details */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                    Donor Name
                    <input
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      style={{ padding: '9px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                    Purpose
                    <select
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      style={{ padding: '9px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}
                    >
                      {PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                    Email (Demo Receipt)
                    <input
                      type="email"
                      value={donorEmail}
                      onChange={(e) => setDonorEmail(e.target.value)}
                      style={{ padding: '9px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                    Mobile (Demo OTP)
                    <input
                      type="tel"
                      value={donorPhone}
                      onChange={(e) => setDonorPhone(e.target.value)}
                      style={{ padding: '9px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5 }}
                    />
                  </label>
                </div>

                {/* Method tabs */}
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
                    2. Payment Method
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }} role="tablist" aria-label="Demo payment methods">
                    {[
                      { id: 'upi', label: 'UPI', Icon: Smartphone },
                      { id: 'card', label: 'Card', Icon: CreditCard },
                      { id: 'netbanking', label: 'NetBanking', Icon: Building2 },
                      { id: 'wallet', label: 'Wallet', Icon: Wallet },
                    ].map(({ id, label, Icon }) => {
                      const active = method === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => { setMethod(id); setValidationError(''); }}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 5,
                            padding: '10px 6px',
                            borderRadius: 10,
                            cursor: 'pointer',
                            fontSize: 12,
                            fontWeight: 700,
                            border: active ? '2px solid #0b1e3f' : '1px solid #cbd5e1',
                            background: active ? '#eef3fa' : '#fff',
                            color: active ? '#0b1e3f' : '#475569',
                          }}
                        >
                          <Icon size={17} aria-hidden="true" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Method-specific panel */}
                <div style={{ padding: 14, borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', display: 'grid', gap: 12 }}>
                  {method === 'upi' && (
                    <>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
                        <div style={{ background: '#fff', padding: 10, borderRadius: 10, border: '1px solid #cbd5e1', textAlign: 'center' }}>
                          <QRCodeSvg value={upiQrPayload} size={112} label="Demo UPI QR Code" />
                          <div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', marginTop: 4 }}>DEMO QR ONLY</div>
                        </div>
                        <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 8 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>Choose UPI App</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {['PhonePe', 'Google Pay', 'Paytm', 'BHIM'].map((app) => (
                              <button
                                key={app}
                                type="button"
                                onClick={() => setUpiApp(app)}
                                style={{
                                  padding: '6px 10px',
                                  borderRadius: 999,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  border: upiApp === app ? '2px solid #1e3a8a' : '1px solid #cbd5e1',
                                  background: upiApp === app ? '#eff6ff' : '#fff',
                                  color: upiApp === app ? '#1e3a8a' : '#334155',
                                }}
                              >
                                {app}
                              </button>
                            ))}
                          </div>
                          <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                            UPI ID / VPA
                            <input
                              type="text"
                              value={upiId}
                              onChange={(e) => setUpiId(e.target.value)}
                              placeholder="yourname@okaxis"
                              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}
                            />
                          </label>
                        </div>
                      </div>
                    </>
                  )}

                  {method === 'card' && (
                    <>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#475569' }}>Quick Fill Test Cards:</span>
                        {TEST_CARDS.map((tc) => (
                          <button
                            key={tc.label}
                            type="button"
                            onClick={() => {
                              setCardNumber(tc.number);
                              setCardExpiry(tc.expiry);
                              setCardCvv(tc.cvv);
                              setValidationError('');
                            }}
                            style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', color: '#1e3a8a' }}
                          >
                            {tc.label}
                          </button>
                        ))}
                      </div>
                      <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                        <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Card Number</span>
                          <span style={{ color: cardValid ? '#047857' : '#dc2626' }}>
                            {cardBrand} {cardDigits.length >= 13 ? (cardValid ? '· Luhn Valid' : '· Invalid Checksum') : ''}
                          </span>
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                          placeholder="4111 1111 1111 1111"
                          style={{ padding: '9px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, fontFamily: 'monospace', background: '#fff' }}
                        />
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
                        <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                          Name on Card
                          <input
                            type="text"
                            value={cardName}
                            onChange={(e) => setCardName(e.target.value.toUpperCase())}
                            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, background: '#fff' }}
                          />
                        </label>
                        <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                          Expiry
                          <input
                            type="text"
                            inputMode="numeric"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                            placeholder="MM/YY"
                            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'monospace', background: '#fff' }}
                          />
                        </label>
                        <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                          CVV
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="123"
                            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontFamily: 'monospace', background: '#fff' }}
                          />
                        </label>
                      </div>
                    </>
                  )}

                  {method === 'netbanking' && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                        {BANKS.map((bank) => (
                          <button
                            key={bank.code}
                            type="button"
                            onClick={() => setBankCode(bank.code)}
                            style={{
                              padding: '9px 10px',
                              borderRadius: 8,
                              textAlign: 'left',
                              cursor: 'pointer',
                              fontSize: 12.5,
                              fontWeight: 700,
                              border: bankCode === bank.code ? '2px solid #1e3a8a' : '1px solid #cbd5e1',
                              background: bankCode === bank.code ? '#eff6ff' : '#fff',
                              color: bankCode === bank.code ? '#1e3a8a' : '#334155',
                            }}
                          >
                            {bank.name}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                          Demo Bank User ID
                          <input
                            type="text"
                            value={nbUser}
                            onChange={(e) => setNbUser(e.target.value)}
                            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}
                          />
                        </label>
                        <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                          Demo Bank Password
                          <input
                            type="password"
                            value={nbPass}
                            onChange={(e) => setNbPass(e.target.value)}
                            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13.5, background: '#fff' }}
                          />
                        </label>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>Sandbox credentials prefilled: <code>test</code> / <code>test</code></div>
                    </>
                  )}

                  {method === 'wallet' && (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {WALLETS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setWalletId(w.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '10px 12px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            border: walletId === w.id ? '2px solid #1e3a8a' : '1px solid #cbd5e1',
                            background: walletId === w.id ? '#eff6ff' : '#fff',
                            color: '#0f172a',
                          }}
                        >
                          <strong style={{ fontSize: 13 }}>{w.name}</strong>
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#047857' }}>
                            Demo Balance: {formatInr(w.balance)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="button button-gold"
                  style={{ width: '100%', padding: '13px 18px', fontSize: 15, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  <ShieldCheck size={18} aria-hidden="true" />
                  Continue to Demo Authorization ({formatInr(effectiveAmount)})
                </button>
              </form>
            )}

            {step === 'authenticate' && (
              <form onSubmit={handleAuthorizePayment} style={{ display: 'grid', gap: 16 }}>
                <div style={{ padding: 14, borderRadius: 10, background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', fontSize: 13 }}>
                  <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <KeyRound size={16} aria-hidden="true" />
                    {method === 'upi' ? 'Simulated UPI PIN Verification' : 'Simulated 3D Secure (3DS) OTP'}
                  </div>
                  <p style={{ margin: '6px 0 0', lineHeight: 1.45 }}>
                    Instrument: <strong>{describeInstrument()}</strong><br />
                    Simulated outcome: <strong>{SCENARIOS.find((s) => s.id === scenario)?.label}</strong>
                  </p>
                </div>

                <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                  {method === 'upi' ? 'Enter 4-digit Demo UPI PIN (default: 1234)' : 'Enter 6-digit Demo OTP (default: 123456)'}
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={authCode}
                    onChange={(e) => setAuthCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    style={{ padding: '12px 14px', borderRadius: 10, border: '2px solid #0b1e3f', fontSize: 20, letterSpacing: '0.35em', textAlign: 'center', fontFamily: 'monospace' }}
                  />
                </label>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => { setValidationError(''); setStep('checkout'); }}
                    style={{ flex: 1, padding: '11px 14px', borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff', fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="button button-gold"
                    style={{ flex: 2, padding: '11px 14px', fontWeight: 800 }}
                  >
                    Authorize {formatInr(effectiveAmount)}
                  </button>
                </div>
              </form>
            )}

            {step === 'processing' && (
              <div role="status" aria-live="polite" style={{ padding: '24px 10px', textAlign: 'center', display: 'grid', gap: 16 }}>
                <Loader2 size={40} className="spin" style={{ margin: '0 auto', color: '#1e3a8a' }} aria-hidden="true" />
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, color: '#0b1e3f' }}>Processing Demo Payment…</h3>
                  <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b' }}>
                    Idempotency lock active — double submissions are blocked.
                  </p>
                </div>
                <div style={{ display: 'grid', gap: 8, textAlign: 'left', maxWidth: 340, margin: '0 auto', width: '100%' }}>
                  {[
                    'Initiating encrypted demo gateway session',
                    `Authorizing with ${describeInstrument()}`,
                    'Confirming ledger settlement & idempotency token',
                  ].map((label, idx) => {
                    const done = processingStage > idx + 1;
                    const active = processingStage === idx + 1;
                    return (
                      <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: done ? '#047857' : active ? '#0b1e3f' : '#94a3b8', fontWeight: active || done ? 700 : 500 }}>
                        {done ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                        <span>{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 'result' && currentTxn && (
              <div style={{ display: 'grid', gap: 16 }}>
                <div
                  role="status"
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    border:
                      currentTxn.status === 'Success'
                        ? '1px solid #6ee7b7'
                        : currentTxn.status === 'Pending'
                        ? '1px solid #fcd34d'
                        : '1px solid #fca5a5',
                    background:
                      currentTxn.status === 'Success'
                        ? '#ecfdf5'
                        : currentTxn.status === 'Pending'
                        ? '#fffbeb'
                        : '#fef2f2',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {currentTxn.status === 'Success' && <CheckCircle2 size={24} color="#059669" />}
                    {currentTxn.status === 'Pending' && <Clock size={24} color="#d97706" />}
                    {currentTxn.status === 'Failed' && <XCircle size={24} color="#dc2626" />}
                    <div>
                      <strong style={{ fontSize: 16, color: '#0f172a' }}>
                        Demo Payment {currentTxn.status}
                      </strong>
                      <div style={{ fontSize: 12.5, color: '#475569', marginTop: 2 }}>{currentTxn.message}</div>
                    </div>
                  </div>
                  {idempotentReplay && (
                    <div style={{ marginTop: 10, fontSize: 12, fontWeight: 700, color: '#1e3a8a', background: '#dbeafe', padding: '6px 10px', borderRadius: 6 }}>
                      Idempotent Replay Protected: Returned cached outcome for key {currentTxn.idempotencyKey} without charging twice.
                    </div>
                  )}
                </div>

                <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12.5, background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                  <div><dt style={{ color: '#64748b' }}>Demo Txn ID</dt><dd style={{ margin: 0, fontWeight: 700, fontFamily: 'monospace' }}>{currentTxn.txnId}</dd></div>
                  <div><dt style={{ color: '#64748b' }}>Gateway Code</dt><dd style={{ margin: 0, fontWeight: 700, fontFamily: 'monospace' }}>{currentTxn.gatewayCode}</dd></div>
                  <div><dt style={{ color: '#64748b' }}>Amount</dt><dd style={{ margin: 0, fontWeight: 700 }}>{formatInr(currentTxn.amount)}</dd></div>
                  <div><dt style={{ color: '#64748b' }}>Instrument</dt><dd style={{ margin: 0, fontWeight: 700 }}>{currentTxn.instrument}</dd></div>
                </dl>

                {currentTxn.status === 'Pending' && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => handleSimulateWebhook(currentTxn.txnId, 'Success')}
                      style={{ flex: 1, padding: '10px 12px', borderRadius: 8, border: '1px solid #059669', background: '#ecfdf5', color: '#065f46', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    >
                      <RefreshCw size={15} /> Simulate Webhook (Settle)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateWebhook(currentTxn.txnId, 'Failed')}
                      style={{ flex: 1, padding: '10px 12px', borderRadius: 8, border: '1px solid #dc2626', background: '#fef2f2', color: '#991b1b', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    >
                      <XCircle size={15} /> Simulate Webhook (Fail)
                    </button>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {currentTxn.status === 'Success' && (
                    <button
                      type="button"
                      onClick={() => setReceiptTxn(currentTxn)}
                      style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #0b1e3f', background: '#0b1e3f', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                    >
                      <Printer size={15} /> View Demo Receipt
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startNewCheckout()}
                    style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  >
                    <RotateCcw size={15} /> New Demo Payment
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Demo Receipt Preview + Demo Ledger */}
        <div style={{ display: 'grid', gap: 18 }}>
          {/* Printable Demo Receipt Card */}
          <div style={{ position: 'relative', overflow: 'hidden', background: '#fff', border: '1px solid #dbe4f0', borderRadius: 16, padding: 20, boxShadow: '0 6px 20px rgba(15,23,42,0.05)' }}>
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%) rotate(-18deg)',
                fontSize: 22,
                fontWeight: 900,
                letterSpacing: '0.12em',
                color: 'rgba(220, 38, 38, 0.08)',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                userSelect: 'none',
              }}
            >
              DEMO RECEIPT · NOT VALID FOR 80G
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
              <strong style={{ fontSize: 15, color: '#0b1e3f', display: 'flex', alignItems: 'center', gap: 7 }}>
                <QrCode size={17} color="#1e3a8a" aria-hidden="true" /> Demo Receipt Preview
              </strong>
              {activeReceipt && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print"
                  style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Printer size={14} /> Print Demo Slip
                </button>
              )}
            </div>

            {activeReceipt ? (
              <div style={{ position: 'relative', display: 'grid', gap: 10, fontSize: 13 }}>
                <div style={{ padding: '8px 10px', borderRadius: 8, background: '#fef2f2', border: '1px dashed #f87171', color: '#991b1b', fontSize: 11.5, fontWeight: 700 }}>
                  SIMULATION SLIP ONLY — Not an official 80G tax-exemption receipt.
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><span style={{ color: '#64748b', display: 'block', fontSize: 11.5 }}>Organization</span><strong>{organization.name}</strong></div>
                  <div><span style={{ color: '#64748b', display: 'block', fontSize: 11.5 }}>Demo Slip Ref</span><strong style={{ fontFamily: 'monospace' }}>{activeReceipt.demoReceiptRef || activeReceipt.txnId}</strong></div>
                  <div><span style={{ color: '#64748b', display: 'block', fontSize: 11.5 }}>Donor</span><strong>{activeReceipt.donorName}</strong></div>
                  <div><span style={{ color: '#64748b', display: 'block', fontSize: 11.5 }}>Amount</span><strong>{formatInr(activeReceipt.amount)}</strong></div>
                  <div><span style={{ color: '#64748b', display: 'block', fontSize: 11.5 }}>Purpose</span><strong>{activeReceipt.purpose}</strong></div>
                  <div><span style={{ color: '#64748b', display: 'block', fontSize: 11.5 }}>Channel</span><strong>{activeReceipt.instrument}</strong></div>
                </div>
                <div style={{ fontSize: 11.5, color: '#64748b' }}>
                  Timestamp: {new Date(activeReceipt.createdAt).toLocaleString('en-IN')}
                </div>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.55 }}>
                Complete a successful demo payment on the left (or click any <strong>Success</strong> item in the Demo Ledger below) to preview a watermarked demo receipt slip.
              </p>
            )}
          </div>

          {/* Demo Transaction Ledger */}
          <div style={{ background: '#fff', border: '1px solid #dbe4f0', borderRadius: 16, padding: 20, boxShadow: '0 6px 20px rgba(15,23,42,0.05)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <strong style={{ fontSize: 15, color: '#0b1e3f', display: 'flex', alignItems: 'center', gap: 7 }}>
                <History size={17} color="#1e3a8a" aria-hidden="true" /> Demo Transaction Ledger ({ledger.length})
              </strong>
              {ledger.length > 0 && (
                <button
                  type="button"
                  onClick={clearDemoHistory}
                  style={{ padding: '5px 10px', borderRadius: 7, border: '1px solid #fecaca', background: '#fef2f2', color: '#991b1b', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Trash2 size={13} /> Clear Demo History
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 160 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} aria-hidden="true" />
                <input
                  type="search"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="Search Txn ID, donor, method…"
                  aria-label="Search demo transactions"
                  style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 12.5 }}
                />
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {['all', 'success', 'pending', 'failed'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setLedgerFilter(f)}
                    style={{
                      padding: '6px 9px',
                      borderRadius: 7,
                      fontSize: 11.5,
                      fontWeight: 700,
                      textTransform: 'capitalize',
                      cursor: 'pointer',
                      border: ledgerFilter === f ? '1px solid #0b1e3f' : '1px solid #cbd5e1',
                      background: ledgerFilter === f ? '#0b1e3f' : '#f8fafc',
                      color: ledgerFilter === f ? '#fff' : '#475569',
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                No demo transactions match your filter yet. Run a checkout simulation to populate the ledger.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10, maxHeight: 360, overflowY: 'auto' }}>
                {filteredLedger.map((item) => {
                  const badgeStyle =
                    item.status === 'Success'
                      ? { bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' }
                      : item.status === 'Pending'
                      ? { bg: '#fffbeb', color: '#92400e', border: '#fde68a' }
                      : { bg: '#fef2f2', color: '#991b1b', border: '#fecaca' };
                  return (
                    <div key={item.txnId} style={{ padding: 12, borderRadius: 10, border: '1px solid #e2e8f0', background: '#f8fafc', display: 'grid', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: 13.5, color: '#0f172a' }}>
                          {formatInr(item.amount)} · {item.donorName}
                        </strong>
                        <span style={{ fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: badgeStyle.bg, color: badgeStyle.color, border: `1px solid ${badgeStyle.border}` }}>
                          {item.status}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: '#475569', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                        <span style={{ fontFamily: 'monospace' }}>{item.txnId}</span>
                        <span>{item.instrument}</span>
                        <span>{item.purpose}</span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
                        {item.status === 'Success' && (
                          <button
                            type="button"
                            onClick={() => setReceiptTxn(item)}
                            style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', color: '#0b1e3f' }}
                          >
                            View Slip
                          </button>
                        )}
                        {item.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSimulateWebhook(item.txnId, 'Success')}
                              style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #059669', background: '#ecfdf5', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', color: '#065f46' }}
                            >
                              Settle Webhook
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSimulateWebhook(item.txnId, 'Failed')}
                              style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #dc2626', background: '#fef2f2', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', color: '#991b1b' }}
                            >
                              Fail Webhook
                            </button>
                          </>
                        )}
                        {item.status === 'Failed' && (
                          <button
                            type="button"
                            onClick={() => startNewCheckout(item)}
                            style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #1e3a8a', background: '#eff6ff', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', color: '#1e3a8a' }}
                          >
                            Retry Checkout
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
