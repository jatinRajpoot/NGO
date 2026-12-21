import { NextResponse } from 'next/server';
import { jsonResponse, readJsonBody } from '../../../lib/api-helpers';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import { donationRecordStore, getDonorWorkspace } from '../../../lib/portal-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ maxAttempts: 20, windowMs: 10 * 60 * 1000, namespace: 'public-donor-card' });
const VERIFIED_STATUSES = new Set(['verified', 'success', 'paid', 'completed']);
const GENERIC_MISMATCH = 'We could not verify a donor card for those details. Enter your registered email or mobile number together with your latest receipt number, or your full registered mobile number.';

function rateLimited(limit) {
  return NextResponse.json(
    { ok: false, error: 'Too many requests. Please try again later.' },
    {
      status: 429,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Retry-After': String(limit.retryAfter || 60),
      },
    },
  );
}

function digits(value) {
  return String(value || '').replace(/[^0-9]/g, '');
}

function last10(value) {
  const d = digits(value);
  return d.length > 10 ? d.slice(-10) : d;
}

function isVerifiedDonation(row) {
  return Boolean(row) && !row.isSandbox && VERIFIED_STATUSES.has(String(row.status || '').toLowerCase());
}

function donationDate(row) {
  return String(row?.date || row?.createdAt || '').slice(0, 10);
}

function maskEmail(email) {
  const raw = String(email || '').trim().toLowerCase();
  const at = raw.indexOf('@');
  if (at < 1) return '';
  return `${raw.slice(0, 1)}***${raw.slice(at)}`;
}

function maskMobile(value) {
  const d = digits(value);
  if (d.length < 4) return '';
  const last4 = d.slice(-4);
  return d.length >= 10 ? `+91 ••••••${last4}` : `••••••${last4}`;
}

function donorTierFor(total) {
  if (total >= 25000) return 'Patron';
  if (total >= 5000) return 'Champion';
  return 'Supporter';
}

function legacyTierFor(total) {
  if (total >= 50000) return 'Platinum Benefactor';
  if (total >= 25000) return 'Gold Patron';
  return 'Silver Donor';
}

