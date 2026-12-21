import { NextResponse } from 'next/server';
import { isSameOrigin } from '../../../lib/admin-auth';
import { jsonResponse, readJsonBody } from '../../../lib/api-helpers';
import { createRateLimiter, getClientIpKey } from '../../../lib/rate-limit';
import { memberAccountStore } from '../../../lib/portal-store';
import { listDesignations, listExtendedMembers } from '../../../lib/membership-suite-store';
import { findIdCardRenewalByUtr, recordIdCardRenewal } from '../../../lib/id-card-renewals-store';
import { organization } from '../../../data/site-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const lookupLimiter = createRateLimiter({ maxAttempts: 20, windowMs: 10 * 60 * 1000, namespace: 'public-id-card-lookup' });
const renewLimiter = createRateLimiter({ maxAttempts: 10, windowMs: 10 * 60 * 1000, namespace: 'public-id-card-renew' });

const GENERIC_MISMATCH = 'Membership ID and verification details do not match our records. Please check the ID and your registered mobile / date of birth.';
const DEFAULT_RENEWAL_FEE = 200;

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

function normalizeDateOnly(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = raw.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const parsed = Date.parse(raw);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return '';
}

function isDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const ts = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(ts) && new Date(ts).toISOString().slice(0, 10) === value;
}

function addYears(dateOnly, years) {
  if (!isDateOnly(dateOnly) || !years) return '';
  const d = new Date(`${dateOnly}T00:00:00.000Z`);
  d.setUTCFullYear(d.getUTCFullYear() + Number(years));
  return d.toISOString().slice(0, 10);
}

function todayDateOnly() {
  return new Date().toISOString().slice(0, 10);
}

function resolveDistrictState(record) {
  let district = String(record.district || '').trim();
  let state = String(record.state || '').trim();
  if ((!district || !state) && record.address) {
    const parts = String(record.address)
      .split(',')
      .map((part) => part.trim().replace(/\s*-\s*\d{6}\s*$/, '').trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      if (!state) state = parts[parts.length - 1];
      if (!district) district = parts.length >= 3 ? parts[parts.length - 2] : parts[0];
    }
  }
  return { district, state };
}

