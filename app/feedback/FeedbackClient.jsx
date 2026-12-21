'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Loader2,
  MessageSquareHeart,
  Send,
  Star,
} from 'lucide-react';

const FEEDBACK_CATEGORIES = [
  'Website Experience',
  'Healthcare & Health Card',
  'Donation & Receipts',
  'Membership & ID Card',
  'Programs & Events',
  'Other',
];

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  category: 'Website Experience',
  message: '',
};

function formatDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

const RATING_LABELS = ['', '1 · Poor', '2 · Fair', '3 · Good', '4 · Very Good', '5 · Excellent'];

function StarRow({ rating, size = 15 }) {
  const value = Number(rating) || 0;
  return (
    <span role="img" aria-label={value ? `Rated ${value} out of 5 stars` : 'No rating'} style={{ display: 'inline-flex', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          aria-hidden="true"
          fill={n <= value ? '#D49B27' : 'none'}
          color={n <= value ? '#D49B27' : '#CBD5E1'}
        />
      ))}
    </span>
  );
}

export default function FeedbackClient() {
  const [feedbacks, setFeedbacks] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  const loadFeedback = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/feedback/', { cache: 'no-store', signal });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        setError(data?.error || 'Community reviews could not be loaded right now.');
        setFeedbacks([]);
        return;
      }
      setFeedbacks(Array.isArray(data.feedbacks) ? data.feedbacks : []);
      setAverageRating(Number(data.averageRating) || 0);
      setCount(Number(data.count) || (Array.isArray(data.feedbacks) ? data.feedbacks.length : 0));
    } catch (err) {
      if (!signal?.aborted) {
        setError('Network error while loading community reviews. Please try again shortly.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadFeedback(controller.signal);
    return () => controller.abort();
  }, [loadFeedback]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');
    setConfirmation(null);
    if (!rating) {
      setSubmitError('Please choose a star rating (1–5) before submitting.');
      return;
    }
    if (!form.name.trim() || !form.message.trim()) {
      setSubmitError('Your name and feedback message are required.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/feedback/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, rating }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        setSubmitError(data?.error || 'Could not submit your feedback. Please try again.');
        return;
      }
      setConfirmation(data.feedback || null);
      setForm(EMPTY_FORM);
      setRating(0);
      setHoverRating(0);
      loadFeedback();
    } catch (err) {
      setSubmitError('Network error submitting feedback. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const shownRating = hoverRating || rating;

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 28, alignItems: 'start' }}>
        <div>
          <p className="eyebrow"><span /> Share your experience</p>
          <h2 style={{ margin: '0 0 10px', fontSize: 'clamp(23px, 3vw, 32px)', color: 'var(--gsdd-navy-dark)' }}>
            Rate your experience with GSDD Foundation.
          </h2>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8, color: 'var(--gsdd-text-muted)' }}>
            This is the community feedback channel for praise and improvements — distinct from the{' '}
            <a href="/complaints/" style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700 }}>complaints &amp; grievance</a>{' '}
            desk. New feedback is reviewed by the foundation team before it is published below,
            and every submission receives a reference ID (GSDD-FB-XXXX).
          </p>

          {confirmation && (
            <div
              role="status"
              style={{ marginTop: 20, padding: 18, background: '#ECF7EE', border: '1px solid #BBF7D0', borderLeft: '3px solid var(--gsdd-verified-green)' }}
            >
              <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#14532D', fontSize: 14 }}>
                <CheckCircle2 size={18} aria-hidden="true" /> Thank you — feedback received!
              </p>
              <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.65, color: '#334155' }}>
                Your Reference ID is{' '}
                <strong style={{ fontFamily: 'monospace' }}>{confirmation.refNo || 'GSDD-FB-XXXX'}</strong>.
                Please quote it in any follow-up. It will appear in Community Reviews after review &amp; publishing.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12, marginTop: 22, minWidth: 0 }} noValidate>
            {submitError && (
              <div role="alert" style={{ padding: '10px 12px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: 13 }}>
                {submitError}
              </div>
            )}

            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)', marginBottom: 6 }}>
                Your rating <span style={{ color: '#C81E2B' }}>*</span>
              </legend>
              <div role="radiogroup" aria-label="Star rating from 1 to 5" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} star${n === 1 ? '' : 's'}: ${RATING_LABELS[n]}`}
                    onClick={() => setRating(n)}
                    onMouseEnter={() => setHoverRating(n)}
                    onMouseLeave={() => setHoverRating(0)}
                    onFocus={() => setHoverRating(n)}
                    onBlur={() => setHoverRating(0)}
                    style={{
                      width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 12, cursor: 'pointer', lineHeight: 0,
                      border: n <= shownRating ? '1px solid #f59e0b' : '1px solid #cbd5e1',
                      background: n <= shownRating ? '#fffbeb' : '#fff',
                    }}
                  >
                    <Star
                      size={24}
                      aria-hidden="true"
                      fill={n <= shownRating ? '#f59e0b' : 'none'}
                      color={n <= shownRating ? '#f59e0b' : '#94A3B8'}
                    />
                  </button>
                ))}
                <span
                  aria-live="polite"
                  style={shownRating ? {
                    marginLeft: 4, display: 'inline-flex', alignItems: 'center', minHeight: 32, padding: '5px 12px', borderRadius: 999,
                    fontSize: 13, fontWeight: 700, lineHeight: 1.35,
                    color: '#92400e', background: '#fffbeb', border: '1px solid #f59e0b',
                  } : {
                    marginLeft: 8, display: 'inline-flex', alignItems: 'center',
                    fontSize: 13, fontWeight: 400, lineHeight: 1.35,
                    color: '#475569', background: 'transparent', border: 'none', padding: 0,
                  }}
                >
                  {shownRating ? RATING_LABELS[shownRating] : 'Tap a star to rate'}
                </span>
              </div>
            </fieldset>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 10 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)' }}>
                Name *
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your full name"
                  autoComplete="name"
                  style={{ width: '100%', minHeight: 42, padding: '9px 10px', border: '1px solid #CCD3DD', borderRadius: 5, fontSize: 14, fontWeight: 400 }}
                />
              </label>
              <label style={{ display: 'grid', gap: 5, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)' }}>
                Category
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  style={{ width: '100%', minHeight: 42, padding: '9px 10px', border: '1px solid #CCD3DD', borderRadius: 5, fontSize: 14, fontWeight: 400, background: '#fff' }}
                >
                  {FEEDBACK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 10 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap' }}>Email <span style={{ color: '#475569', fontWeight: 400, fontSize: 13, whiteSpace: 'nowrap' }}>(optional)</span></span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.org"
                  autoComplete="email"
                  style={{ width: '100%', minHeight: 42, padding: '9px 10px', border: '1px solid #CCD3DD', borderRadius: 5, fontSize: 14, fontWeight: 400 }}
                />
              </label>
              <label style={{ display: 'grid', gap: 5, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap' }}>Phone <span style={{ color: '#475569', fontWeight: 400, fontSize: 13, whiteSpace: 'nowrap' }}>(optional)</span></span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Mobile / WhatsApp"
                  autoComplete="tel"
                  style={{ width: '100%', minHeight: 42, padding: '9px 10px', border: '1px solid #CCD3DD', borderRadius: 5, fontSize: 14, fontWeight: 400 }}
                />
              </label>
            </div>

            <label style={{ display: 'grid', gap: 5, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)' }}>
              Your feedback *
              <textarea
                required
                rows={5}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Tell us what worked well, and what we can improve…"
                style={{ width: '100%', minHeight: 110, padding: '9px 10px', border: '1px solid #CCD3DD', borderRadius: 5, fontSize: 14, fontWeight: 400, resize: 'vertical' }}
              />
            </label>

            <button type="submit" className="button button-blue" disabled={busy} style={{ justifyContent: 'center' }}>
              {busy ? <Loader2 size={15} className="spin-animation" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
              {busy ? 'Submitting…' : 'Submit Feedback'}
            </button>
            <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.4 }}>
              Please avoid sharing passwords, bank details, or other highly sensitive information.
            </p>
          </form>
        </div>

        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, background: '#FAF9F6', border: '1px solid #E8E4DB', padding: '16px 18px', marginBottom: 18 }}>
            <MessageSquareHeart size={22} aria-hidden="true" style={{ color: '#84641D' }} />
            <div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--gsdd-text-muted)' }}>
                Community rating
              </p>
              <p style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 800, color: 'var(--gsdd-navy-dark)' }}>
                {averageRating ? averageRating.toFixed(1) : '—'} ★ · {count} verified review{count === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <h3 style={{ margin: '0 0 14px', fontSize: 20, color: 'var(--gsdd-navy-dark)' }}>Community Reviews &amp; Ratings</h3>

          {loading ? (
            <p style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gsdd-text-muted)', fontSize: 13 }}>
              <Loader2 size={16} className="spin-animation" aria-hidden="true" /> Loading published reviews…
            </p>
          ) : error ? (
            <div style={{ padding: 18, background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: 13 }} role="alert">
              {error}
            </div>
          ) : feedbacks.length === 0 ? (
            <div className="empty-state" style={{ maxWidth: 'none' }}>
              <span className="empty-state-rule" aria-hidden="true" />
              <p className="eyebrow"><span /> Community reviews</p>
              <h2 style={{ fontSize: 21 }}>No published reviews yet.</h2>
              <p className="empty-state-description">
                Be the first to share your experience — published reviews appear here after foundation review.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {feedbacks.map((fb) => (
                <article key={fb.id || fb.refNo} style={{ background: '#fff', border: '1px solid #E8E4DB', padding: 18 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                    <strong style={{ fontSize: 14, color: 'var(--gsdd-navy-dark)' }}>{fb.name}</strong>
                    <StarRow rating={fb.rating} />
                  </div>
                  <p style={{ margin: '0 0 8px', display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 11, color: 'var(--gsdd-text-muted)' }}>
                    <span className="team-badge" style={{ fontSize: 10 }}>{fb.category}</span>
                    {fb.refNo && <span>Ref: <strong style={{ fontFamily: 'monospace' }}>{fb.refNo}</strong></span>}
                    {fb.createdAt && <span>{formatDate(fb.createdAt)}</span>}
                  </p>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-body)' }}>{fb.message}</p>
                  {fb.adminReply && (
                    <div style={{ marginTop: 12, padding: '10px 12px', background: '#F0FDF4', borderLeft: '3px solid var(--gsdd-verified-green)', fontSize: 12.5, lineHeight: 1.65 }}>
                      <p style={{ margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#14532D' }}>
                        <BadgeCheck size={14} aria-hidden="true" /> Response from GSDD Foundation
                      </p>
                      <p style={{ margin: 0, color: '#334155' }}>{fb.adminReply}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
