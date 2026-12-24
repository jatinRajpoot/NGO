'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Calendar, ChevronLeft, ChevronRight, Loader2, MapPin, Users } from 'lucide-react';

const NAVY = '#134E36';
const BLUE = '#135139';
const GOLD = '#2A8A58';
const MUTED = '#5A6960';
const BORDER = '#E2E6E1';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad(value) {
  return String(value).padStart(2, '0');
}

function dateKey(year, month, day) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function todayKey() {
  const now = new Date();
  return dateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

function eventKey(evt) {
  return String(evt?.date || '').slice(0, 10);
}

function eventHref(evt) {
  const slug = String(evt?.slug || '').trim();
  if (!slug || !/^[A-Za-z0-9][A-Za-z0-9-_]*$/.test(slug)) return '/events/';
  return `/events/${encodeURIComponent(slug)}/`;
}

export default function EventsCalendarClient({ initialEvents = null }) {
  const hasInitial = Array.isArray(initialEvents);
  const [events, setEvents] = useState(hasInitial ? initialEvents : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [error, setError] = useState('');
  const firstEventKey = useMemo(() => {
    const keys = (hasInitial ? initialEvents : [])
      .map((evt) => eventKey(evt))
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort();
    return keys[0] || null;
  }, [hasInitial, initialEvents]);
  const [cursor, setCursor] = useState(() => {
    const anchor = firstEventKey || todayKey();
    const [year, month] = anchor.split('-').map(Number);
    return { year: year || new Date().getFullYear(), month: (month || 1) - 1 };
  });
  const today = todayKey();
  const [selectedDate, setSelectedDate] = useState(() => firstEventKey || todayKey());

  useEffect(() => {
    if (hasInitial) return undefined;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch('/api/public/events/?tab=all', { cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data?.ok || !Array.isArray(data.events)) {
          setError('The events calendar could not be loaded right now. Please try again in a moment, or browse the events list.');
          setEvents([]);
          return;
        }
        setEvents(data.events);
      } catch {
        if (!cancelled) {
          setError('Unable to reach the events calendar. Please check your connection and try again.');
          setEvents([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [hasInitial]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const evt of events) {
      const key = eventKey(evt);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(evt);
    }
    return map;
  }, [events]);

  const selectedEvents = eventsByDate.get(selectedDate) || [];

  const upcoming = useMemo(() => [...events]
    .filter((evt) => /^\d{4}-\d{2}-\d{2}$/.test(eventKey(evt)) && eventKey(evt) >= today)
    .sort((a, b) => String(eventKey(b)).localeCompare(String(eventKey(a))) * -1)
    .slice(0, 6), [events, today]);

  const monthLabel = useMemo(() => new Date(cursor.year, cursor.month, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }), [cursor]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) list.push(day);
    return list;
  }, [cursor]);

  function shiftMonth(delta) {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  function goToday() {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDate(todayKey());
  }

  function selectEventDate(evt) {
    const key = eventKey(evt);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    const [year, month] = key.split('-').map(Number);
    setSelectedDate(key);
    setCursor({ year, month: month - 1 });
  }

  const selectedLabel = useMemo(() => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    if (!year || !month || !day) return selectedDate;
    return new Date(year, month - 1, day).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }, [selectedDate]);

  return (
    <div>
      {error && (
        <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: 14, borderRadius: 10, background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: 13, marginBottom: 20 }}>
          <AlertCircle size={18} aria-hidden="true" style={{ flex: '0 0 auto', marginTop: 1 }} />
          <span>{error} <Link href="/events/" prefetch={false} style={{ color: BLUE, fontWeight: 700 }}>Browse all events</Link></span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.65fr) minmax(280px, 0.85fr)', gap: 24, alignItems: 'start' }} className="events-calendar-layout">
        <div className="card-surface" style={{ padding: 'clamp(16px, 3vw, 28px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}><span /> Events calendar</p>
              <h2 style={{ margin: 0, fontSize: 22, color: NAVY }}>{monthLabel}</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="button button-outline" onClick={() => shiftMonth(-1)} aria-label="Previous month" style={{ minHeight: 40, padding: '0 12px' }}><ChevronLeft size={17} aria-hidden="true" /> Prev</button>
              <button type="button" className="button button-blue" onClick={goToday} style={{ minHeight: 40, padding: '0 14px' }}>Today</button>
              <button type="button" className="button button-outline" onClick={() => shiftMonth(1)} aria-label="Next month" style={{ minHeight: 40, padding: '0 12px' }}>Next <ChevronRight size={17} aria-hidden="true" /></button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: MUTED, marginBottom: 12 }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: GOLD, display: 'inline-block' }} />
            <span>Dot or pill = event day. Select any date to see its events.</span>
            {loading && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Loader2 size={13} className="spin" aria-hidden="true" /> Loading events…</span>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, marginBottom: 6 }} role="row" aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <div key={day} style={{ textAlign: 'center', fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', color: MUTED, padding: '6px 0' }}>{day}</div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
            {cells.map((day, index) => {
              if (!day) return <div key={`blank-${index}`} aria-hidden="true" />;
              const key = dateKey(cursor.year, cursor.month, day);
              const dayEvents = eventsByDate.get(key) || [];
              const isToday = key === today;
              const isSelected = key === selectedDate;
              const isPast = key < today;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDate(key)}
                  aria-pressed={isSelected}
                  aria-label={`${key}${dayEvents.length ? `, ${dayEvents.length} event${dayEvents.length > 1 ? 's' : ''}` : ', no events'}${isToday ? ', today' : ''}`}
                  style={{
                    minHeight: 64,
                    textAlign: 'left',
                    padding: 8,
                    borderRadius: 10,
                    cursor: 'pointer',
                    background: isSelected ? NAVY : isToday ? '#FFFBEB' : '#FFFFFF',
                    color: isSelected ? '#FFFFFF' : NAVY,
                    border: isSelected ? `2px solid ${NAVY}` : isToday ? `2px solid ${GOLD}` : `1px solid ${BORDER}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    overflow: 'hidden',
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 800, display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span>{day}</span>
                    {isToday && <span style={{ fontSize: 9, fontWeight: 900, letterSpacing: '0.05em', color: isSelected ? '#F4D99A' : '#92600A' }}>TODAY</span>}
                  </span>
                  {dayEvents.length > 0 && (
                    <span style={{ display: 'flex', flexWrap: 'wrap', gap: 3, alignItems: 'center' }}>
                      {dayEvents.slice(0, 3).map((evt, dotIndex) => (
                        <span key={`${evt.id || evt.title}-${dotIndex}`} aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 999, background: isSelected ? GOLD : BLUE, display: 'inline-block' }} />
                      ))}
                      <span style={{ fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: isSelected ? GOLD : '#EFF6FF', color: isSelected ? NAVY : BLUE }}>
                        {dayEvents.length} event{dayEvents.length > 1 ? 's' : ''}
                      </span>
                      <span style={{ fontSize: 9, color: isSelected ? '#BFDBFE' : MUTED, width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {dayEvents[0]?.title}
                      </span>
                    </span>
                  )}
                  {!dayEvents.length && isPast && <span aria-hidden="true" style={{ fontSize: 9, color: '#CBD5E1' }}>—</span>}
                </button>
              );
            })}
          </div>
        </div>

        <aside aria-label="Upcoming events and selected day" style={{ display: 'grid', gap: 20 }}>
          <div className="card-surface" style={{ padding: 22 }}>
            <p className="eyebrow"><span /> Selected day</p>
            <h2 style={{ margin: '0 0 4px', fontSize: 18, color: NAVY }}>{selectedLabel}</h2>
            <p style={{ margin: '0 0 14px', fontSize: 12, color: MUTED }}>{selectedDate}</p>
            {loading ? (
              <p style={{ display: 'flex', gap: 8, alignItems: 'center', color: MUTED, fontSize: 13 }}><Loader2 size={16} className="spin" aria-hidden="true" /> Loading this day’s events…</p>
            ) : selectedEvents.length === 0 ? (
              <div style={{ fontSize: 13, color: MUTED, display: 'grid', gap: 8 }}>
                <p style={{ margin: 0 }}>No events are scheduled on this date yet. Try an upcoming date from the calendar or the list below.</p>
                <Link href="/events/" prefetch={false} className="button button-outline" style={{ justifyContent: 'center' }}>View all events <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {selectedEvents.map((evt) => (
                  <article key={evt.id || evt.title} style={{ border: `1px solid ${BORDER}`, borderRadius: 10, padding: 14, background: '#FFFFFF' }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                      {evt.eventType && <span style={{ padding: '3px 9px', borderRadius: 999, background: '#EFF6FF', color: BLUE, fontSize: 10, fontWeight: 800 }}>{evt.eventType}</span>}
                      {evt.status && <span style={{ padding: '3px 9px', borderRadius: 999, background: evt.status === 'Active' ? '#DCFCE7' : '#F1F5F9', color: evt.status === 'Active' ? '#15803D' : MUTED, fontSize: 10, fontWeight: 800 }}>{evt.status}</span>}
                    </div>
                    <h3 style={{ margin: '0 0 8px', fontSize: 16, color: NAVY }}>{evt.title}</h3>
                    <div style={{ fontSize: 12, color: MUTED, display: 'grid', gap: 5, marginBottom: 10 }}>
                      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'flex-start' }}><Calendar size={14} aria-hidden="true" style={{ flex: '0 0 auto', marginTop: 1 }} /> {evt.date}{evt.time ? ` · ${evt.time}` : ''}</span>
                      {evt.venue && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'flex-start' }}><MapPin size={14} aria-hidden="true" style={{ flex: '0 0 auto', marginTop: 1 }} /> {evt.venue}</span>}
                      {(evt.capacity || evt.fee != null) && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'flex-start' }}><Users size={14} aria-hidden="true" style={{ flex: '0 0 auto', marginTop: 1 }} /> {evt.capacity ? `Capacity ${evt.capacity}` : ''}{evt.capacity && evt.fee != null ? ' · ' : ''}{evt.fee != null ? `Fee ₹${Number(evt.fee || 0).toLocaleString('en-IN')}` : ''}</span>}
                    </div>
                    {evt.description && <p style={{ margin: '0 0 12px', fontSize: 12, lineHeight: 1.7, color: '#334155' }}>{String(evt.description).slice(0, 220)}</p>}
                    <Link href={eventHref(evt)} prefetch={false} className="button button-blue" style={{ justifyContent: 'center', width: '100%', minHeight: 42 }}>View event &amp; register <ArrowRight size={15} aria-hidden="true" /></Link>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="card-surface" style={{ padding: 22 }}>
            <p className="eyebrow"><span /> Upcoming</p>
            <h2 style={{ margin: '0 0 14px', fontSize: 18, color: NAVY }}>Coming up next</h2>
            {loading ? (
              <p style={{ display: 'flex', gap: 8, alignItems: 'center', color: MUTED, fontSize: 13 }}><Loader2 size={16} className="spin" aria-hidden="true" /> Loading upcoming events…</p>
            ) : upcoming.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: MUTED }}>No upcoming events are listed yet. Check back soon — new workshops, camps, and seminars will appear here automatically.</p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {upcoming.map((evt) => (
                  <button
                    key={evt.id || evt.title}
                    type="button"
                    onClick={() => selectEventDate(evt)}
                    style={{ textAlign: 'left', padding: 12, borderRadius: 10, border: `1px solid ${eventKey(evt) === selectedDate ? NAVY : BORDER}`, background: eventKey(evt) === selectedDate ? '#EFF6FF' : '#FFFFFF', cursor: 'pointer', display: 'grid', gap: 4 }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 800, color: BLUE }}>{eventKey(evt)}{evt.time ? ` · ${evt.time}` : ''}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: NAVY }}>{evt.title}</span>
                    {evt.venue && <span style={{ fontSize: 11, color: MUTED }}>{evt.venue}</span>}
                  </button>
                ))}
              </div>
            )}
            <Link href="/events/" prefetch={false} className="text-link" style={{ display: 'inline-flex', marginTop: 14 }}>Open the full events board <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        </aside>
      </div>

      <style>{`@media (max-width: 900px) { .events-calendar-layout { grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
