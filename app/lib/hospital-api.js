import { getAdminProfile } from './admin-auth';
import { csvResponse, jsonResponse, readJsonBody, requireAdminApi } from './api-helpers';

// Role-based access control allow-list for Hospital Management operations.
// Authenticated admin sessions are verified via HMAC cookie + revocation list,
// then checked against explicitly authorized admin roles (fail closed).
const ALLOWED_ROLES = new Set(['Super Administrator', 'Administrator', 'Operations Manager']);

export async function requireHospitalAdmin(request, { checkOrigin = false } = {}) {
  const authErr = await requireAdminApi(request, { checkOrigin });
  if (authErr) return authErr;

  const profile = getAdminProfile();
  if (!profile || !ALLOWED_ROLES.has(profile.role)) {
    return jsonResponse({ ok: false, error: 'forbidden_role' }, 403);
  }
  return null;
}

export { csvResponse, jsonResponse, readJsonBody };
