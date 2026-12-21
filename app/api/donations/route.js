import { listCampaigns } from '../../lib/finance-store';
import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../lib/portal-auth';
import { createPendingDonation, lookupDonationStatus } from '../../lib/portal-store';
import { createRateLimiter, getClientIpKey } from '../../lib/rate-limit';
import { readJsonBody } from '../../lib/api-helpers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
};

const donationLookupLimiter = createRateLimiter({ maxAttempts: 120, windowMs: 10 * 60 * 1000 });
const donationCreateLimiter = createRateLimiter({ maxAttempts: 20, windowMs: 10 * 60 * 1000 });

export async function GET(request) {
  try {
    const limit = donationLookupLimiter.consume(getClientIpKey(request));
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': String(limit.retryAfter) } }
      );
    }
    const url = new URL(request.url);
    const code = url.searchParams.get('trackingId') || url.searchParams.get('receiptNo') || '';
    if (!code.trim()) {
      return NextResponse.json({ ok: false, error: 'trackingId or receiptNo is required' }, { status: 400, headers: NO_STORE });
    }
    const donation = await lookupDonationStatus(code);
    if (!donation) {
      return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, donation }, { status: 200, headers: NO_STORE });
  } catch (err) {
    console.error(`[donations] lookup failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request) {
  try {
    if (!isSameOrigin(request)) {
      return NextResponse.json({ ok: false, error: 'forbidden_origin' }, { status: 403, headers: NO_STORE });
    }
    const limit = donationCreateLimiter.consume(getClientIpKey(request));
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
    const campaignId = typeof body.campaignId === 'string' ? body.campaignId.trim() : '';
    const campaign = campaignId && (await listCampaigns({ tab: 'active' })).find(row => row.id === campaignId);
    if (campaignId && !campaign) {
      return NextResponse.json({ ok: false, error: 'This campaign is not accepting donations.' }, { status: 400, headers: NO_STORE });
    }
    const res = await createPendingDonation({
      source: campaign ? 'campaign' : 'visitor',
      campaignId: campaign?.id,
      donorName: body.donorName,
      email: body.email,
      phone: body.phone,
      pan: body.pan,
      amount: body.amount,
      frequency: body.frequency,
      purpose: campaign ? campaign.title : body.purpose,
      method: body.method,
      utr: body.utr,
      cashNote: body.cashNote,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, donation: res.donation }, { status: 201, headers: NO_STORE });
  } catch (err) {
    console.error(`[donations] creation failed: ${err?.message || err}`);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500, headers: NO_STORE });
  }
}
