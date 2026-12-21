import { COORDINATOR_COOKIE_NAME, createPortalSessionToken, getPortalSessionFromRequest, isHttpsRequest, portalCookieOptions, PORTAL_SESSION_MAX_AGE } from './portal-auth';
import { getCoordinatorById } from './finance-store';

export {
  PUBLIC_CACHE_CONTROL,
  NO_STORE,
  NO_STORE_HEADERS,
  jsonResponse,
  csvResponse,
  requireAdminApi,
  readJsonBody,
  checkFormDataLimit,
} from './api-helpers';

export const COORDINATOR_COOKIE = COORDINATOR_COOKIE_NAME;

export async function getAuthenticatedCoordinator(request) {
  const session = await getPortalSessionFromRequest(request, 'coordinator');
  if (!session) return null;
  const coordinator = await getCoordinatorById(session.subjectId);
  if (coordinator?.status !== 'Active' || (coordinator.tokenVersion || 1) !== session.tokenVersion) return null;
  return coordinator;
}

export function setCoordinatorCookie(response, request, coordinator) {
  const token = createPortalSessionToken('coordinator', coordinator.id, coordinator.tokenVersion || 1);
  response.cookies.set(COORDINATOR_COOKIE, token, { ...portalCookieOptions(isHttpsRequest(request)), maxAge: PORTAL_SESSION_MAX_AGE });
}
