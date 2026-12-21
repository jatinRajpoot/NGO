import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/portal-auth';
import { bookHealthcareAppointment, listHealthcarePartners } from '../../../lib/healthcare-store';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import { readJsonBody } from '../../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

const appointmentLimiter = createRateLimiter({ maxAttempts: 20, windowMs: 10 * 60 * 1000 });

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ ok: false, error: 'forbidden_origin' }, { status: 403, headers: NO_STORE });
    }
    const limit = appointmentLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const parsed = await readJsonBody(request, 64 * 1024);
    if (!parsed.ok) {
      return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const body = parsed.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400, headers: NO_STORE });
    }

    const patientName = String(body.patientName || body.name || '').trim();
    const mobileDigits = String(body.mobile || '').replace(/\D/g, '');
    const partnerId = String(body.partnerId || '').trim();
    const preferredDate = String(body.preferredDate || body.date || '').trim();
    const notes = String(body.notes || body.symptoms || body.description || '').trim();
    if (!patientName || mobileDigits.length < 10 || !partnerId || !preferredDate) {
      return NextResponse.json(
        { ok: false, error: 'Patient name, a valid 10-digit mobile number, a partner, and a preferred date are required.' },
        { status: 400, headers: NO_STORE }
      );
    }

    const partners = await listHealthcarePartners({ activeOnly: true });
    const partner = partners.find((p) => p.id === partnerId);
    if (!partner) {
      return NextResponse.json(
        { ok: false, error: 'The selected healthcare partner is not available. Please refresh and try again.' },
        { status: 400, headers: NO_STORE }
      );
    }

    const res = await bookHealthcareAppointment({
      ...body,
      patientName,
      mobile: mobileDigits,
      partnerId: partner.id,
      preferredDate,
      symptoms: notes,
      healthId: String(body.healthId || '').trim().toUpperCase(),
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status || 400, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, appointment: res.appointment }, { status: 201, headers: NO_STORE });
  } catch (err) {
    console.error(`[healthcare/appointments] booking failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}