function safePhoto(record) {
  const candidate = String(record.photoSrc || record.photo || record.avatar || '').trim();
  if (!candidate || candidate.length > 600 || /["'\s\\]/.test(candidate)) return '';
  if (candidate.startsWith('/api/members/photo/') || candidate.startsWith('/media/') || candidate.startsWith('/images/')) return candidate;
  if (candidate.startsWith('https://')) return candidate;
  return '';
}

function unifyMember(record) {
  const membershipId = String(record.regNo || record.membershipId || record.id || '').trim();
  const { district, state } = resolveDistrictState(record);
  return {
    membershipId,
    name: String(record.name || '').trim(),
    designation: String(record.designation || record.category || 'General Member').trim() || 'General Member',
    category: String(record.category || record.designation || 'General Member').trim(),
    bloodGroup: String(record.bloodGroup || '').trim(),
    district,
    state,
    photo: safePhoto(record),
    joinedAt: normalizeDateOnly(record.joinedAt || record.joinDate || record.createdAt || ''),
    validTillRaw: String(record.validTill || record.validUntil || '').trim(),
    _mobile: String(record.mobile || record.phone || ''),
    _dob: normalizeDateOnly(record.dob || record.dateOfBirth || record.birthDate || ''),
  };
}

async function findMember(membershipId) {
  const clean = String(membershipId || '').trim().toUpperCase();
  if (!clean) return null;

  let portalMembers = [];
  try {
    portalMembers = await memberAccountStore.read();
  } catch (err) {
    console.warn(`[id-card] portal member read failed: ${err?.message || err}`);
  }
  const portalHit = (portalMembers || []).find((m) => String(m.regNo || m.id || m.membershipId || '').trim().toUpperCase() === clean);
  if (portalHit) return unifyMember(portalHit);

  let extMembers = [];
  try {
    extMembers = await listExtendedMembers();
  } catch (err) {
    console.warn(`[id-card] extended member read failed: ${err?.message || err}`);
  }
  const extHit = (extMembers || []).find((m) => String(m.regNo || m.id || m.membershipId || '').trim().toUpperCase() === clean);
  return extHit ? unifyMember(extHit) : null;
}

async function loadDesignations() {
  try {
    return await listDesignations({ status: 'all' });
  } catch (err) {
    console.warn(`[id-card] designations read failed: ${err?.message || err}`);
    return [];
  }
}

function designationRecord(designations, designation) {
  const clean = String(designation || '').trim().toLowerCase();
  return (designations || []).find((d) => String(d.title || '').trim().toLowerCase() === clean) || null;
}

function renewalFeeFor(member, designations) {
  if (String(member.validTillRaw || '').toLowerCase() === 'lifetime') return 0;
  const record = designationRecord(designations, member.designation);
  if (record) {
    if (Number(record.renewalFeeRs) > 0) return Math.round(Number(record.renewalFeeRs));
    if (Number(record.validityYears) >= 99) return 0;
  }
  return DEFAULT_RENEWAL_FEE;
}

function validityYearsFor(member, designations) {
  const record = designationRecord(designations, member.designation);
  if (record && Number(record.validityYears) > 0) return Math.min(99, Number(record.validityYears));
  if (String(member.validTillRaw || '').toLowerCase() === 'lifetime') return 99;
  return 1;
}

function verifyCredentials(member, { dob, mobile }, { allowLast4 = false } = {}) {
  const mobileDigits = digits(mobile);
  const storedDigits = digits(member._mobile);
  const fullMobileMatch = mobileDigits.length >= 10 && storedDigits.length >= 10 && last10(mobileDigits) === last10(storedDigits);
  const last4Match = allowLast4 && mobileDigits.length === 4 && storedDigits.length >= 4 && storedDigits.slice(-4) === mobileDigits;
  const dobInput = normalizeDateOnly(dob);
  const dobMatch = Boolean(dobInput && member._dob && dobInput === member._dob);
  return { verified: Boolean(fullMobileMatch || last4Match || dobMatch), fullMobileMatch, last4Match, dobMatch };
}

function buildCardPayload(member, designations) {
  const validFrom = member.joinedAt || todayDateOnly();
  const years = validityYearsFor(member, designations);
  let validUntil = '';
  if (String(member.validTillRaw || '').toLowerCase() === 'lifetime' || years >= 99) {
    validUntil = 'Lifetime';
  } else if (isDateOnly(normalizeDateOnly(member.validTillRaw))) {
    validUntil = normalizeDateOnly(member.validTillRaw);
  } else {
    validUntil = addYears(validFrom, years) || '';
  }
  const renewalFee = renewalFeeFor(member, designations);
  const verifyUrl = `/verify/?id=${encodeURIComponent(member.membershipId)}`;
  const card = {
    membershipId: member.membershipId,
    name: member.name,
    designation: member.designation,
    category: member.category,
    bloodGroup: member.bloodGroup,
    district: member.district,
    state: member.state,
    validFrom,
    validUntil,
    photo: member.photo,
    renewalFee,
    fee: renewalFee,
    verifyUrl,
    verificationUrl: verifyUrl,
  };
  const appointmentLetter = {
    ...card,
    referenceNo: member.membershipId,
    issuedDate: validFrom,
    organization: organization.legalName,
    organizationShortName: organization.shortName,
    cin: organization.cin,
    darpan: organization.darpan,
    authority: 'President, GSDD Foundation',
  };
  return { card, appointmentLetter, validFrom, validUntil, renewalFee, verifyUrl };
}

function newValidUntilFor(member, designations) {
  const years = validityYearsFor(member, designations);
  if (years >= 99 || String(member.validTillRaw || '').toLowerCase() === 'lifetime') return 'Lifetime';
  const currentValidUntil = isDateOnly(normalizeDateOnly(member.validTillRaw)) ? normalizeDateOnly(member.validTillRaw) : '';
  const base = currentValidUntil && currentValidUntil >= todayDateOnly() ? currentValidUntil : todayDateOnly();
  return addYears(base, Math.max(1, years)) || addYears(todayDateOnly(), Math.max(1, years));
}

export async function POST(request) {
  try {
    const parsed = await readJsonBody(request, 64 * 1024);
    if (!parsed.ok || !parsed.body || typeof parsed.body !== 'object') {
      return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
    }
    const body = parsed.body;
    const action = String(body.action || 'lookup').trim().toLowerCase();
    if (!['lookup', 'renew'].includes(action)) {
      return jsonResponse({ ok: false, error: 'Invalid action. Use "lookup" or "renew".' }, 400);
    }

    const isRenew = action === 'renew';
    const limiter = isRenew ? renewLimiter : lookupLimiter;
    const limit = limiter.consume(getClientIpKey(request));
    if (!limit.allowed) return rateLimited(limit);

    if (isRenew && !isSameOrigin(request)) {
      return jsonResponse({ ok: false, error: 'forbidden_origin' }, 403);
    }

    const membershipId = String(body.membershipId || body.memberId || body.regNo || '').trim().slice(0, 80);
    if (!membershipId) {
      return jsonResponse({ ok: false, error: 'Membership ID is required.' }, 400);
    }

    if (!isRenew) {
      const dob = String(body.dob || body.dateOfBirth || '').trim();
      const mobile = String(body.mobile || body.phone || '').trim();
      if (!dob && !mobile) {
        return jsonResponse({ ok: false, error: 'Enter your date of birth or registered mobile number to download your ID card.' }, 400);
      }
      if (mobile && digits(mobile).length > 0 && digits(mobile).length < 4) {
        return jsonResponse({ ok: false, error: 'Enter a valid registered mobile number.' }, 400);
      }

      const member = await findMember(membershipId);
      if (!member) return jsonResponse({ ok: false, error: GENERIC_MISMATCH }, 401);
      const check = verifyCredentials(member, { dob, mobile }, { allowLast4: true });
      if (!check.verified) return jsonResponse({ ok: false, error: GENERIC_MISMATCH }, 401);

      const designations = await loadDesignations();
      const { card, appointmentLetter } = buildCardPayload(member, designations);
      return jsonResponse({
        ok: true,
        ...card,
        card,
        appointmentLetter,
        member: card,
      });
    }

    // renew: full registered-mobile verification is required.
    const mobile = String(body.mobile || body.phone || '').trim();
    const paymentModeRaw = String(body.paymentMode || 'UPI').trim().slice(0, 40) || 'UPI';
    const paymentMode = ['UPI', 'NEFT', 'Bank Transfer', 'Cash', 'Card'].includes(paymentModeRaw) ? paymentModeRaw : paymentModeRaw;
    const utrNumber = String(body.utrNumber || body.utr || body.receiptNo || '').trim().slice(0, 80).toUpperCase();
    if (!mobile) {
      return jsonResponse({ ok: false, error: 'Enter your registered mobile number to renew your ID card.' }, 400);
    }
    if (digits(mobile).length < 10) {
      return jsonResponse({ ok: false, error: 'Enter the full 10-digit registered mobile number for renewal.' }, 400);
    }
    if (utrNumber.length < 6) {
      return jsonResponse({ ok: false, error: 'Enter a valid UTR / transaction reference (at least 6 characters) from your payment.' }, 400);
    }

    const member = await findMember(membershipId);
    if (!member) return jsonResponse({ ok: false, error: GENERIC_MISMATCH }, 401);
    const check = verifyCredentials(member, { mobile }, { allowLast4: false });
    if (!check.verified) return jsonResponse({ ok: false, error: GENERIC_MISMATCH }, 401);

    const existing = await findIdCardRenewalByUtr(utrNumber).catch((err) => {
      console.warn(`[id-card] renewal duplicate check failed: ${err?.message || err}`);
      return null;
    });
    if (existing && existing.status !== 'Rejected') {
      return jsonResponse({ ok: false, error: 'This UTR / transaction reference has already been submitted for an ID card renewal.' }, 409);
    }

    const designations = await loadDesignations();
    const { card } = buildCardPayload(member, designations);
    const fee = renewalFeeFor(member, designations);
    const newValidUntil = newValidUntilFor(member, designations);
    const verifyUrl = card.verifyUrl;

    let renewal = null;
    try {
      const recorded = await recordIdCardRenewal({
        membershipId: member.membershipId,
        name: member.name,
        designation: member.designation,
        amount: fee,
        fee,
        paymentMode,
        utrNumber,
        status: 'Pending Verification',
        validFrom: card.validFrom,
        validUntil: card.validUntil,
        newValidUntil,
      });
      if (!recorded.ok) {
        return jsonResponse({ ok: false, error: recorded.error }, recorded.status || 400);
      }
      renewal = recorded.renewal;
    } catch (err) {
      console.warn(`[id-card] renewal recording failed (returning confirmation for office reconciliation): ${err?.message || err}`);
      renewal = null;
    }

    const receiptRef = renewal?.receiptRef || renewal?.id || '';
    const renewalPayload = {
      ...(renewal || {}),
      membershipId: member.membershipId,
      name: member.name,
      designation: member.designation,
      amount: fee,
      fee,
      paymentMode,
      utrNumber,
      utr: utrNumber,
      status: renewal?.status || 'Pending Verification',
      receiptRef,
      renewalReceiptRef: receiptRef,
      validFrom: card.validFrom,
      validUntil: card.validUntil,
      newValidUntil,
      verifyUrl,
      verificationUrl: verifyUrl,
    };

    return jsonResponse({
      ok: true,
      confirmed: true,
      message: `ID card renewal submitted for ${member.name}. Please keep your renewal receipt reference for verification.`,
      membershipId: member.membershipId,
      name: member.name,
      designation: member.designation,
      fee,
      amount: fee,
      paymentMode,
      utrNumber,
      status: renewalPayload.status,
      receiptRef,
      renewalReceiptRef: receiptRef,
      newValidUntil,
      validUntil: card.validUntil,
      verifyUrl,
      verificationUrl: verifyUrl,
      renewal: renewalPayload,
      renewalReceipt: renewalPayload,
      card,
    }, 201);
  } catch (err) {
    console.error(`[id-card] request failed: ${err?.message || err}`);
    return jsonResponse({ ok: false, error: 'ID card service is temporarily unavailable. Please try again later.' }, 500);
  }
}
