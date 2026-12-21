import { isPanelUnlocked } from './admin-system-store';
import { jsonResponse, requireAdminApi } from './api-helpers';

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

export async function requireUnlockedPanelApi(request, options = {}) {
  const authError = await requireAdminApi(request, options);
  if (authError) return authError;

  const unlocked = await isPanelUnlocked(request);
  if (!unlocked) {
    return jsonResponse(
      { ok: false, error: 'panel_password_required', message: 'Panel password verification required.' },
      403
    );
  }
  return null;
}
