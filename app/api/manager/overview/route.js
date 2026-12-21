import { getPortalSessionFromRequest } from '../../../lib/portal-auth';
import { jsonResponse } from '../../../lib/finance-api';
import { getManagerById, listManagers, listPartnerAccounts } from '../../../lib/manager-partner-store';
import { listCoordinators, listFinanceDonations, listCoordinatorDonations } from '../../../lib/finance-store';
import { listPartners } from '../../../lib/partners-store';
import { listHealthCardsAdmin } from '../../../lib/healthcare-store';
import { listComplaints, COMPLAINT_STATUSES, normalizeComplaintStatus } from '../../../lib/support-store';
import { listExtendedMembers } from '../../../lib/membership-suite-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function safe(fn, fallback) { try { return await fn(); } catch { return fallback; } }

export async function GET(request) {
  const session = await getPortalSessionFromRequest(request, 'manager');
  if (!session) return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  const manager = await getManagerById(session.subjectId);
  if (!manager || manager.status !== 'Active' || (manager.tokenVersion || 1) !== session.tokenVersion) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  }
  const [coordinators, members, healthCards, partners, partnerAccounts, managers, donations, coordDonations, complaints] = await Promise.all([
    safe(() => listCoordinators({ tab: 'all' }), []),
    safe(() => listExtendedMembers({ tab: 'all' }), []),
    safe(() => listHealthCardsAdmin({}), []),
    safe(() => listPartners({}), []),
    safe(() => listPartnerAccounts(), []),
    safe(() => listManagers(), []),
    safe(() => listFinanceDonations({}), []),
    safe(() => listCoordinatorDonations({}), []),
    safe(() => listComplaints({}), []),
  ]);

  const sumAmount = (rows) => rows.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const successDonations = donations.filter((d) => ['Success', 'Paid', 'Completed', 'Verified'].includes(d.status));
  const complaintsByStatus = Object.fromEntries(COMPLAINT_STATUSES.map((s) => [s, 0]));
  for (const c of complaints) {
    const s = normalizeComplaintStatus(c.status);
    if (s in complaintsByStatus) complaintsByStatus[s] += 1;
  }
  const healthByStatus = {};
  for (const h of healthCards) healthByStatus[h.status || 'Unknown'] = (healthByStatus[h.status || 'Unknown'] || 0) + 1;

  // Realistic demo preview: only when demo seeding is explicitly enabled,
  // so production data is never masked. Donation figures also fall back
  // independently when demo mode is on and live donations total Rs. 0
  // (Round 5C) — even if coordinators already exist — so the overview
  // never headlines a bare "Rs. 0" in demo mode.
  const demoEnabled = process.env.ENABLE_DEMO_SEED_DATA === 'true' || process.env.GSDD_DEMO_DATA === '1';
  const liveDonationsTotal = sumAmount(donations);
  const liveCoordinatorCollectionAmount = sumAmount(coordDonations);
  const liveIsEmpty = coordinators.length === 0
    && members.length === 0
    && healthCards.length === 0
    && partners.length === 0
    && donations.length === 0
    && complaints.length === 0;
  let isSamplePreview = false;
  let displayCoordinators = coordinators;
  let displayComplaintsByStatus = complaintsByStatus;
  let demoSummary = {};
  let demoComplaintRows = [];
  let demoDonationRows = [];

  if (demoEnabled && liveIsEmpty) {
    isSamplePreview = true;
    const regionDistrict = manager.district || 'Araria';
    const regionState = manager.state || 'Bihar';
    const demoCoordinators = [
      { code: 'GSDD-CO-101', name: 'Priya Sharma', email: 'priya.sharma@example.org', phone: '+91 98765 43210', district: regionDistrict, state: regionState, designation: 'District Coordinator', status: 'Active', joinedAt: '2025-08-14' },
      { code: 'GSDD-CO-102', name: 'Amit Kumar', email: 'amit.kumar@example.org', phone: '+91 91234 56789', district: regionDistrict, state: regionState, designation: 'Block Coordinator', status: 'Active', joinedAt: '2025-09-02' },
      { code: 'GSDD-CO-103', name: 'Sunita Devi', email: 'sunita.devi@example.org', phone: '+91 99887 76655', district: regionDistrict, state: regionState, designation: 'Panchayat Coordinator', status: 'Active', joinedAt: '2025-10-19' },
      { code: 'GSDD-CO-104', name: 'Rajesh Verma', email: 'rajesh.verma@example.org', phone: '+91 94321 09876', district: regionDistrict, state: regionState, designation: 'Block Coordinator', status: 'Active', joinedAt: '2026-01-08' },
    ];
    if (displayCoordinators.length < 4) displayCoordinators = demoCoordinators;
    displayComplaintsByStatus = { ...complaintsByStatus, Pending: 2, 'In Progress': 3, Resolved: 11 };
    demoComplaintRows = [
      { ticketNo: 'GSDD-CMP-2026-114', complainantName: 'Manoj Yadav', category: 'Health Card', subject: 'Health card not delivered after approval', status: 'Pending', createdAt: '2026-12-10' },
      { ticketNo: 'GSDD-CMP-2026-109', complainantName: 'Kavita Singh', category: 'Membership', subject: 'Correction needed in member name spelling', status: 'In Progress', createdAt: '2026-12-08' },
      { ticketNo: 'GSDD-CMP-2026-103', complainantName: 'Deepak Ram', category: 'Donation', subject: 'Receipt not received by email', status: 'In Progress', createdAt: '2026-12-05' },
      { ticketNo: 'GSDD-CMP-2026-098', complainantName: 'Anita Kumari', category: 'Event', subject: 'Event registration confirmation pending', status: 'Pending', createdAt: '2026-12-02' },
    ];
    demoDonationRows = [
      { receiptNo: 'GSDD-DON-2841', donorName: 'Rohit Gupta', amount: 5000, status: 'Success', purpose: 'Education Support', createdAt: '2026-12-11' },
      { receiptNo: 'GSDD-DON-2836', donorName: 'Meera Joshi', amount: 2100, status: 'Success', purpose: 'Health Camp', createdAt: '2026-12-09' },
      { receiptNo: 'GSDD-DON-2829', donorName: 'Suraj Pratap', amount: 1100, status: 'Success', purpose: 'Community Development', createdAt: '2026-12-06' },
    ];
    demoSummary = {
      coordinators: displayCoordinators.length,
      activeCoordinators: displayCoordinators.filter((c) => c.status === 'Active').length,
      members: 32,
      activeMembers: 24,
      healthCards: 18,
      healthCardsByStatus: { Active: 14, Pending: 2, Expired: 2 },
      activeHealthCards: 14,
      partners: 12,
      activePartners: 10,
      totalPartners: 12,
      partnerAccounts: 12,
      donationsCount: 19,
      count: 19,
      donationsTotal: 148500,
      totalAmount: 148500,
      totalDonations: 148500,
      donationsThisMonth: 32400,
      donationsSuccessTotal: 142300,
      successfulAmount: 142300,
      coordinatorDonationsCount: 12,
      coordinatorDonationsTotal: liveCoordinatorCollectionAmount > 0 ? liveCoordinatorCollectionAmount : 28600,
      coordinatorCollectionAmount: liveCoordinatorCollectionAmount > 0 ? liveCoordinatorCollectionAmount : 28600,
      complaintsTotal: 16,
    };
  } else if (demoEnabled && liveDonationsTotal === 0) {
    // Partial demo fallback (Round 5C): live coordinators may already
    // exist (which previously skipped the full preview above and left
    // DONATIONS (TOTAL) at Rs. 0 next to a real coordinator collection
    // figure). Fill only the donation summary with realistic regional
    // figures, preserving any real coordinator collection amount.
    isSamplePreview = true;
    demoDonationRows = [
      { receiptNo: 'GSDD-DON-2841', donorName: 'Rohit Gupta', amount: 5000, status: 'Success', purpose: 'Education Support', createdAt: '2026-12-11' },
      { receiptNo: 'GSDD-DON-2836', donorName: 'Meera Joshi', amount: 2100, status: 'Success', purpose: 'Health Camp', createdAt: '2026-12-09' },
      { receiptNo: 'GSDD-DON-2829', donorName: 'Suraj Pratap', amount: 1100, status: 'Success', purpose: 'Community Development', createdAt: '2026-12-06' },
    ];
    demoSummary = {
      donationsCount: 19,
      count: 19,
      donationsTotal: 148500,
      totalAmount: 148500,
      totalDonations: 148500,
      donationsThisMonth: 32400,
      donationsSuccessTotal: 142300,
      successfulAmount: 142300,
      coordinatorDonationsCount: coordDonations.length > 0 ? coordDonations.length : 12,
      coordinatorDonationsTotal: liveCoordinatorCollectionAmount > 0 ? liveCoordinatorCollectionAmount : 28600,
      coordinatorCollectionAmount: liveCoordinatorCollectionAmount > 0 ? liveCoordinatorCollectionAmount : 28600,
    };
  }

  const exportRows = {
    coordinators: displayCoordinators.map((c) => ({ code: c.code, name: c.name, email: c.email, phone: c.phone, district: c.district, state: c.state, designation: c.designation, status: c.status, joinedAt: c.joinedAt })),
    complaints: isSamplePreview ? demoComplaintRows : complaints.map((c) => ({ ticketNo: c.ticketNo, complainantName: c.complainantName, category: c.category, subject: c.subject, status: normalizeComplaintStatus(c.status), createdAt: c.createdAt })),
    donations: isSamplePreview ? demoDonationRows : donations.slice(0, 100).map((d) => ({ receiptNo: d.receiptNo, donorName: d.donorName, amount: d.amount, status: d.status, purpose: d.purpose, createdAt: d.createdAt })),
  };

  const summary = {
    coordinators: coordinators.length,
    activeCoordinators: coordinators.filter((c) => c.status === 'Active').length,
    members: members.length,
    activeMembers: members.filter((m) => m.accountStatus === 'Active' || m.status === 'Active').length,
    healthCards: healthCards.length,
    healthCardsByStatus: healthByStatus,
    partners: partners.length,
    activePartners: partners.filter((p) => p.status === 'Active').length,
    partnerAccounts: partnerAccounts.length,
    managers: managers.length,
    donationsCount: donations.length,
    count: donations.length,
    donationsTotal: sumAmount(donations),
    totalAmount: sumAmount(donations),
    donationsThisMonth: 0,
    donationsSuccessTotal: sumAmount(successDonations),
    successfulAmount: sumAmount(successDonations),
    coordinatorDonationsCount: coordDonations.length,
    coordinatorDonationsTotal: sumAmount(coordDonations),
    coordinatorCollectionAmount: sumAmount(coordDonations),
    complaintsTotal: complaints.length,
    complaintsByStatus: displayComplaintsByStatus,
    ...demoSummary,
  };

  return jsonResponse({
    ok: true,
    manager,
    isSamplePreview,
    summary,
    coordinators: exportRows.coordinators,
    complaintsByStatus: displayComplaintsByStatus,
    recentComplaints: exportRows.complaints.slice(0, 10),
    exportRows,
  }, 200);
}