export async function POST(request) {
  try {
    const limit = limiter.consume(getClientIpKey(request));
    if (!limit.allowed) return rateLimited(limit);

    const parsed = await readJsonBody(request, 64 * 1024);
    if (!parsed.ok || !parsed.body || typeof parsed.body !== 'object') {
      return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
    }
    const body = parsed.body;
    const emailOrMobile = String(body.emailOrMobile || body.email || body.mobile || body.phone || body.identifier || '').trim().slice(0, 160);
    const receiptNo = String(body.receiptNo || body.receipt || '').trim().slice(0, 120);
    const donorIdInput = String(body.donorId || '').trim().slice(0, 120);
    if (!emailOrMobile && !receiptNo && !donorIdInput) {
      return jsonResponse({ ok: false, error: 'Enter your registered email or mobile number.' }, 400);
    }

    const isEmailInput = emailOrMobile.includes('@');
    const inputEmail = isEmailInput ? emailOrMobile.toLowerCase() : '';
    const inputDigits = digits(emailOrMobile);
    const inputLast10 = inputDigits.length >= 10 ? last10(inputDigits) : '';
    if (!isEmailInput && emailOrMobile && inputDigits.length > 0 && inputDigits.length < 10 && !receiptNo) {
      return jsonResponse({ ok: false, error: 'Enter a valid email address or the full 10-digit registered mobile number.' }, 400);
    }

    let donations = [];
    try {
      donations = await donationRecordStore.read();
    } catch (err) {
      console.error(`[donor-card] donation read failed: ${err?.message || err}`);
      return jsonResponse({ ok: false, error: 'Donor card service is temporarily unavailable. Please try again later.' }, 500);
    }

    const verified = (donations || []).filter(isVerifiedDonation);
    const receiptKey = receiptNo.trim().toUpperCase();
    const donorKey = donorIdInput.trim().toUpperCase();

    const byReceipt = receiptKey
      ? verified.filter((d) => [d.receiptNo, d.trackingId, d.id].some((v) => String(v || '').trim().toUpperCase() === receiptKey))
      : [];
    const byDonorId = donorKey
      ? verified.filter((d) => [d.donorId, d.id].some((v) => String(v || '').trim().toUpperCase() === donorKey))
      : [];
    const byEmail = inputEmail ? verified.filter((d) => String(d.email || '').trim().toLowerCase() === inputEmail) : [];
    const byMobile = inputLast10
      ? verified.filter((d) => last10(d.phone || d.donorPhone || d.mobile || '') === inputLast10 && digits(d.phone || d.donorPhone || d.mobile || '').length >= 10)
      : [];

    const anchor = byReceipt[0] || byDonorId[0] || null;

    // Resolve the donor workspace (read-only) from the anchor's donor ID so a
    // mobile number can be verified even when donation rows carry no phone.
    let donorRecord = null;
    const anchorDonorId = String(anchor?.donorId || byDonorId[0]?.donorId || '').trim();
    if (anchorDonorId) {
      try {
        donorRecord = await getDonorWorkspace(anchorDonorId);
      } catch (err) {
        console.warn(`[donor-card] donor workspace read failed: ${err?.message || err}`);
        donorRecord = null;
      }
    }

    const donorRecordMatchesInput = Boolean(
      donorRecord
      && ((inputEmail && String(donorRecord.email || '').trim().toLowerCase() === inputEmail)
        || (inputLast10 && digits(donorRecord.phone || '').length >= 10 && last10(donorRecord.phone) === inputLast10)),
    );

    let matched = [];
    let verifiedRequest = false;

    if (byMobile.length > 0) {
      // Matching full registered mobile is a verifying credential on its own.
      verifiedRequest = true;
      matched = byMobile;
    } else if (anchor && donorRecordMatchesInput) {
      verifiedRequest = true;
    } else if (anchor && inputEmail && String(anchor.email || '').trim().toLowerCase() === inputEmail) {
      verifiedRequest = true;
    } else if (anchor && inputLast10 && digits(anchor.phone || anchor.donorPhone || anchor.mobile || '').length >= 10 && last10(anchor.phone || anchor.donorPhone || anchor.mobile) === inputLast10) {
      verifiedRequest = true;
    }

    if (!verifiedRequest) {
      return jsonResponse({ ok: false, error: GENERIC_MISMATCH }, 401);
    }

    if (matched.length === 0 && anchor) {
      const anchorEmail = String(anchor.email || '').trim().toLowerCase();
      const anchorDonor = String(anchor.donorId || '').trim();
      const anchorPhone = last10(anchor.phone || anchor.donorPhone || anchor.mobile || '');
      matched = verified.filter((d) => {
        if (anchorDonor && String(d.donorId || '').trim() === anchorDonor) return true;
        if (anchorEmail && String(d.email || '').trim().toLowerCase() === anchorEmail) return true;
        if (anchorPhone && digits(d.phone || d.donorPhone || d.mobile || '').length >= 10 && last10(d.phone || d.donorPhone || d.mobile) === anchorPhone) return true;
        if (donorRecord?.email && String(d.email || '').trim().toLowerCase() === String(donorRecord.email).trim().toLowerCase()) return true;
        return false;
      });
      if (matched.length === 0) matched = [anchor];
    }
    if (matched.length === 0 && donorRecord) {
      matched = verified.filter((d) => String(d.donorId || '') === String(donorRecord.id || '') || String(d.email || '').toLowerCase() === String(donorRecord.email || '').toLowerCase());
    }
    if (matched.length === 0) {
      return jsonResponse({ ok: false, error: GENERIC_MISMATCH }, 401);
    }

    const sorted = [...matched].sort((a, b) => String(donationDate(b)).localeCompare(String(donationDate(a))));
    const totalDonated = sorted.reduce((sum, d) => sum + Number(d.amount || 0), 0);
    const latest = sorted[0] || null;
    const donorName = String(donorRecord?.name || latest?.donorName || sorted[0]?.donorName || '').trim();
    if (!donorName) {
      return jsonResponse({ ok: false, error: GENERIC_MISMATCH }, 401);
    }

    const donorTier = donorTierFor(totalDonated);
    const latestReceiptNo = String(latest?.receiptNo || '').trim();
    const resolvedDonorId = String(donorRecord?.id || latest?.donorId || anchorDonorId || '').trim();
    const verifyId = latestReceiptNo || resolvedDonorId;
    const verifyUrl = `/verify/?id=${encodeURIComponent(verifyId)}`;
    const maskedEmail = maskEmail(donorRecord?.email || latest?.email || '');
    const maskedMobile = maskMobile(donorRecord?.phone || latest?.phone || latest?.donorPhone || latest?.mobile || '');
    const recentDonations = sorted.slice(0, 10).map((d) => ({
      receiptNo: d.receiptNo || '',
      amount: Number(d.amount || 0),
      date: donationDate(d),
      purpose: String(d.purpose || d.program || '').trim(),
      method: String(d.method || '').trim(),
      status: d.status || '',
    }));

    const card = {
      donorName,
      donorTier,
      tier: donorTier,
      legacyTier: legacyTierFor(totalDonated),
      totalDonated,
      donationCount: sorted.length,
      latestReceiptNo,
      donorId: resolvedDonorId,
      maskedEmail,
      maskedMobile,
      maskedContact: maskedEmail || maskedMobile,
      city: String(donorRecord?.city || '').trim(),
      state: String(donorRecord?.state || '').trim(),
      firstDonationDate: donationDate(sorted[sorted.length - 1]) || '',
      latestDonationDate: donationDate(latest) || '',
      verifyUrl,
      verificationUrl: verifyUrl,
      donations: recentDonations,
    };

    return jsonResponse({
      ok: true,
      ...card,
      card,
      donor: card,
    });
  } catch (err) {
    console.error(`[donor-card] request failed: ${err?.message || err}`);
    return jsonResponse({ ok: false, error: 'Donor card service is temporarily unavailable. Please try again later.' }, 500);
  }
}
