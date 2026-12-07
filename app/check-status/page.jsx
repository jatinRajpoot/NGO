'use client';

import { useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import PageHero from '../components/PageHero';

export default function CheckComplaintStatusPage() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  const handleCheck = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/public/complaints/?query=${encodeURIComponent(query.trim())}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not look up complaint status.');
        setResults(null);
      } else {
        setResults(data.complaints || []);
      }
    } catch {
      setError('Unable to reach the server. Please try again.');
      setResults(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHero
        eyebrow="Grievance Tracking"
        title="Check complaint status."
        description="Enter the ticket number you received when you submitted your complaint."
      />
      <section className="section-pad">
        <div className="container" style={{ maxWidth: 720 }}>
          <form onSubmit={handleCheck} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
            <input
              required
              aria-label="Complaint ticket number"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter your ticket number"
              style={{ flex: '1 1 260px', padding: '12px 14px', borderRadius: 10, border: '1px solid #cbd5e1' }}
            />
            <button type="submit" disabled={loading} className="button button-blue">
              {loading ? <Loader2 size={15} className="spin" aria-hidden="true" /> : <Search size={15} aria-hidden="true" />} Track Complaint
            </button>
          </form>

          {error && (
            <div role="alert" style={{ marginBottom: 18, padding: 14, borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
              {error}
            </div>
          )}

          {Array.isArray(results) && results.length === 0 && (
            <p style={{ color: '#64748b' }}>No matching complaint tickets found.</p>
          )}

          {Array.isArray(results) && results.map((c) => (
            <div key={c.ticketNo} style={{ padding: 20, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>{c.ticketNo}</strong>
                <span style={{ padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700, background: c.status === 'Resolved' ? '#dcfce7' : '#fef3c7', color: c.status === 'Resolved' ? '#15803d' : '#b45309' }}>
                  {c.status}
                </span>
              </div>
              <div style={{ fontSize: 13, color: '#475569' }}>
                <div><strong>Submitted:</strong> {c.createdAt} • <strong>Updated:</strong> {c.updatedAt}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
