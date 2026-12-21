import { getPortalSessionFromRequest } from '../../../lib/portal-auth';
import { jsonResponse } from '../../../lib/finance-api';
import { getPartnerAccountById } from '../../../lib/manager-partner-store';
import { listPartners } from '../../../lib/partners-store';
import { listHealthcarePartners } from '../../../lib/healthcare-store';
import { listFinanceDonations } from '../../../lib/finance-store';
import { listExtendedMembers } from '../../../lib/membership-suite-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function safe(fn, fallback) { try { return await fn(); } catch { return fallback; } }

export async function GET(request) {
  const session = await getPortalSessionFromRequest(request, 'partner');
  if (!session) return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  const partner = await getPartnerAccountById(session.subjectId);
  if (!partner || partner.status !== 'Active' || (partner.tokenVersion || 1) !== session.tokenVersion) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  }
  const code = String(partner.partnerCode || '').trim();
  const codeUpper = code.toUpperCase();
  // Canonical production base URL — never derive referral URLs from the
  // request origin (which is localhost in local development).
  const PUBLIC_SITE_URL = (() => {
    const raw = String(process.env.NEXT_PUBLIC_SITE_URL || 'https://gsddfoundation.org').trim().replace(/\/+$/, '');
    if (!raw || raw.includes('localhost') || raw.includes('127.0.0.1')) return 'https://gsddfoundation.org';
    try {
      const parsed = new URL(raw);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return 'https://gsddfoundation.org';
      return parsed.origin;
    } catch { return 'https://gsddfoundation.org'; }
  })();
  const referralLinks = {
    membership: `${PUBLIC_SITE_URL}/member/register/?ref=${encodeURIComponent(code)}`,
    donation: `${PUBLIC_SITE_URL}/donate/?ref=${encodeURIComponent(code)}`,
    healthCard: `${PUBLIC_SITE_URL}/healthcard/?ref=${encodeURIComponent(code)}`,
    membershipPath: `/member/register/?ref=${encodeURIComponent(code)}`,
    donationPath: `/donate/?ref=${encodeURIComponent(code)}`,
    healthCardPath: `/healthcard/?ref=${encodeURIComponent(code)}`,
  };

  const [partners, healthcarePartners, donations, members] = await Promise.all([
    safe(() => listPartners({ activeOnly: true }), []),
    safe(() => listHealthcarePartners({ activeOnly: true }), []),
    safe(() => listFinanceDonations({}), []),
    safe(() => listExtendedMembers({ tab: 'all' }), []),
  ]);

  const referredDonations = donations.filter((d) => String(d.referralCode || '').trim().toUpperCase() === codeUpper);
  const referredMembers = members.filter((m) =>
    String(m.referralCode || '').trim().toUpperCase() === codeUpper ||
    String(m.referredByCode || '').trim().toUpperCase() === codeUpper ||
    String(m.referredBy || '').trim().toUpperCase() === codeUpper);
  const donationTotal = referredDonations.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const commissionRate = Number(partner.commissionRate || 0);
  const estimatedCommission = Math.round(donationTotal * commissionRate / 100);

  const sanitizePartner = (p) => ({ partnerCode: p.partnerCode, organizationName: p.organizationName, category: p.category, district: p.district, state: p.state, status: p.status });
  const sanitizeHealth = (p) => ({ name: p.name, category: p.category, specialization: p.specialization, district: p.district, state: p.state, discountText: p.discountText, status: p.status });

  // Realistic demo preview: only when demo seeding is explicitly enabled
  // and no live referrals exist for this partner, so real accounts are
  // never masked. PUBLIC_SITE_URL above stays canonical production.
  const demoEnabled = process.env.ENABLE_DEMO_SEED_DATA === 'true' || process.env.GSDD_DEMO_DATA === '1';
  const liveReferralsEmpty = referredMembers.length === 0 && referredDonations.length === 0;
  let isSamplePreview = false;
  let referralStats = {
    memberReferrals: referredMembers.length,
    healthCardReferrals: 0,
    donorReferrals: referredDonations.length,
    members: referredMembers.length,
    healthCards: 0,
    donations: referredDonations.length,
  };
  let recentActivity = [];
  let demoMembers = [];
  let demoDonations = [];

  if (demoEnabled && liveReferralsEmpty) {
    isSamplePreview = true;
    referralStats = {
      memberReferrals: 8,
      healthCardReferrals: 5,
      donorReferrals: 4,
      members: 8,
      healthCards: 5,
      donations: 4,
    };
    recentActivity = [
      { type: 'Member Referral', name: 'Anjali Verma', district: 'Araria', state: 'Bihar', date: '2026-12-11', createdAt: '2026-12-11', status: 'Approved', creditAmount: 500, amount: 500 },
      { type: 'Donor Referral', name: 'Rohit Gupta', receiptNo: 'GSDD-DON-2841', district: 'Kishanganj', state: 'Bihar', date: '2026-12-09', createdAt: '2026-12-09', status: 'Verified', creditAmount: 2500, amount: 2500 },
      { type: 'Health Card Referral', name: 'Meera Joshi', district: 'Araria', state: 'Bihar', date: '2026-12-07', createdAt: '2026-12-07', status: 'Approved', creditAmount: 1100, amount: 1100 },
      { type: 'Donor Referral', name: 'Suraj Pratap', receiptNo: 'GSDD-DON-2829', district: 'Araria', state: 'Bihar', date: '2026-12-04', createdAt: '2026-12-04', status: 'Verified', creditAmount: 750, amount: 750 },
    ];
    demoMembers = recentActivity
      .filter((r) => r.type === 'Member Referral')
      .map((r) => ({ name: r.name, district: r.district, state: r.state, joinedAt: r.date, status: r.status }));
    demoDonations = recentActivity
      .filter((r) => r.type === 'Donor Referral')
      .map((r) => ({ receiptNo: r.receiptNo, donorName: r.name, amount: r.amount, status: r.status, createdAt: r.date }));
  }

  return jsonResponse({
    ok: true,
    partner,
    isSamplePreview,
    referralLinks,
    referralStats,
    recentActivity,
    summary: {
      partnerCode: code,
      partnerType: partner.partnerType,
      commissionRate,
      referredMembers: isSamplePreview ? 8 : referredMembers.length,
      referredDonations: isSamplePreview ? 4 : referredDonations.length,
      referredDonationTotal: isSamplePreview ? 48500 : donationTotal,
      estimatedCommission: isSamplePreview ? 4850 : estimatedCommission,
      healthCardReferrals: referralStats.healthCardReferrals,
      referralStats,
      networkPartners: partners.length,
      healthcarePartners: healthcarePartners.length,
    },
    network: partners.slice(0, 20).map(sanitizePartner),
    healthcareNetwork: healthcarePartners.slice(0, 20).map(sanitizeHealth),
    recentReferrals: {
      members: isSamplePreview ? demoMembers : referredMembers.slice(0, 10).map((m) => ({ name: m.name, district: m.district, state: m.state, joinedAt: m.joinedAt || m.createdAt, status: m.accountStatus || m.status })),
      donations: isSamplePreview ? demoDonations : referredDonations.slice(0, 10).map((d) => ({ receiptNo: d.receiptNo, donorName: d.donorName, amount: d.amount, status: d.status, createdAt: d.createdAt })),
    },
  }, 200);
}
